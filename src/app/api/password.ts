import { createHash, timingSafeEqual } from 'node:crypto'

const digest = (value: string) => createHash('sha256').update(value).digest()

/** Mots de passe lus au runtime. Aucune valeur par défaut : le dépôt est public (D137). */
export function configuredPassword(...names: string[]) {
  const env = process.env as Record<string, string | undefined>
  return names.map((name) => env[name]?.trim()).find(Boolean)
}

export function samePassword(candidate: unknown, expected: string) {
  return typeof candidate === 'string' && timingSafeEqual(digest(candidate.trim()), digest(expected))
}
