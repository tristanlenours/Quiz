export const figures = [
  [['champagne', 'Arroser le deuxième'], ['fireworks', 'Feu d’artifice']],
  [['umbrella', 'Ouvrir le parapluie'], ['splash', 'Arroser le premier']],
  [['disco', 'Boule à facettes'], ['rocket', 'Décollage immédiat']],
  [['clap', 'Standing ovation'], ['hearts', 'Pluie de cœurs']],
] as const
export const reactions = [['clap', 'Bravo !'], ['laugh', 'Éclat de rire'], ['hearts', 'Cœurs']] as const

export function optionsFor(rank: number, hasSecond: boolean) {
  return figures[Math.min(4, rank) - 1].filter(([key]) => hasSecond || key !== 'champagne')
}

export type Finisher = { id: string, name: string, score: number, image?: string, rank: number }
export type Change = { id: string, name: string, score: number, earned: number }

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
