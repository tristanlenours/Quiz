/**
 * Mode Défi 1v1 sans TV (D150).
 *
 * Une session Défi est identifiée sans migration SQL par un UUID v8 combiné à
 * `play_mode = 'solo'` et `is_training = true` :
 * - exclue du classement des packs (`fetchPackScores` filtre `is_training = false`) ;
 * - exclue de l'accueil par PIN (`page.tsx` filtre `play_mode !== 'solo'`) ;
 * - exclue des Jokers (`isJokerGame` exige `play_mode === 'live'`) ;
 * - nettoyée automatiquement au bout de 24 h (`/api/studio/cleanup`).
 */

export const DEFI_MAX_PLAYERS = 2

export function defiGameId(): string {
  const id = crypto.randomUUID()
  return id.slice(0, 14) + '8' + id.slice(15)
}

export function isDefiGame(game: {
  id: string
  is_training?: boolean
  play_mode?: string
}): boolean {
  return (
    game.id[14] === '8' &&
    game.is_training === true &&
    game.play_mode === 'solo'
  )
}

export type DefiAnswerRow = {
  participant_id: string
  question_id: string
  choice_id: string | null
  score: number
}

export type DefiPlayerStats = {
  participantId: string
  totalScore: number
  correctCount: number
  answeredCount: number
  byQuestion: Record<string, { choiceId: string | null; score: number }>
}

export type DuelSummary = {
  players: DefiPlayerStats[]
  winnerId: string | null
  margin: number
}

export function computeDuelSummary(
  participantIds: string[],
  answers: DefiAnswerRow[],
  questionIds: string[]
): DuelSummary {
  const allowedQuestions = new Set(questionIds)
  const players: DefiPlayerStats[] = participantIds.map((participantId) => {
    const byQuestion: Record<string, { choiceId: string | null; score: number }> = {}
    let totalScore = 0
    let correctCount = 0
    let answeredCount = 0

    for (const a of answers) {
      if (a.participant_id !== participantId) continue
      if (!allowedQuestions.has(a.question_id)) continue
      byQuestion[a.question_id] = { choiceId: a.choice_id, score: a.score }
      totalScore += a.score
      if (a.choice_id) answeredCount++
      if (a.score > 0) correctCount++
    }

    return { participantId, totalScore, correctCount, answeredCount, byQuestion }
  })

  const sorted = [...players].sort(
    (a, b) =>
      b.totalScore - a.totalScore ||
      b.correctCount - a.correctCount ||
      a.participantId.localeCompare(b.participantId)
  )

  let winnerId: string | null = null
  let margin = 0
  if (sorted.length >= 2) {
    margin = sorted[0].totalScore - sorted[1].totalScore
    if (margin > 0) winnerId = sorted[0].participantId
  } else if (sorted.length === 1) {
    winnerId = sorted[0].participantId
  }

  return { players: sorted, winnerId, margin }
}

export function roundOutcome(
  myScore: number,
  oppScore: number
): 'win' | 'lose' | 'tie' {
  if (myScore > oppScore) return 'win'
  if (myScore < oppScore) return 'lose'
  return 'tie'
}
