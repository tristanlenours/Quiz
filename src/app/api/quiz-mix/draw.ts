import type { Settings as Any, Subject, CultureLevel } from '@/quizMix/settings'

// Le premier choix est le corrigé. Les écrans appliquent ensuite le mélange commun D111.
type Settings = Exclude<Any, { kind: 'observe_mix' }>
export type Row = [question: string, answer: string, wrong1: string, wrong2: string, wrong3: string]
export type Culture = Record<CultureLevel, Record<Subject, Row[]>>
export type Puzzle = [...Row, explanation: string]
export type Factory = () => Puzzle
type Round = { id: string, topic: Subject | number, row: Row | Puzzle }

function shuffled<T>(items: T[]) {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function draw(settings: Settings, recent: string[], culture: Culture, puzzles: Factory[][]) {
  const last = new Map(recent.map((id, i) => [id, i + 1]))
  const queue = <T>(prefix: string, items: T[]) =>
    shuffled(items.map((item, index) => ({ id: prefix + '-' + index, item })))
      .sort((a, b) => (last.get(a.id) ?? 0) - (last.get(b.id) ?? 0))

  const rounds: Round[] = []
  if (settings.kind === 'culture_mix') {
    const { topics, level, count } = settings
    const queues = topics.map(topic => ({
      topic, cards: queue(level + '-' + topic, culture[level][topic]),
    }))
    while (rounds.length < count) {
      const cycle = shuffled(queues)
      // Éviter la répétition du même thème à la frontière de deux cycles.
      if (cycle.length > 1 && cycle[0].topic === rounds.at(-1)?.topic) cycle.push(cycle.shift()!)
      for (const { topic, cards } of cycle) {
        const { id, item } = cards.shift()!
        rounds.push({ id, topic, row: item })
        if (rounds.length === count) break
      }
    }
  } else {
    const queues = puzzles.map((group, i) => queue('logic-' + i, group))
    for (let i = 0; i < settings.count; i++) {
      // Interpoler les parties courtes de bout en bout et équilibrer les longues.
      const stage = settings.count < queues.length
        ? Math.round(i * (queues.length - 1) / (settings.count - 1))
        : Math.floor(i * queues.length / settings.count)
      const { id, item } = queues[stage].shift()!
      rounds.push({ id, topic: stage + 1, row: item() })
    }
  }

  return rounds.map(({ id, topic, row: [body, answer, b, c, d, explanation] }) => {
    const labels = [answer, b, c, d]
    if (new Set(labels).size !== 4) throw Error('Choix en double')
    return {
      id, topic, body, explanation,
      choices: labels.map(label => ({ body: label, is_correct: label === answer })),
    }
  })
}
