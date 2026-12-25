/** node scripts/blind-catalog.mjs [--incremental] — rafraîchissement hors partie (métadonnées uniquement). */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import groups from './blind-artists.json' with { type: 'json' }

function fold(s) {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
}

async function search(name) {
  const params = new URLSearchParams({
    term: name, attribute: 'artistTerm', media: 'music', entity: 'song', limit: '100', country: 'FR',
  })
  const response = await fetch('https://itunes.apple.com/search?' + params, {
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw Error(name + ' · iTunes HTTP ' + response.status)
  return (await response.json()).results
}

const incremental = process.argv.includes('--incremental')
const existingByArtist = new Map()
if (incremental && existsSync('src/blind/catalog.json')) {
  for (const row of JSON.parse(readFileSync('src/blind/catalog.json', 'utf8'))) {
    const key = fold(row.artist)
    if (!existingByArtist.has(key)) existingByArtist.set(key, [])
    existingByArtist.get(key).push(row)
  }
}

// Des enregistrements studio du seul interprète demandé, sans remixes ni variantes.
// Garder le rang relatif de recherche FR, sans le présenter comme un classement de ventes.
const reserved = new Set(['Take Five', 'Feeling Good', 'Don’t Stop Believin’'].map(fold))
const catalog = []
const ids = new Set()
const skipped = []
for (const [family, names] of Object.entries(groups)) {
  for (const name of names) {
    const cached = existingByArtist.get(fold(name))
    if (cached && cached.length >= 4) {
      for (const row of cached) {
        if (ids.has(row.id) || reserved.has(fold(row.title))) continue
        catalog.push({ ...row, family })
        ids.add(row.id)
      }
      continue
    }
    const rows = await search(name)
    // Exclure les homonymes (plusieurs identifiants iTunes pour un même nom).
    const artistId = rows.find(row => fold(row.artistName) === fold(name))?.artistId
    const tracks = new Map()
    for (const row of rows) {
      if (!artistId || row.artistId !== artistId || fold(row.artistName) !== fold(name) ||
          row.kind !== 'song' || ids.has(row.trackId)) continue
      if (!row.previewUrl?.startsWith('https://audio-ssl.itunes.apple.com/') ||
          !/^https:\/\/is\d+-ssl\.mzstatic\.com\/.*100x100bb/.test(row.artworkUrl100)) continue
      if (/karaok|tribute|cover version|live at|en concert|instrumental/i.test(row.collectionName)) continue
      if (/\b(remix|mix|live|demo|acoustic|acoustique|instrumental|karaoke|edit|version|reprise|sped up|slowed|medley|intro|outro|interlude|skit)\b/i.test(row.trackName)) continue
      const year = Number(row.releaseDate?.slice(0, 4))
      if (!year || row.trackTimeMillis < 90000) continue
      const title = row.trackName.replace(/\s*[(\[](feat\.?|ft\.?|with |from |.*remaster).*$/i, '').trim()
      const key = fold(title.split(/ [([]/)[0])
      if (title.length > 44 || !key || reserved.has(key) || tracks.has(key)) continue
      tracks.set(key, {
        id: row.trackId, family, artist: row.artistName, title, year,
        audio: row.previewUrl, cover: row.artworkUrl100.replace('100x100bb', '600x600bb'),
      })
      ids.add(row.trackId)
      if (tracks.size === 30) break
    }
    if (tracks.size >= 4) catalog.push(...tracks.values())
    else skipped.push(`${family}:${name} (${tracks.size})`)
    console.log(`[fetch] ${family} · ${name} -> ${tracks.size} titres`)
    await delay(2200)
  }
}
for (const family of Object.keys(groups)) {
  const songs = catalog.filter(t => t.family === family)
  const artists = new Set(songs.map(t => fold(t.artist)))
  console.log(family, artists.size, 'artistes,', songs.length, 'titres')
  if (artists.size < 10) throw Error('Trop peu de résultats pour ' + family + ', catalogue conservé.')
}
if (skipped.length) console.log('Ignorés (< 4 titres):', skipped.join(', '))
writeFileSync('src/blind/catalog.json', '[\n' + catalog.map(t => JSON.stringify(t)).join(',\n') + '\n]\n')
