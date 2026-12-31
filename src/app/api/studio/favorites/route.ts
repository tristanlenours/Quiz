import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { hasStudioAccess } from '../../liveSession'

const BUCKET = 'quiz-media'
const FAVORITES_PATH = 'studio/favorites.json'
const MAX_FAVORITES = 200
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function getStorageConfig() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const rawUrl = (
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  )?.trim()
  if (!key || !rawUrl) return null
  const url = rawUrl.replace(/^["']|["']$/g, '').replace(/\/$/, '')
  return { url, key }
}

function sanitizeFavoriteIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_FAVORITES) return null
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string' || !UUID_RE.test(item)) return null
    const id = item.toLowerCase()
    if (!seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  return out
}

export async function GET(request: NextRequest) {
  if (!hasStudioAccess(request)) {
    return NextResponse.json(
      { error: 'Accès Studio requis.' },
      { status: 401 }
    )
  }
  const cfg = getStorageConfig()
  if (!cfg) {
    return NextResponse.json(
      { error: 'Stockage indisponible sur le serveur.' },
      { status: 503 }
    )
  }

  // Paramètre unique anti-cache CDN sur Storage pour garantir une lecture fraîche après PUT
  const bust = `${Date.now()}-${randomBytes(4).toString('hex')}`
  const res = await fetch(
    `${cfg.url}/storage/v1/object/authenticated/${BUCKET}/${FAVORITES_PATH}?t=${bust}`,
    {
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Cache-Control': 'no-cache',
      },
      cache: 'no-store',
    }
  ).catch(() => null)

  if (!res || !res.ok) {
    return NextResponse.json(
      { favoriteIds: [] },
      { headers: { 'cache-control': 'no-store' } }
    )
  }

  try {
    const parsed = JSON.parse(await res.text())
    const favoriteIds = sanitizeFavoriteIds(parsed?.favoriteIds) ?? []
    return NextResponse.json(
      { favoriteIds },
      { headers: { 'cache-control': 'no-store' } }
    )
  } catch {
    return NextResponse.json(
      { favoriteIds: [] },
      { headers: { 'cache-control': 'no-store' } }
    )
  }
}

export async function PUT(request: NextRequest) {
  if (!hasStudioAccess(request)) {
    return NextResponse.json(
      { error: 'Accès Studio expiré. Saisissez le mot de passe.' },
      { status: 401 }
    )
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Format invalide.' }, { status: 415 })
  }
  const cfg = getStorageConfig()
  if (!cfg) {
    return NextResponse.json(
      { error: 'Stockage indisponible sur le serveur.' },
      { status: 503 }
    )
  }

  const body = await request.json().catch(() => null)
  const favoriteIds = sanitizeFavoriteIds(body?.favoriteIds)
  if (!favoriteIds) {
    return NextResponse.json(
      { error: 'Liste de favoris invalide.' },
      { status: 400 }
    )
  }

  const db = createClient(cfg.url, cfg.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const payload = JSON.stringify({ favoriteIds }, null, 2)
  const { error } = await db.storage
    .from(BUCKET)
    .upload(FAVORITES_PATH, Buffer.from(payload, 'utf8'), {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true,
    })

  if (error) {
    return NextResponse.json(
      { error: `Enregistrement impossible : ${error.message}` },
      { status: 500 }
    )
  }

  return NextResponse.json(
    { favoriteIds },
    { headers: { 'cache-control': 'no-store' } }
  )
}
