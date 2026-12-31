export const figures = [
  [['champagne', 'Arroser le deuxième'], ['shades', 'Lunettes Deal with it'], ['fireworks', 'Feu d’artifice']],
  [['umbrella', 'Ouvrir le parapluie'], ['splash', 'Arroser le premier'], ['heist', 'Chiper la couronne']],
  [['disco', 'Boule à facettes'], ['rocket', 'Décollage immédiat'], ['ladder', 'Sortir l’escabeau']],
  [['clap', 'Standing ovation'], ['hearts', 'Pluie de cœurs'], ['pie', 'Tarte à la crème']],
] as const

export const reactions = [
  ['clap', 'Bravo !'],
  ['laugh', 'Éclat de rire'],
  ['hearts', 'Cœurs'],
  ['horn', 'Corne de brume'],
  ['pie', 'Tarte !'],
] as const

export const signs = [
  [['ez', 'Trop facile 😎'], ['mom', 'Merci maman !'], ['rematch', 'Qui veut sa revanche ?']],
  [['rigged', 'C’était truqué !'], ['close', 'À deux doigts…'], ['slipped', 'J’ai glissé !']],
  [['podium', 'L’essentiel c’est le podium'], ['fairplay', 'Je visais le beau jeu'], ['tall', 'On me voit quand même !']],
  [['refund', 'Remboursez !'], ['again', 'On remet ça !'], ['warmup', 'Je m’échauffais !']],
] as const

export function optionsFor(rank: number, hasSecond: boolean) {
  return figures[Math.min(4, Math.max(1, rank)) - 1].filter(([key]) => hasSecond || key !== 'champagne')
}

export function signsFor(rank: number) {
  return signs[Math.min(4, Math.max(1, rank)) - 1]
}

export function signLabelFor(rank: number, key: string): string | null {
  const found = signsFor(rank).find(([value]) => value === key)
  return found ? found[1] : null
}

export type Finisher = { id: string, name: string, score: number, image?: string, rank: number }
export type Change = { id: string, name: string, score: number, earned: number }

export function photoFinishGap(rows: Pick<Finisher, 'score' | 'rank'>[]) {
  if (rows.length < 2) return null
  const [first, second] = rows
  if (first.score <= 0) return null
  const gap = first.score - second.score
  if (gap === 0) return { kind: 'tie' as const, gap: 0 }
  if (gap > 0 && gap <= 150) return { kind: 'close' as const, gap }
  return null
}

export function swings(rows: Change[], tied = false) {
  // Les lignes arrivent dans l’ordre du classement final. En cas d’égalité,
  // conserver l’ordre d'inscription oral ou départager le QCM par identifiant.
  const before = rows.map(r => ({ ...r, score: r.score - r.earned }))
    .sort((a, b) => b.score - a.score || (tied ? 0 : a.id.localeCompare(b.id)))
  const moves = rows.map((r, i) => {
    const old = before.findIndex(b => tied ? b.score === r.score - r.earned : b.id === r.id)
    const current = tied ? rows.findIndex(b => b.score === r.score) : i
    return { ...r, delta: old - current }
  })
  const up = moves.filter(r => r.delta > 0).sort((a, b) => b.delta - a.delta)[0]
  const down = moves.filter(r => r.delta < 0).sort((a, b) => a.delta - b.delta)[0]
  return { up, down }
}
