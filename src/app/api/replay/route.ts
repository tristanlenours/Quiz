import { isTemporary } from '@/quizMix/settings'
import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'
import { isJokerGame } from '@/jokers'
import { hasStudioAccess, replayGame } from '../liveSession'

// Rejeu d'une partie live classique (D136). La clé anon n'a pas le droit de supprimer
// des réponses : sans cette route, les anciennes restaient et la manche se révélait seule.
export async function POST(request: NextRequest) {
  const refused = (status: number) => Response.json({ ok: false }, { status })
  if (!request.headers.get('content-type')?.startsWith('application/json')) return refused(415)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return refused(503)
  if (!hasStudioAccess(request)) return refused(401)
  const { gameId } = (await request.json().catch(() => null)) ?? {}
  if (typeof gameId !== 'string') return refused(400)

  const db = createClient<Database>(url, key)
  const { data: game } = await db
    .from('quiz_games')
    .select('*,quiz_sets(avatar_theme)')
    .eq('id', gameId)
    .single()
  if (!game || game.play_mode !== 'live' || game.phase !== 'result' ||
      game.current_question_sequence < 0 || isJokerGame(game) ||
      isTemporary(game.quiz_sets?.avatar_theme)) return refused(409)
  return (await replayGame(db, game.id)) ? Response.json({ ok: true }) : refused(500)
}
