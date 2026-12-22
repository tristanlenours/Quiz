/**
 * État de la manche en cours gardé sur le téléphone (D136) : recharger la manette ne doit ni
 * relancer le chrono (bonus de vitesse, Pari, Fusée, Sablier) ni rendre la seconde chance du Champi.
 * Une seule entrée par partie, effacée à la révélation pour qu'un rejeu reparte de zéro.
 */
export type RoundState = { questionId: string; startedAt: number; triedId: string | null }

/** Marge après le chrono : au-delà, l'entrée vient d'une partie précédente. */
const STALE_MARGIN_MS = 30_000
const key = (gameId: string, playerId: string) => `quiz_round_${gameId}_${playerId}`

export function parseRound(raw: string | null, questionId: string, durationMs: number, now: number): RoundState | null {
  try {
    const saved = JSON.parse(raw ?? 'null') as RoundState | null
    if (!saved || saved.questionId !== questionId || !Number.isFinite(saved.startedAt)) return null
    const age = now - saved.startedAt
    if (age < 0 || age > durationMs + STALE_MARGIN_MS) return null
    return { ...saved, triedId: saved.triedId ?? null }
  } catch {
    return null
  }
}

export function readRound(gameId: string, playerId: string, questionId: string, durationMs: number) {
  try {
    return parseRound(localStorage.getItem(key(gameId, playerId)), questionId, durationMs, Date.now())
  } catch {
    return null
  }
}

export function saveRound(gameId: string, playerId: string, round: RoundState) {
  try {
    localStorage.setItem(key(gameId, playerId), JSON.stringify(round))
  } catch {
    // Stockage bloqué : la partie continue, sans reprise après rechargement
  }
}

export function clearRound(gameId: string, playerId: string) {
  try {
    localStorage.removeItem(key(gameId, playerId))
  } catch {
    // Rien à effacer
  }
}
