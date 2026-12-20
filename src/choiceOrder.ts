/**
 * Mélange déterministe de l'ordre des choix à l'affichage (D111).
 *
 * - Corrige le biais « bonne réponse en A » sans réécrire les packs en base
 *   (donc sans déclencher la purge des scores D70).
 * - Trie d'abord par `id` pour être totalement indépendant de l'ordre renvoyé
 *   par PostgreSQL.
 * - Avec la graine `${gameId}:${question.id}`, l'Écran Hôte (TV) et toutes
 *   les manettes d'une même partie affichent exactement le même ordre (et les
 *   mêmes couleurs A/B/C/D), tout en variant d'une partie à l'autre.
 */
function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(a: number): () => number {
  let state = a >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffleChoicesForGame<T extends { id: string }>(
  choices: T[],
  seed: string
): T[] {
  const ordered = [...choices].sort((a, b) => a.id.localeCompare(b.id))
  const rng = mulberry32(hashSeed(seed))
  for (let i = ordered.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[ordered[i], ordered[j]] = [ordered[j], ordered[i]]
  }
  return ordered
}
