import { betScore, MUSHROOM_SCORE, WAVE_BONUS } from './jokers'
import { computeAnswerScore, POINTS_PER_CORRECT } from './scoring'

/** Retard toléré entre le départ de la manche en base et son affichage sur un téléphone (D138). */
export const CLOCK_TOLERANCE_MS = 3000

/**
 * Temps de réponse retenu : celui du téléphone, sauf s'il est plus court que ce que le serveur
 * juge possible. `since` = temps écoulé côté serveur depuis l'apparition des choix, si connu.
 */
export function boundedElapsed(claimed: number, since: number | null) {
  return Math.max(0, claimed, since === null ? 0 : since - CLOCK_TOLERANCE_MS)
}

export function livePoints(correct: boolean, elapsed: number, duration: number,
  first: boolean, action: string | undefined, boost: boolean, secondTry: boolean) {
  if (secondTry) return correct ? MUSHROOM_SCORE : 0
  const base = first && correct ? POINTS_PER_CORRECT : computeAnswerScore(correct, elapsed, duration)
  if (action === 'bet') return betScore(base, elapsed)
  return boost && correct ? base + WAVE_BONUS : base
}
