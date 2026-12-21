import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { SupabaseClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'
import { jokerGameId } from '@/jokers'
import { ORAL_SEQUENCE } from '@/blind/oral'

const studioCookie = 'blind-studio'
const sign = (message: string) =>
  createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY!).update(message).digest()

function matches(value: string | undefined, expected: Buffer) {
  const token = Buffer.from(value ?? '', 'hex')
  return token.length === expected.length && timingSafeEqual(token, expected)
}

export function grantStudioAccess(response: NextResponse, request: Request) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return
  const expires = Date.now() + 86400000
  response.cookies.set(studioCookie, expires + '.' + sign('blind-studio:' + expires).toString('hex'), {
    httpOnly: true, sameSite: 'strict', path: '/api',
    maxAge: 86400, secure: new URL(request.url).protocol === 'https:',
  })
}

export function hasStudioAccess(request: NextRequest) {
  const [expires, token] = (request.cookies.get(studioCookie)?.value ?? '').split('.')
  return Number(expires) > Date.now() && matches(token, sign('blind-studio:' + expires))
}

const hostToken = (id: string) => sign('quiz-jokers-host:' + id)
export function ownsJokerGame(request: NextRequest, gameId: string) {
  return matches(request.cookies.get('joker-' + gameId)?.value, hostToken(gameId))
}

export async function createTrainingSession(
  request: NextRequest, db: SupabaseClient<Database>, setId: string,
  jokers: boolean, tracks?: number[], oral = false,
) {
  const id = jokers ? jokerGameId() : crypto.randomUUID()
  const { error } = await db.from('quiz_games').insert({
    id, quiz_set_id: setId, play_mode: 'live', is_training: true,
    ...(oral ? { current_question_sequence: ORAL_SEQUENCE } : {}),
  })
  if (error) throw error
  const response = NextResponse.json({ id, tracks })
  if (jokers) {
    response.cookies.set('joker-' + id, hostToken(id).toString('hex'), {
      httpOnly: true, sameSite: 'strict', path: '/api/jokers',
      maxAge: 86400, secure: request.nextUrl.protocol === 'https:',
    })
  }
  return response
}
