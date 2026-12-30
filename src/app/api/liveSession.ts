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

/** `userId` : compte de l'hôte, vide avec le mot de passe Hôte partagé (D162). */
export function grantStudioAccess(response: NextResponse, request: Request, userId = '') {
  const claim = Date.now() + 86400000 + '.' + userId
  response.cookies.set(studioCookie, claim + '.' + sign('blind-studio:' + claim).toString('hex'), {
    httpOnly: true, sameSite: 'strict', path: '/api',
    maxAge: 86400, secure: new URL(request.url).protocol === 'https:',
  })
}

export function studioSession(request: NextRequest) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null
  const [expires, userId, token] = (request.cookies.get(studioCookie)?.value ?? '').split('.')
  const valid = Number(expires) > Date.now() && matches(token, sign('blind-studio:' + expires + '.' + userId))
  return valid ? { userId } : null
}

export const hasStudioAccess = (request: NextRequest) => studioSession(request) !== null

export function closeStudioAccess(response: NextResponse) {
  response.cookies.set(studioCookie, '', { httpOnly: true, sameSite: 'strict', path: '/api', maxAge: 0 })
}

const hostToken = (id: string) => sign('quiz-jokers-host:' + id)
export function ownsJokerGame(request: NextRequest, gameId: string) {
  return matches(request.cookies.get('joker-' + gameId)?.value, hostToken(gameId))
}

export async function createTrainingSession(
  request: NextRequest, db: SupabaseClient<Database>, setId: string,
  jokers: boolean, draw: { tracks?: number[], questionIds?: string[] } = {}, oral = false,
) {
  const id = jokers ? jokerGameId() : crypto.randomUUID()
  const { error } = await db.from('quiz_games').insert({
    id, quiz_set_id: setId, play_mode: 'live', is_training: true,
    ...(oral ? { current_question_sequence: ORAL_SEQUENCE } : {}),
  })
  if (error) throw error
  const response = NextResponse.json({ id, ...draw })
  if (jokers) {
    response.cookies.set('joker-' + id, hostToken(id).toString('hex'), {
      httpOnly: true, sameSite: 'strict', path: '/api/jokers',
      maxAge: 86400, secure: request.nextUrl.protocol === 'https:',
    })
  }
  return response
}

// Rejeu depuis le podium : les réponses d'abord, puis la remise à zéro. En cas d'échec
// la partie reste au podium et l'hôte peut réessayer.
export async function replayGame(db: SupabaseClient<Database>, gameId: string) {
  const { data, error } = await db.from('quiz_participants').select('id').eq('game_id', gameId)
  if (error) return false
  if (data.length) {
    const removed = await db.from('quiz_answers').delete().in('participant_id', data.map((p) => p.id))
    if (removed.error) return false
  }
  const reset = await db
    .from('quiz_games')
    .update({ current_question_sequence: 0, phase: 'quiz', is_answer_revealed: false })
    .eq('id', gameId)
    .eq('phase', 'result')
  return !reset.error
}
