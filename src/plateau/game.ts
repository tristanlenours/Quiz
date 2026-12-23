export const PLATEAU_SEQUENCE = -3
export const storageKey = (id: string) => 'plateau:' + id

export type Card = {
  prompt: string
  choices: string[]
  correct: number
  audio?: string
  credit?: string
  scene?: string
  memory?: string[]
}
export type Round = { title: string; buzz: boolean; cards: Card[] }
export type Program = { teams: boolean; rounds: Round[] }
export type Player = { id: string; name: string; avatar?: string; score: number }
export type Phase = 'intro' | 'look' | 'play' | 'reveal' | 'podium'
export type Match = {
  program: Program
  players: Player[]
  round: number
  question: number
  phase: Phase
  turn: number
  until: number
  owner: string | null
  exclusiveUntil: number
  answers: Record<string, number>
  pausedAt: number | null
}
export type Input = { id: string; turn: number; choice: number | 'buzz' }

export function start(program: Program, players: Player[], now: number): Match {
  return {
    program, players, round: 0, question: 0, phase: 'intro', turn: 1,
    until: now + 30000, owner: null, exclusiveUntil: 0, answers: {}, pausedAt: null,
  }
}

export function current(m: Match) {
  const round = m.program.rounds[m.round]
  const card = round.cards[m.question]
  const points = (round.buzz ? 150 : 100) * (m.round === 3 ? 2 : 1)
  return { round, card, points }
}

function reveal(m: Match, now: number): Match {
  const { card, points } = current(m)
  return {
    ...m, phase: 'reveal', owner: null, turn: m.turn + 1, until: now + 25000,
    players: m.players.map(p => m.answers[p.id] === card.correct
      ? { ...p, score: p.score + points } : p),
  }
}

function open(m: Match, now: number): Match {
  const { card, round } = current(m)
  const look = m.phase !== 'look' && (card.memory || !round.buzz)
  const seconds = look ? (card.memory ? 10 : 5) : 45
  return { ...m, phase: look ? 'look' : 'play', until: now + seconds * 1000, turn: m.turn + 1 }
}

// Seule la TV avance l’horloge. Chaque changement de main invalide les messages en transit.
export function advance(m: Match, now: number): Match {
  if (m.pausedAt !== null || m.phase === 'podium') return m
  if (m.phase === 'intro' || m.phase === 'look') return open(m, now)
  if (m.phase === 'play') return reveal(m, now)
  const next = { ...m, answers: {}, question: m.question + 1 }
  if (next.question < current(m).round.cards.length) return open(next, now)
  if (m.round === 3) return { ...m, phase: 'podium', turn: m.turn + 1 }
  return { ...next, round: m.round + 1, question: 0, phase: 'intro',
    until: now + 30000, turn: m.turn + 1 }
}

export function pause(m: Match, now: number): Match {
  if (m.phase === 'podium') return m
  if (m.pausedAt === null) return { ...m, pausedAt: now, turn: m.turn + 1 }
  const elapsed = now - m.pausedAt
  return { ...m, pausedAt: null, until: m.until + elapsed,
    exclusiveUntil: m.exclusiveUntil + elapsed, turn: m.turn + 1 }
}

function record(m: Match, id: string, choice: number, now: number): Match {
  const answers = { ...m.answers, [id]: choice }
  const { round, card } = current(m)
  const next = { ...m, answers, owner: null, turn: m.turn + Number(round.buzz) }
  return (round.buzz && choice === card.correct) || Object.keys(answers).length === m.players.length
    ? reveal(next, now) : next
}

export function tick(m: Match, now: number): Match {
  if (m.pausedAt !== null || m.phase === 'podium') return m
  if (now >= m.until) return advance(m, now)
  return m.owner && now >= m.exclusiveUntil ? record(m, m.owner, -1, now) : m
}

export function play(m: Match, input: Input, now: number): Match {
  const { id, turn, choice } = input
  if (m.phase !== 'play' || m.pausedAt !== null || turn !== m.turn ||
      !m.players.some(p => p.id === id) || id in m.answers) return m
  const checked = tick(m, now)
  if (checked !== m) return checked
  const { round } = current(m)
  if (choice === 'buzz') {
    if (!round.buzz || m.owner) return m
    return { ...m, owner: id, exclusiveUntil: Math.min(now + 7000, m.until), turn: m.turn + 1 }
  }
  if ((round.buzz && m.owner !== id) || !Number.isInteger(choice) || choice < 0 || choice > 3) return m
  return record(m, id, choice, now)
}

// Projection explicite. Le programme, les médias et les choix des adversaires restent sur la TV.
export function publicView(m: Match) {
  const { card, round, points } = current(m)
  const reveal = m.phase === 'reveal'
  const hide = m.phase === 'intro' || m.phase === 'podium' || (m.phase === 'look' && !!card.memory)
  return {
    title: round.title, buzz: round.buzz, points, count: round.cards.length,
    phase: m.phase, round: m.round, question: m.question, turn: m.turn,
    paused: m.pausedAt !== null, owner: m.owner, players: m.players,
    answered: Object.keys(m.answers),
    prompt: hide ? '' : card.prompt,
    choices: reveal || (m.phase === 'play' && (!round.buzz || m.owner)) ? card.choices : [],
    solution: reveal ? card.choices[card.correct] : '',
    winners: reveal ? m.players.filter(p => m.answers[p.id] === card.correct).map(p => p.id) : [],
  }
}
export type View = ReturnType<typeof publicView>
export type Snapshot = { teams: boolean; view: View | null; seconds: number; serial: number }

export function secondsLeft(m: Match, now: number) {
  const until = m.owner ? m.exclusiveUntil : m.until
  return Math.max(0, Math.ceil((until - (m.pausedAt ?? now)) / 1000))
}

export function ranking(players: Player[]) {
  const sorted = [...players].sort((a,b) => b.score - a.score)
  return sorted.map(p => ({ ...p, rank: sorted.findIndex(s => s.score === p.score) + 1 }))
}
