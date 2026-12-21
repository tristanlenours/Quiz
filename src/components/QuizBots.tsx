import { useEffect, useRef, useState } from 'react'
import { botAction, botNames, botPick, botProfile, BotPlan, localPlan, profiles, Profile } from '@/bots'
import { effects, HOURGLASS_MS, inventory, race, Round } from '@/jokers'
import { shuffleChoicesForGame } from '@/choiceOrder'
import { livePoints, recordLiveAnswer } from '@/liveAnswers'
import { Choice, Participant, Question } from '@/types/types'

function post(data: object, url = '/api/jokers/bots') {
  return fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data), signal: AbortSignal.timeout(4800),
  })
}

export function BotControls({ gameId, players }: { gameId: string, players: Participant[] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function toggle(profile: Profile, remove: boolean) {
    setBusy(true)
    setError('')
    try {
      const response = await post({ gameId, profile, action: remove ? 'remove' : 'add' })
      if (!response.ok) setError((await response.json()).error)
    } catch {
      setError('Connexion interrompue. Vérifiez le salon.')
    } finally { setBusy(false) }
  }
  return <section className="flex items-center flex-wrap gap-2 text-white">
    <strong className="mr-2">Bots de test</strong>
    {profiles.map(profile => {
      const active = players.some(p => botProfile(p) === profile)
      return <button key={profile} type="button" aria-pressed={active}
        disabled={busy || (!active && players.length >= 15)}
        onClick={() => toggle(profile, active)}
        className={'rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50 ' +
          (active ? 'bg-teal-300 text-slate-950' : 'bg-slate-700 hover:bg-slate-600')}>
        {active ? 'Retirer' : 'Ajouter'} {botNames[profile]}
      </button>
    })}
    <p className="w-full text-xs text-slate-300">{error || 'Avec un bot, le texte des questions et des choix est envoyé à DeepSeek V4.1.'}</p>
  </section>
}

type Props = {
  gameId: string
  players: Participant[]
  question: Question
  choices: Choice[]
  duration: number
  first: boolean
  total: number
  shown: boolean
  revealed: boolean
  previous?: Round
  history?: Round[]
  stopped: () => boolean
}

export function QuizBots(props: Props) {
  const { gameId, question, revealed, players } = props
  const [plan, setPlan] = useState<BotPlan>()
  useEffect(() => {
    if (revealed) return
    let cancelled = false
    post({ gameId, questionId: question.id, action: 'plan' })
      .then(res => res.ok ? res.json() : localPlan())
      .catch(localPlan)
      .then(result => { if (!cancelled) setPlan(result) })
    return () => { cancelled = true }
  }, [gameId, question.id, revealed])

  return <>
    <span data-testid="bot-status" className="rounded-full bg-slate-800 px-3 py-1 text-xs text-teal-200">
      🤖 {plan?.source ?? (revealed ? 'Bots' : 'Réflexion…')}
    </span>
    {players.map(player => {
      const profile = botProfile(player)
      return profile && <Bot key={player.id} {...props} player={player} profile={profile} plan={plan} />
    })}
  </>
}

function Bot(props: Props & { player: Participant, profile: Profile, plan?: BotPlan }) {
  const { player, profile, shown, revealed, plan, gameId, question } = props
  const latest = useRef(props)
  const [fallback] = useState(localPlan)
  useEffect(() => { latest.current = props })

  useEffect(() => {
    if (!shown || revealed) return
    const start = Date.now()
    const timer = setInterval(() => {
      const { stopped, previous, choices, first, duration, plan } = latest.current
      if (stopped() || !plan || (!previous && question.order > 0)) return
      const d = plan.decisions[profile]
      const fx = effects(previous ?? [], player.id)
      const elapsed = Date.now() - start
      if (elapsed >= (fx.hourglass ? Math.min(duration, HOURGLASS_MS) : duration)) {
        clearInterval(timer)
        return
      }
      const delay = d.delay + fx.blockMs + (fx.banana ? 850 : 0)
      if (elapsed < delay + (missed ? 1450 : 0)) return
      const decoy = fx.action === 'half' && shuffleChoicesForGame(
        choices.filter(c => !c.is_correct), player.id + question.id
      )[0]
      const options = choices.filter(c => c !== missed && (!decoy || c === decoy || c.is_correct))
      const recognition = question.question_type === 'blind_test' || !!question.image_url || !!question.video_url
      const pick = options.indexOf(choices[d.pick])
      const choice = botPick({ ...d, pick }, options, recognition)
      if (fx.mushroom && !missed && !choice.is_correct) {
        missed = choice
        return
      }
      clearInterval(timer)
      const score = livePoints(choice.is_correct, elapsed, duration, first, fx.action, fx.waveBoost, !!missed)
      void recordLiveAnswer(player.id, question.id, choice, score, first, true).then(({ error }) => {
        if (error && error.code !== '23505') console.warn('Réponse du bot indisponible', error.code)
      })
    }, 100)
    let missed: Choice | undefined
    return () => clearInterval(timer)
  }, [shown, revealed, player.id, profile, question.id, question.order, question.image_url, question.video_url, question.question_type])

  useEffect(() => {
    if (!revealed) return
    const d = (plan ?? fallback).decisions[profile]
    const start = Date.now()
    let busy = false
    const sent = new Set<string>()
    const timer = setInterval(async () => {
      const { history, total, first } = latest.current
      const round = history?.[question.order]
      if (!history || !round || busy || Date.now() - start < (profile === 'competitive' ? 650 : 1500)) return
      const me = round.find(p => p.participant_id === player.id)
      if (!me) return
      const stock = inventory(history, player.id, first)
      const fx = effects(round, player.id)
      const { leader, available } = race(history, total)
      const others = round.map(p => p.participant_id).filter(id => id !== player.id)
      const target = profile === 'competitive' && leader !== player.id
        ? leader : others[Math.floor(Math.random() * others.length)]
      const defend = fx.attackers.length && !fx.closed && stock.shield && d.defend
      const action = !me.text_answer || me.text_answer === '+shield'
        ? botAction(d, stock, target, available === player.id)
        : defend ? 'shield' : null
      if (!action || sent.has(action)) return
      busy = true
      try {
        const response = await post({ action, gameId, questionId: question.id,
          playerId: player.id, sessionId: player.client_session_id }, '/api/jokers')
        if (response.ok) sent.add(action)
      } catch {
        // La prochaine lecture de l'historique permettra une nouvelle tentative.
      } finally { busy = false }
    }, 450)
    return () => clearInterval(timer)
  }, [revealed, plan, fallback, profile, gameId, question.id, question.order, player.id, player.client_session_id])
  return null
}
