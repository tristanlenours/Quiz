import { betScore, MUSHROOM_SCORE, WAVE_BONUS } from './jokers'
import { computeAnswerScore, POINTS_PER_CORRECT } from './scoring'
import { Choice, supabase } from './types/types'

export function livePoints(correct: boolean, elapsed: number, duration: number,
  first: boolean, action: string | undefined, boost: boolean, secondTry: boolean) {
  if (secondTry) return correct ? MUSHROOM_SCORE : 0
  const base = first && correct ? POINTS_PER_CORRECT : computeAnswerScore(correct, elapsed, duration)
  if (action === 'bet') return betScore(base, elapsed)
  return boost && correct ? base + WAVE_BONUS : base
}

export function recordLiveAnswer(playerId: string, questionId: string, choice: Choice,
  score: number, first: boolean, jokers: boolean) {
  const values = { participant_id: playerId, question_id: questionId, choice_id: choice.id, score }
  // D126. Une seule insertion victorieuse par question du tirage éphémère.
  const answers = supabase.from('quiz_answers')
  return first
    ? answers.insert({ ...values, ...(choice.is_correct ? { id: questionId } : {}) })
    : answers.upsert(values, { onConflict: 'participant_id,question_id', ignoreDuplicates: jokers })
}
