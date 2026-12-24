export const ORAL_SEQUENCE = -4

type Player = { id: string, name: string, score: number }
export type OralState = {
  revision: number
  phase: 'lobby' | 'open' | 'held' | 'reveal' | 'result'
  index: number
  count: number
  target: 'artist' | 'title'
  referee: Player | null
  players: Player[]
  hand: string | null
  missed: string[]
  /** Proposition d’un bot qui a la main, lue par l’arbitre (D145) */
  said?: string
}

export type OralView = OralState & {
  me: string
  pin: string
  audio?: string
  cover?: string
  answer?: { artist: string, title: string }
}

export function initialOral(count: number, target: OralState['target'] = 'title'): OralState {
  return {
    revision: 0, phase: 'lobby', index: 0, count, target, referee: null,
    players: [], hand: null, missed: [],
  }
}

// La révision inclut les réouvertures du buzzer au sein d’une même manche.
export function moveOral(s: OralState, me: string, action: string, name = ''): OralState | null {
  const next: OralState = { ...s, revision: s.revision + 1, said: undefined }
  const referee = s.referee?.id === me
  const playing = s.players.some(p => p.id === me)
  if (s.phase === 'lobby') {
    if (action === 'start' && referee && s.players.length) return { ...next, phase: 'open' }
    if (action === 'leave' && playing) return { ...next, players: s.players.filter(p => p.id !== me) }
    if (!name || playing || referee || s.players.some(p => p.name === name) || s.referee?.name === name) return null
    const player = { id: me, name, score: 0 }
    if (action === 'referee' && !s.referee) return { ...next, referee: player }
    if (action === 'join' && s.players.length < 15) return { ...next, players: [...s.players, player] }
    return null
  }
  if (s.phase === 'open' && action === 'buzz' && playing && !s.missed.includes(me)) {
    return { ...next, hand: me, phase: 'held' }
  }
  if (!referee) return null
  if (s.phase === 'held' && s.hand) {
    if (action === 'accept') {
      const players = s.players.map(p => p.id === s.hand ? { ...p, score: p.score + 1000 } : p)
      return { ...next, players, phase: 'reveal' }
    }
    if (action === 'refuse') {
      const missed = [...s.missed, s.hand]
      return { ...next, hand: null, missed, phase: missed.length === s.players.length ? 'reveal' : 'open' }
    }
  }
  if (s.phase === 'open' && action === 'skip') return { ...next, phase: 'reveal' }
  if (s.phase === 'reveal' && action === 'next') {
    if (s.index + 1 === s.count) return { ...next, phase: 'result' }
    return { ...next, phase: 'open', hand: null, missed: [], index: s.index + 1 }
  }
  return null
}
