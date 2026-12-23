export const generators = {
  culture_mix: { title: 'Culture générale', anchor: 'culture' },
  logic_mix: { title: 'Défi logique', anchor: 'logique' },
}
export type Generator = keyof typeof generators
export const isQuizMix = (id?: string | null): id is Generator =>
  typeof id === 'string' && Object.hasOwn(generators, id)
export const temporaryThemes = ['blind_mix', ...Object.keys(generators)]
export const isTemporary = (id?: string | null) => !!id && temporaryThemes.includes(id)

export const subjects = {
  history: 'Histoire', geography: 'Géographie', maths: 'Maths',
  science: 'Sciences', sport: 'Sport', books: 'Littérature',
}
export const levels = { easy: 'Facile', hard: 'Difficile' }
export type Subject = keyof typeof subjects
export type Level = keyof typeof levels
export const allSubjects = Object.keys(subjects) as Subject[]
export const perSubject = 12

export type Settings = {
  count: number
  seconds: 20 | 30
  jokers: boolean
} & (
  | { kind: 'culture_mix', topics: Subject[], level: Level }
  | { kind: 'logic_mix' }
)

export function defaults(kind: Generator): Settings {
  return kind === 'culture_mix'
    ? { kind, topics: allSubjects, level: 'easy', count: 12, seconds: 20, jokers: false }
    : { kind, count: 10, seconds: 30, jokers: false }
}

export function maximum(settings: Settings) {
  return settings.kind === 'logic_mix' ? 30 : Math.min(30, settings.topics.length * perSubject)
}

export function validSettings(s: Partial<Settings> | null): s is Settings {
  if (!s || !isQuizMix(s.kind) || typeof s.jokers !== 'boolean'
    || (s.seconds !== 20 && s.seconds !== 30)
    || typeof s.count !== 'number' || !Number.isInteger(s.count) || s.count < 2 || s.count > 30) return false
  if (s.kind === 'logic_mix') return !('level' in s || 'topics' in s)
  return s.kind === 'culture_mix' && typeof s.level === 'string' && Object.hasOwn(levels, s.level)
    && Array.isArray(s.topics) && s.topics.length <= allSubjects.length
    && s.topics.every(t => allSubjects.includes(t)) && new Set(s.topics).size === s.topics.length
    && s.count <= s.topics.length * perSubject
}

export function validRecent(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length <= 256 &&
    ids.every(id => typeof id === 'string' && id.length <= 40)
}
