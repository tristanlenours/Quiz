import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'

const MAX_BYTES = 350_000
const DATA_URL_RE = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff])

// Un salon compte 15 joueurs au plus : plusieurs essais chacun, sans envoi en masse (D137).
// Compteur en mémoire, suffisant pour l'instance unique de Railway.
const MAX_PER_GAME = 60
const sent = new Map<string, number>()

export async function POST(request: NextRequest) {
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BYTES * 1.4) {
    return NextResponse.json({ error: 'Image trop lourde (max 350 Ko)' }, { status: 413 })
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Format invalide' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  const { gameId, imageDataUrl } = body ?? {}
  if (
    typeof gameId !== 'string' ||
    typeof imageDataUrl !== 'string'
  ) {
    return NextResponse.json({ error: 'Paramètres manquants' }, { status: 400 })
  }

  const match = imageDataUrl.match(DATA_URL_RE)
  if (!match) {
    return NextResponse.json(
      { error: 'Image invalide (JPEG attendu)' },
      { status: 400 },
    )
  }

  const buffer = Buffer.from(match[1], 'base64')
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Image trop lourde (max 350 Ko)' },
      { status: 413 },
    )
  }

  if (!buffer.subarray(0, 3).equals(JPEG_MAGIC)) {
    return NextResponse.json({ error: 'Image invalide (JPEG attendu)' }, { status: 400 })
  }

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) {
    return NextResponse.json(
      { error: 'Stockage indisponible sur le serveur' },
      { status: 503 },
    )
  }

  const db = createClient<Database>(url, key)
  const { data: game } = await db
    .from('quiz_games')
    .select('id, phase, play_mode')
    .eq('id', gameId)
    .single()
  if (!game || game.play_mode !== 'live' || game.phase === 'result') {
    return NextResponse.json({ error: 'Partie introuvable ou terminée' }, { status: 404 })
  }
  const count = sent.get(gameId) ?? 0
  if (count >= MAX_PER_GAME) {
    return NextResponse.json({ error: 'Trop de selfies pour cette partie' }, { status: 429 })
  }
  if (sent.size >= 500) sent.delete(sent.keys().next().value!)
  sent.set(gameId, count + 1)

  const avatarId = `selfie_${randomBytes(6).toString('hex')}`
  const storagePath = `avatars/selfies/${avatarId}.jpg`

  const { error: uploadError } = await db.storage
    .from('quiz-media')
    .upload(storagePath, buffer, {
      contentType: 'image/jpeg',
      cacheControl: '86400',
      upsert: false,
    })

  if (uploadError) {
    return NextResponse.json(
      { error: `Envoi impossible : ${uploadError.message}` },
      { status: 500 },
    )
  }

  const { data: publicUrl } = db.storage
    .from('quiz-media')
    .getPublicUrl(storagePath)

  return NextResponse.json({
    avatarId,
    imageUrl: publicUrl.publicUrl,
  })
}
