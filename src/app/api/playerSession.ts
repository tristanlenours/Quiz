import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'

export const PLAYER_COOKIE = 'quiz-player'

const seal = (id: string) =>
  createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!).update('quiz-player:' + id).digest('hex')

/** Client de service, ou null si le serveur n'est pas configuré. */
export function serviceDb() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  return key && url ? createClient<Database>(url, key) : null
}

/**
 * Identité d'un appareil (D138). `client_session_id` est lisible par tous en base : il désigne un
 * joueur mais ne prouve rien. Seul ce cookie signé, inaccessible aux scripts, permet d'agir en son nom.
 */
export function playerSession(request: NextRequest): string | null {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  const [id, signature] = (request.cookies.get(PLAYER_COOKIE)?.value ?? '').split('.')
  if (!id || !signature) return null
  const expected = Buffer.from(seal(id))
  const given = Buffer.from(signature)
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null
}

export function grantPlayer(response: NextResponse, request: NextRequest, id: string) {
  response.cookies.set(PLAYER_COOKIE, id + '.' + seal(id), {
    httpOnly: true, sameSite: 'strict', path: '/api', maxAge: 365 * 86400,
    secure: request.nextUrl.protocol === 'https:',
  })
}
