import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'

const MAX_BYTES = 350_000
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/

export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Format invalide' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  const { gameId, sessionId, imageDataUrl } = body ?? {}
  if (
    typeof gameId !== 'string' ||
    typeof sessionId !== 'string' ||
    typeof imageDataUrl !== 'string'
  ) {
    return NextResponse.json({ error: 'Paramètres manquants' }, { status: 400 })
  }

  const match = imageDataUrl.match(DATA_URL_RE)
  if (!match) {
    return NextResponse.json(
      { error: 'Image invalide (JPEG/PNG/WebP attendu)' },
      { status: 400 },
    )
  }

  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length === 0 || buffer.length > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Image trop lourde (max 350 Ko)' },
      { status: 413 },
    )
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
    .select('id')
    .eq('id', gameId)
    .single()
  if (!game) {
    return NextResponse.json({ error: 'Partie introuvable' }, { status: 404 })
  }

  const avatarId = `selfie_${randomBytes(6).toString('hex')}`
  const storagePath = `avatars/selfies/${avatarId}.jpg`
  const contentType =
    match[1] === 'png'
      ? 'image/png'
      : match[1] === 'webp'
        ? 'image/webp'
        : 'image/jpeg'

  const { error: uploadError } = await db.storage
    .from('quiz-media')
    .upload(storagePath, buffer, {
      contentType,
      cacheControl: '86400',
      upsert: true,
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
