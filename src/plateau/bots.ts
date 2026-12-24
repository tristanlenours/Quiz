import { botNames, botPick, localPlan, profiles, Profile } from '../bots'
import { current, Input, Match, Player } from './game'

// Bots de répétition du plateau (D145) : profils de D129 joués par la TV, sans réseau ni base.
const botId = (profile: Profile) => 'bot:' + profile
export const botPlayer = (profile: Profile): Player => ({ id: botId(profile), name: botNames[profile], score: 0 })

// Au buzzer, pas de temps de lecture : laisser aux humains celui de lire la question.
const READING_MS = 2000

/** Rend, à chaque battement de la TV, le prochain geste d’un bot. Mêmes règles que les téléphones. */
export function createBots(random = Math.random) {
  let question = ''
  let turn = -1
  let since = 0
  let plan = localPlan().decisions
  return (m: Match, now: number): Input | null => {
    if (m.phase !== 'play' || m.pausedAt !== null) return null
    const key = m.round + '-' + m.question
    if (key !== question) {
      question = key
      plan = localPlan().decisions
    }
    // Rebond ou reprise : chacun reprend son temps de réaction
    if (turn !== m.turn) {
      turn = m.turn
      since = now
    }
    const { round, card } = current(m)
    for (const profile of profiles) {
      const id = botId(profile)
      if (id in m.answers || !m.players.some(p => p.id === id)) continue
      const d = plan[profile]
      if (round.buzz && !m.owner) {
        if (now - since >= d.delay + READING_MS) return { id, turn: m.turn, choice: 'buzz' }
        continue
      }
      if (round.buzz && m.owner !== id) continue
      if (now - since < (round.buzz ? 1000 + d.delay / 3 : d.delay)) continue
      // Au rebond, ne pas répéter une erreur déjà entendue
      const missed = round.buzz ? Object.values(m.answers) : []
      const options = card.choices.map((_, index) => ({ index, is_correct: index === card.correct }))
        .filter(o => !missed.includes(o.index))
      const pick = options.length > 1 ? botPick(d, options, true, random) : options[0]
      return { id, turn: m.turn, choice: pick.index }
    }
    return null
  }
}
