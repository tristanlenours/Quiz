export const families = {
  all: 'Tous les styles',
  pop: 'Pop & Bubble Gum',
  electro: 'Eurodance & Électro soirée',
  latin: 'Latin & Afro House',
  rock: 'Rock & Indé',
  fr: 'FR & Roadtrip',
}
export const levels = { easy: 'Facile', normal: 'Normal', hard: 'Difficile' }
export const scoringModes = { quiz: 'Quiz', first: 'Winner takes all', oral: 'Oral avec arbitre' }
export type MixSettings = {
  level: keyof typeof levels
  family: keyof typeof families
  scoring: keyof typeof scoringModes
  seconds: 20 | 30
  count: number
  jokers: boolean
}

export const defaults: MixSettings = {
  level: 'normal', family: 'all', scoring: 'quiz', seconds: 20, count: 10, jokers: true,
}

export function validSettings(s: Partial<MixSettings> | null): s is MixSettings {
  return !!s && typeof s.level === 'string' && Object.hasOwn(levels, s.level)
    && typeof s.family === 'string' && Object.hasOwn(families, s.family)
    && typeof s.scoring === 'string' && Object.hasOwn(scoringModes, s.scoring)
    && (s.seconds === 20 || s.seconds === 30) && typeof s.jokers === 'boolean'
    && !(s.scoring === 'oral' && s.jokers)
    && typeof s.count === 'number' && Number.isInteger(s.count) && s.count >= 2 && s.count <= 30
}

type MixSet = { avatar_theme?: string | null, description?: string | null }

export function readMix(set?: MixSet | null): { first: boolean, hints: string[] } {
  if (set?.avatar_theme === 'blind_mix' && set.description) {
    try {
      const { scoring, hints } = JSON.parse(set.description)
      return { first: scoring === 'first', hints: Array.isArray(hints) ? hints.filter(h => typeof h === 'string') : [] }
    } catch { /* Ancien tirage sans indices */ }
  }
  return { first: false, hints: [] }
}

export type Song = {
  id: number
  family: string
  artist: string
  title: string
  year: number
  audio: string
  cover: string
}

export function musicHint(song: Song) {
  const family = families[song.family as keyof typeof families]
  return family + ' · Édition des années ' + Math.floor(song.year / 10) * 10
}

function shuffled<T>(items: T[]) {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

const fold = (s: string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')

export async function drawMix(
  catalog: Song[],
  settings: MixSettings,
  recent: number[],
  playable: (song: Song) => Promise<boolean>,
) {
  const { level, count, family } = settings
  const byArtist = new Map<string, Song[]>()
  for (const song of catalog) {
    if (family !== 'all' && family !== song.family) continue
    const key = fold(song.artist)
    if (!byArtist.has(key)) byArtist.set(key, [])
    byArtist.get(key)!.push(song)
  }
  const groups = Array.from(byArtist.values()).filter(group => group.length >= 4)
  const last = new Map(recent.map((id, i) => [id, i + 1]))
  const rank = (song: Song) => last.get(song.id) ?? 0
  // Même poids pour chaque artiste. Les titres déjà joués passent en fin de file.
  const limit = level === 'easy' ? 3 : level === 'normal' ? 12 : 30
  const queues = shuffled(groups).map(group =>
    shuffled(group.slice(0, limit)).sort((a, b) => rank(a) - rank(b))
  )
  const picked: Song[] = []
  const titles = new Set<string>()
  let attempts = 0
  while (picked.length < count && queues.length && attempts < count + 24) {
    queues.sort((a, b) => rank(a[0]) - rank(b[0]))
    const batch = queues.splice(0, Math.min(8, count - picked.length))
    attempts += batch.length
    const ok = await Promise.all(batch.map(q => playable(q[0])))
    batch.forEach((q, i) => {
      const song = q.shift()!
      const title = fold(song.title)
      if (ok[i] && !titles.has(title)) {
        picked.push(song)
        titles.add(title)
      } else if (q.length) queues.push(q)
    })
  }
  if (picked.length < count) throw Error('Extraits insuffisants')

  const easy = level === 'easy'
  const body = easy ? 'Qui interprète ce morceau ?' : 'Quel est le titre de ce morceau ?'
  return shuffled(picked).map(song => {
    const answer = easy ? song.artist : song.title
    const seen = new Set([fold(answer)])
    const options = [answer]
    const decoys = level === 'hard'
      ? byArtist.get(fold(song.artist))!
      : groups.filter(g => g[0].family === song.family && fold(g[0].artist) !== fold(song.artist))
          .map(g => g[Math.floor(Math.random() * Math.min(g.length, limit))])
    for (const other of shuffled(decoys)) {
      const label = easy ? other.artist : other.title
      const key = fold(label)
      if (seen.has(key) || (!easy && titles.has(key))) continue
      seen.add(key)
      options.push(label)
      if (options.length === 4) break
    }
    if (options.length !== 4) throw Error('Choix insuffisants')
    return {
      song, body,
      choices: options.map(body => ({ body, is_correct: body === answer })),
    }
  })
}
