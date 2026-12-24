import { useCallback, useEffect, useState } from 'react'
import { botNames, profiles, type Profile } from './bots'
import type { DoorState, GrooveControlMode, RacerState, StepSide } from './groove'
import type { KarenAlertState, WrapPlayerState } from './wrap'

// Bots de répétition des mini-jeux (D145). La TV, seul arbitre, les fait jouer : ni base ni réseau.
const botId = (profile: Profile) => 'bot:' + profile
export const partyProfile = (id: string) => profiles.find((p) => botId(p) === id)
export const partyBot = (profile: Profile) => ({
  id: botId(profile), nickname: botNames[profile], avatar_id: null,
  client_session_id: botId(profile), game_id: '', created_at: '',
})

/** Choix du salon, gardé au rechargement de l’onglet TV. */
export function usePartyBots(gameId: string) {
  const [bots, setBots] = useState<Profile[]>([])
  const key = 'party-bots:' + gameId
  useEffect(() => {
    const saved = sessionStorage.getItem(key)?.split(',') ?? []
    setBots(profiles.filter((p) => saved.includes(p)))
  }, [key])
  const toggle = useCallback((profile: Profile) => {
    setBots((current) => {
      const next = profiles.filter((p) => current.includes(p) !== (p === profile))
      sessionStorage.setItem(key, next.join(','))
      return next
    })
  }, [key])
  return { bots, toggle }
}

const between = (random: () => number, min: number, max: number) => min + random() * (max - min)

/** Un danseur : s’arrête avec un temps de réaction, parfois trop tard, parfois repart trop tôt. */
export function createGrooveBots(random = Math.random) {
  const dancers = new Map<string, { door: DoorState, next: number, stop: number, restart: number }>()
  return (r: RacerState, door: DoorState, now: number, mode: GrooveControlMode): { side: StepSide, amplitude: number } | null => {
    const profile = partyProfile(r.participantId)
    if (!profile || r.finishedAtMs !== null || now < r.stunnedUntilMs) return null
    const pro = profile === 'competitive'
    let d = dancers.get(r.participantId)
    if (!d) dancers.set(r.participantId, d = { door, next: now + between(random, 100, 500), stop: Infinity, restart: Infinity })
    if (d.door !== door) {
      d.door = door
      if (door === 'warning') d.stop = now + (pro ? between(random, 250, 950) : between(random, 500, 1700))
      if (door === 'lingering' && random() < (pro ? 0.08 : 0.3)) d.restart = now + between(random, 300, 800)
      if (door === 'dancing') {
        d.stop = d.restart = Infinity
        d.next = now + (pro ? between(random, 120, 350) : between(random, 250, 700))
      }
    }
    const moving = door === 'dancing' || (door === 'lingering' ? now >= d.restart : now < d.stop)
    if (!moving || r.caughtInCurrentPhase || now < d.next) return null
    const thumbs = mode === 'thumbs'
    d.next = now + (pro
      ? between(random, thumbs ? 160 : 290, thumbs ? 260 : 430)
      : between(random, thumbs ? 250 : 420, thumbs ? 400 : 650))
    return { side: r.lastSide === 'L' ? 'R' : 'L', amplitude: between(random, 0.2, 0.8) }
  }
}

/** Une manche chez Selfridges : une couche visée, un réflexe, et quelques paniques sur fausse alerte. */
export function createWrapBots(random = Math.random) {
  const clients = new Map<string, { target: number, alert: KarenAlertState, flee: number }>()
  return (p: WrapPlayerState, layer: number, alert: KarenAlertState, now: number): boolean => {
    const profile = partyProfile(p.participantId)
    if (!profile || p.roundStatus !== 'waiting') return false
    const pro = profile === 'competitive'
    let c = clients.get(p.participantId)
    if (!c) clients.set(p.participantId, c = {
      target: Math.floor(pro ? between(random, 5, 10) : between(random, 3, 7)), alert: 'calm', flee: Infinity,
    })
    const client = c
    const plan = (delay: number) => { client.flee = Math.min(client.flee, now + delay) }
    if (c.alert !== alert) {
      c.alert = alert
      if (alert === 'spotting') plan(pro ? between(random, 300, 800) : between(random, 500, 1300))
      if (alert === 'feint' && random() < (pro ? 0.05 : 0.25)) plan(between(random, 300, 700))
    }
    if (layer >= c.target) plan(between(random, 100, 900))
    return now >= client.flee
  }
}
