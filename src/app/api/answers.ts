import { SupabaseClient } from '@supabase/supabase-js'
import { resolveAvatarTheme } from '@/avatars'
import { readMix } from '@/blind/mix'
import { shuffleChoicesForGame } from '@/choiceOrder'
import { getChoiceRevealMs, QUESTION_ANSWER_TIME } from '@/constants'
import { isDefiGame } from '@/defi'
import { effects, HOURGLASS_MS, isJokerGame } from '@/jokers'
import { boundedElapsed, livePoints } from '@/liveAnswers'
import { Database } from '@/types/supabase'

type Db = SupabaseClient<Database>
export type AnswerResult =
  | { ok: true; score: number; choiceId: string; retry?: boolean; taken?: boolean }
  | { ok: false; reason: 'invalid' | 'closed' | 'early' | 'error' }

const refused = (reason: 'invalid' | 'closed' | 'early' | 'error'): AnswerResult => ({ ok: false, reason })

const loadGame = (db: Db, gameId: string) =>
  db.from('quiz_games')
    .select('*,quiz_sets(name,description,avatar_theme,quiz_questions(id,order,is_disabled,audio_duration_sec,reveal_cover_url))')
    .eq('id', gameId).maybeSingle()

const playable = (rows: { id: string; order: number; is_disabled?: boolean; audio_duration_sec: number; reveal_cover_url: string | null }[]) =>
  rows.filter((q) => !q.is_disabled).sort((a, b) => a.order - b.order)

const durationOf = (q: { audio_duration_sec: number }) =>
  q.audio_duration_sec ? q.audio_duration_sec * 1000 : QUESTION_ANSWER_TIME

export type AnswerInput = {
  gameId: string; questionId: string; choiceId: string; elapsed: number; triedId?: string | null
}

export function readAnswer(body: any): AnswerInput | null {
  const { gameId, questionId, choiceId, elapsed, triedId } = body ?? {}
  if (![gameId, questionId, choiceId].every((v) => typeof v === 'string') ||
      typeof elapsed !== 'number' || !Number.isFinite(elapsed)) return null
  return { gameId, questionId, choiceId, elapsed, triedId: typeof triedId === 'string' ? triedId : null }
}

async function store(
  db: Db, row: { participant_id: string; question_id: string; choice_id: string; score: number }, id?: string,
): Promise<AnswerResult> {
  const { error } = await db.from('quiz_answers').insert({ ...row, id: id ?? crypto.randomUUID() })
  if (!error) return { ok: true, score: row.score, choiceId: row.choice_id }
  if (error.code !== '23505') return refused('error')
  // Déjà une ligne : renvoi du même téléphone, abstention scellée, ou manche prise par un autre (D126)
  const { data: mine } = await db.from('quiz_answers').select('choice_id,score')
    .eq('participant_id', row.participant_id).eq('question_id', row.question_id).maybeSingle()
  if (mine) return mine.choice_id ? { ok: true, score: mine.score, choiceId: mine.choice_id } : refused('closed')
  return { ok: true, score: 0, choiceId: row.choice_id, taken: true }
}

/**
 * Réponse d'une manche live (D138) : le téléphone dit quel choix et en combien de temps, le serveur
 * vérifie la manche, les effets des Jokers et la vraisemblance du temps, puis calcule les points.
 */
