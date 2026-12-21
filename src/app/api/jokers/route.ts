import { NextRequest } from 'next/server'
import { createTrainingSession, ownsJokerGame } from '../liveSession'
import { readMix } from '@/blind/mix'
import { createClient } from '@supabase/supabase-js'
import { Database } from '@/types/supabase'
import { effects, inventory, race, isJokerGame } from '@/jokers'

const refused = () => Response.json({ ok: false }, { status: 409 })

// Sur le récapitulatif, seul text_answer est modifiable. Aucun score,
// choix de réponse ou tableau de participants fourni par le navigateur.
export async function POST(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return refused()
  const { gameId, questionId, playerId, sessionId, action, setId } =
    (await request.json().catch(() => null)) ?? {}
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return Response.json({ ok: false }, { status: 503 })
  const db = createClient<Database>(url, key)
  if (action === 'create' && typeof setId === 'string') {
    const { data: set } = await db.from('quiz_sets').select('avatar_theme').eq('id', setId).single()
    if (!set || set.avatar_theme === 'blind_mix') return refused()
    return createTrainingSession(request, db, setId, true).catch(refused)
  }
  if (typeof action !== 'string' || typeof gameId !== 'string') return refused()
  if (['freeze', 'finish', 'replay'].includes(action)) {
    if (!ownsJokerGame(request, gameId)) return refused()
  }
  const { data: game } = await db
    .from('quiz_games')
    .select('*,quiz_sets(avatar_theme,description)')
    .eq('id', gameId)
    .single()
  if (!game || !isJokerGame(game)) return refused()
  const { first } = readMix(game.quiz_sets)
  if (first && action === 'replay') return refused()
  if (action === 'replay' && game.phase === 'result') {
    const { data } = await db
      .from('quiz_participants')
      .select('id')
      .eq('game_id', game.id)
    if (!data?.length) return refused()
    const { error } = await db
      .from('quiz_answers')
      .delete()
      .in(
        'participant_id',
        data.map((p) => p.id),
      )
    if (error) return refused()
    const reset = await db
      .from('quiz_games')
      .update({
        current_question_sequence: 0,
        phase: 'quiz',
        is_answer_revealed: false,
      })
      .eq('id', game.id)
      .eq('phase', 'result')
    return reset.error ? refused() : Response.json({ ok: true })
  }
  if (game.phase !== 'quiz' || !game.is_answer_revealed) return refused()
  const [{ data: players }, { data: questions }] = await Promise.all([
    db
      .from('quiz_participants')
      .select('id,client_session_id')
      .eq('game_id', game.id),
    db
      .from('quiz_questions')
      .select('id')
      .eq('quiz_set_id', game.quiz_set_id)
      .eq('is_disabled', false)
      .order('order'),
  ])
  const i = game.current_question_sequence
  if (
    !players?.length ||
    !questions?.[i + 1] ||
    questions[i]?.id !== questionId
  )
    return refused()
  const ids = players.map((p) => p.id)
  if (players.some(p => p.id === playerId && p.client_session_id.startsWith('bot:')) &&
      !ownsJokerGame(request, gameId)) return refused()
  const update = (text_answer: string) =>
    db
      .from('quiz_answers')
      .update({ text_answer })
      .eq('question_id', questionId)
      .in('participant_id', ids)

  if (action === 'freeze') {
    const { error } = await update('defend').or(
      'text_answer.is.null,text_answer.eq.pass',
    )
    if (error) return refused()
    const shields = await update('defend+shield').eq('text_answer', '+shield')
    return shields.error ? refused() : Response.json({ ok: true })
  }
  if (
    action !== 'finish' &&
    !players.some((p) => p.id === playerId && p.client_session_id === sessionId)
  )
    return refused()
  const { data } = await db
    .from('quiz_answers')
    .select('id,participant_id,question_id,created_at,score,text_answer')
    .in('participant_id', ids)
  if (!data) return refused()
  const rounds = questions
    .slice(0, i + 1)
    .map((q) => data.filter((a) => a.question_id === q.id))
  if (action === 'finish') {
    // Clôture conditionnelle des cibles. Ne pas écraser un bouclier
    // validé en même temps que la fin du compte à rebours.
    const toClose = rounds[i].filter((p) => {
      const fx = effects(rounds[i], p.participant_id)
      return p.text_answer && fx.attackers.length && !fx.shielded && !fx.closed
    })
    const results = await Promise.all(
      toClose.map((p) =>
        update(p.text_answer + '+closed')
          .eq('id', p.id)
          .eq('text_answer', p.text_answer!),
      ),
    )
    return results.some((r) => r.error)
      ? refused()
      : Response.json({ ok: true })
  }
  const stock = inventory(rounds, playerId, first)
  const previous = rounds[i].find(
    (p) => p.participant_id === playerId,
  )?.text_answer
  const fx = effects(rounds[i], playerId)
  const valid =
    action === 'pass' ||
    (action === 'bet' && stock.bet) ||
    (action === 'half' && stock.half > 0) ||
    (action === 'mushroom' && stock.mushroom > 0) ||
    (action === 'wave' &&
      race(rounds, questions.length).available === playerId) ||
    (action === 'shield' &&
      stock.shield &&
      !fx.closed &&
      fx.attackers.length > 0) ||
    (stock.attack &&
      ids.some((id) => id !== playerId && action === 'attack:' + id)) ||
    (stock.hourglass > 0 &&
      ids.some((id) => id !== playerId && action === 'hourglass:' + id)) ||
    (stock.banana > 0 &&
      ids.some((id) => id !== playerId && action === 'banana:' + id))
  if (!valid) return refused()
  if (action !== 'shield' && previous && previous !== '+shield')
    return refused()
  const next =
    action === 'shield'
      ? (previous ?? '') + '+shield'
      : action + (previous ?? '')
  const query = update(next).eq('participant_id', playerId)
  const result = await (
    previous ? query.eq('text_answer', previous) : query.is('text_answer', null)
  )
    .select('id')
    .single()
  return result.data ? Response.json({ ok: true }) : refused()
}
