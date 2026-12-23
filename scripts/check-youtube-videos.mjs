// Vérifie toutes les vidéos YouTube des packs (`packs/*.json`) et détecte aussi
// tout écart éventuel avec `quiz_questions.video_url` dans Supabase.
//
// Usage :
//   node scripts/check-youtube-videos.mjs            → contrôle rapide oEmbed + comparaison DB
//   node scripts/check-youtube-videos.mjs --embed    → ajoute le contrôle iframe Chromium (erreurs 100/101/150, D47)
//
// Ne modifie jamais la base ni les packs (respect de D70 : toute modification purge les scores du pack).
import fs from 'node:fs'
import path from 'node:path'

for (const file of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), file)
  if (!fs.existsSync(envPath)) continue
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/)
    if (m && !process.env[m[1].trim()]) {
      process.env[m[1].trim()] = m[2].trim().replace(/^['"]|['"]$/g, '')
    }
  }
}

const checkEmbed = process.argv.includes('--embed')
const originUrl = process.env.QUIZ_ORIGIN_URL || 'https://quiz-production-6432.up.railway.app/'
const extractId = (url) => url?.match(/(?:v=|youtu\.be\/)([\w-]{11})/)?.[1] || null

const packsDir = path.resolve(process.cwd(), 'packs')
const occurrences = []
const byId = new Map()

for (const file of fs.readdirSync(packsDir).filter((f) => f.endsWith('.json')).sort()) {
  const pack = JSON.parse(fs.readFileSync(path.join(packsDir, file), 'utf8'))
  for (const q of pack.questions || []) {
    if (!q.video_url) continue
    const id = extractId(q.video_url)
    const entry = {
      source: 'pack',
      file,
      packName: pack.name,
      order: q.order,
      body: q.body,
      videoUrl: q.video_url,
      id,
      audioStartSec: q.audio_start_sec ?? 0,
      audioDurationSec: q.audio_duration_sec ?? 30,
    }
    occurrences.push(entry)
    if (id) {
      if (!byId.has(id)) byId.set(id, [])
      byId.get(id).push(entry)
    }
  }
}

const issues = []

// 1) Vérification syntaxe URL dans les packs
for (const occ of occurrences) {
  if (!occ.id) {
    issues.push({ type: 'invalid_url', ...occ, detail: `URL YouTube invalide : ${occ.videoUrl}` })
  }
}

// 2) Vérification oEmbed en parallèle
const ids = [...byId.keys()]
const oembedResults = await Promise.all(
  ids.map(async (id) => {
    try {
      const res = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`
      )
      if (!res.ok) {
        return { id, ok: false, status: res.status, title: null }
      }
      const data = await res.json()
      return { id, ok: true, status: 200, title: data.title || null }
    } catch (err) {
      return { id, ok: false, status: 'NETWORK_ERROR', title: null, error: err.message }
    }
  })
)

const oembedOkIds = []
for (const r of oembedResults) {
  if (r.ok) {
    oembedOkIds.push(r.id)
  } else {
    for (const occ of byId.get(r.id)) {
      issues.push({
        type: 'oembed_failed',
        ...occ,
        detail: `oEmbed HTTP ${r.status}${r.error ? ` (${r.error})` : ''}`,
      })
    }
  }
}

// 3) Vérification d'intégration iframe dans Chromium (par lots parallèles)
if (checkEmbed && oembedOkIds.length > 0) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.goto(originUrl, { waitUntil: 'domcontentloaded', timeout: 30000 })
    const batchSize = 6
    for (let i = 0; i < oembedOkIds.length; i += batchSize) {
      const batch = oembedOkIds.slice(i, i + batchSize)
      const results = await page.evaluate(
        (videoIds) =>
          Promise.all(
            videoIds.map(
              (videoId) =>
                new Promise((resolve) => {
                  const iframe = document.createElement('iframe')
                  iframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1&origin=${encodeURIComponent(location.origin)}`
                  const listen = () =>
                    iframe.contentWindow?.postMessage(
                      JSON.stringify({
                        event: 'command',
                        func: 'addEventListener',
                        args: ['onError'],
                        id: 1,
                        channel: 'widget',
                      }),
                      '*'
                    )
                  const finish = (code) => {
                    window.removeEventListener('message', onMessage)
                    clearTimeout(timer)
                    iframe.remove()
                    resolve({ videoId, error: code })
                  }
                  const onMessage = (e) => {
                    if (e.source !== iframe.contentWindow) return
                    try {
                      const data = JSON.parse(e.data)
                      if (data.event === 'onError') finish(data.info)
                    } catch {
                      // message d'un autre format : ignoré
                    }
                  }
                  window.addEventListener('message', onMessage)
                  iframe.addEventListener('load', () => {
                    listen()
                    setTimeout(listen, 1200)
                  })
                  document.body.appendChild(iframe)
                  const timer = setTimeout(() => finish(null), 5000)
                })
            )
          ),
        batch
      )
      for (const r of results) {
        if (r.error !== null) {
          for (const occ of byId.get(r.videoId)) {
            issues.push({
              type: 'embed_blocked',
              ...occ,
              detail: `Erreur lecteur YouTube ${r.error} (100=supprimée/privée, 101/150=intégration bloquée)`,
            })
          }
        }
      }
    }
  } finally {
    await browser.close()
  }
}

// 4) Comparaison facultative avec Supabase (si les variables d'environnement sont présentes)
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const dbDrifts = []

if (supabaseUrl && supabaseKey) {
  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/quiz_questions?select=order,body,video_url,is_disabled,quiz_sets(name)&video_url=not.is.null`,
      { headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` } }
    )
    if (res.ok) {
      const rows = await res.json()
      const packMap = new Map(occurrences.map((o) => [`${o.packName}::${o.order}`, o.id]))
      for (const row of rows) {
        if (row.is_disabled) continue
        const setName = row.quiz_sets?.name
        if (!setName) continue
        const key = `${setName}::${row.order}`
        const dbId = extractId(row.video_url)
        if (!packMap.has(key)) continue
        const packId = packMap.get(key)
        if (dbId !== packId) {
          dbDrifts.push({ packName: setName, order: row.order, body: row.body, packId, dbId })
        }
      }
    }
  } catch {
    // erreur réseau DB non bloquante
  }
}

console.log(
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      mode: checkEmbed ? 'oembed+embed' : 'oembed',
      totalOccurrences: occurrences.length,
      uniqueVideos: ids.length,
      issuesCount: issues.length,
      dbDriftsCount: dbDrifts.length,
      issues,
      dbDrifts,
    },
    null,
    2
  )
)

if (issues.length > 0 || dbDrifts.length > 0) {
  process.exitCode = 1
}