export async function answerLive(
  db: Db, input: AnswerInput, owns: (p: { id: string; client_session_id: string }) => boolean,
): Promise<AnswerResult> {
  const [{ data: game }, { data: players }, { data: choices }] = await Promise.all([
    loadGame(db, input.gameId),
    db.from('quiz_participants').select('id,client_session_id').eq('game_id', input.gameId),
    db.from('quiz_choices').select('id,is_correct').eq('question_id', input.questionId),
  ])
  const player = players?.find(owns)
  const choice = choices?.find((c) => c.id === input.choiceId)
  if (!game?.quiz_sets || !player || !choice || game.play_mode === 'solo') return refused('invalid')
  const questions = playable(game.quiz_sets.quiz_questions)
  const question = questions[game.current_question_sequence]
  if (game.phase !== 'quiz' || game.is_answer_revealed || question?.id !== input.questionId) return refused('closed')

  // Temps écoulé vu du serveur depuis l'apparition des choix. Les écrans la reçoivent un peu plus tard.
  const since = game.round_started_at
    ? Date.now() - Date.parse(game.round_started_at) - getChoiceRevealMs(resolveAvatarTheme(game.quiz_sets), question.reveal_cover_url)
    : null
  if (since !== null && since < -1000) return refused('early')
  const elapsed = boundedElapsed(input.elapsed, since)

  const { first } = readMix(game.quiz_sets)
  let action: string | undefined
  let boost = false
  let secondTry = false
  if (isJokerGame(game) && game.current_question_sequence > 0) {
    const { data: previous } = await db.from('quiz_answers')
      .select('id,created_at,participant_id,score,text_answer')
      .eq('question_id', questions[game.current_question_sequence - 1].id)
      .in('participant_id', players!.map((p) => p.id))
    if (!previous) return refused('error')
    const fx = effects(previous, player.id)
    if (fx.blocked && (input.elapsed < fx.blockMs || (since !== null && since < fx.blockMs - 1000))) return refused('early')
    if (fx.hourglass && elapsed > HOURGLASS_MS) return refused('closed')
    if (fx.action === 'half' && !choice.is_correct) {
      const wrong = shuffleChoicesForGame(choices!, `${game.id}:${question.id}`).filter((c) => !c.is_correct)
      if (shuffleChoicesForGame(wrong, player.id + question.id)[0]?.id !== choice.id) return refused('invalid')
    }
    if (fx.mushroom) {
      const tried = choices!.find((c) => c.id === input.triedId)
      secondTry = Boolean(tried && !tried.is_correct && tried.id !== choice.id)
      if (!secondTry && !choice.is_correct) return { ok: true, score: 0, choiceId: choice.id, retry: true }
    }
    action = fx.action
    boost = fx.waveBoost
  }
  const score = livePoints(choice.is_correct, elapsed, durationOf(question), first, action, boost, secondTry)
  // D126. Une seule insertion victorieuse par question du tirage éphémère.
  return store(db, { participant_id: player.id, question_id: question.id, choice_id: choice.id, score },
    first && choice.is_correct ? question.id : undefined)
}

/** Réponse solo (D138). Le temps reste celui de l'écran : chacun enchaîne les manches à son rythme. */
export async function answerSolo(db: Db, input: AnswerInput, sessionId: string): Promise<AnswerResult> {
  const [{ data: game }, { data: player }, { data: choice }] = await Promise.all([
    loadGame(db, input.gameId),
    db.from('quiz_participants').select('id').eq('game_id', input.gameId).eq('client_session_id', sessionId).maybeSingle(),
    db.from('quiz_choices').select('id,is_correct').eq('id', input.choiceId).eq('question_id', input.questionId).maybeSingle(),
  ])
  if (!game?.quiz_sets || !player || !choice || game.play_mode !== 'solo' || isDefiGame(game)) return refused('invalid')
  const question = playable(game.quiz_sets.quiz_questions).find((q) => q.id === input.questionId)
  if (!question) return refused('invalid')
  if (game.phase !== 'quiz') return refused('closed')
  const score = livePoints(choice.is_correct, boundedElapsed(input.elapsed, null), durationOf(question), false, undefined, false, false)
  return store(db, { participant_id: player.id, question_id: question.id, choice_id: choice.id, score })
}

/** Abstentions d'une manche, sans écraser une réponse reçue. Un parieur absent perd 500 points. */
export async function sealRound(db: Db, gameId: string, questionId: string): Promise<boolean> {
  const [{ data: game }, { data: players }] = await Promise.all([
    loadGame(db, gameId),
    db.from('quiz_participants').select('id').eq('game_id', gameId),
  ])
  if (!game?.quiz_sets || !players || game.phase !== 'quiz') return false
  const questions = playable(game.quiz_sets.quiz_questions)
  const index = game.current_question_sequence
  if (questions[index]?.id !== questionId || !(isJokerGame(game) || readMix(game.quiz_sets).first)) return false
  if (!players.length) return true
  const ids = players.map((p) => p.id)
  const { data: previous, error } = isJokerGame(game) && index > 0
    ? await db.from('quiz_answers').select('id,created_at,participant_id,score,text_answer')
      .eq('question_id', questions[index - 1].id).in('participant_id', ids)
    : { data: [], error: null }
  if (error || !previous) return false
  const sealed = await db.from('quiz_answers').upsert(
    ids.map((participant_id) => ({
      participant_id, question_id: questionId,
      score: effects(previous, participant_id).action === 'bet' ? -500 : 0,
    })),
    { onConflict: 'participant_id,question_id', ignoreDuplicates: true },
  )
  return !sealed.error
}
