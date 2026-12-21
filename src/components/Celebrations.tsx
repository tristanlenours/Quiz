import { useEffect, useRef, useState } from 'react'
import { supabase } from '@/types/types'
import { Change, Finisher, optionsFor, reactions, swings } from '@/celebrations'
import css from './Celebrations.module.css'

type Event = { player: string, key: string, stamp: number }
const channelName = (id: string) => 'ceremony-' + id
const reactionLabel = { clap: '👏', hearts: '💗', laugh: '😂' }

export function useCeremony(gameId: string, active: boolean, final: boolean) {
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [bursts, setBursts] = useState<Event[]>([])
  const finished = useRef(final)
  useEffect(() => { finished.current = final }, [final])
  useEffect(() => {
    setPicks({})
    setBursts([])
    if (!active) return
    const last = new Map<string, number>()
    const channel = supabase.channel(channelName(gameId))
      .on('broadcast', { event: 'show' }, ({ payload }) => {
        const { player, key, reaction } = payload ?? {}
        if (typeof player !== 'string' || !/^[\w-]{12,48}$/.test(player) ||
            typeof key !== 'string' || key.length > 16 || last.size > 64) return
        const stamp = Date.now()
        if (reaction) {
          if (!finished.current || !reactions.some(([value]) => value === key) ||
              stamp - (last.get(player) || 0) < 650) return
          last.set(player, stamp)
          setBursts(current => [...current.slice(-9), { player, key, stamp }])
        } else if (!finished.current) {
          last.set(player, 0)
          setPicks(current => ({ ...current, [player]: key }))
        }
      }).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [gameId, active])
  return { picks, bursts }
}

export function CelebrationControls({ gameId, player, rank, hasSecond, final = false }: {
  gameId: string, player: string, rank: number, hasSecond: boolean, final?: boolean
}) {
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const channel = useRef<ReturnType<typeof supabase.channel> | null>(null)
  useEffect(() => {
    const current = supabase.channel(channelName(gameId), { config: { broadcast: { ack: true } } }).subscribe()
    channel.current = current
    return () => { supabase.removeChannel(current) }
  }, [gameId])
  async function send(key: string) {
    if (!channel.current || busy) return
    setBusy(true)
    const value = !final && selected === key ? '' : key
    const result = await channel.current.send({
      type: 'broadcast', event: 'show', payload: { player, key: value, reaction: final },
    }).catch(() => 'error')
    setError(result !== 'ok')
    if (result === 'ok') setSelected(value)
    if (final) await new Promise(resolve => setTimeout(resolve, 750))
    setBusy(false)
  }
  const options = final ? reactions : optionsFor(rank, hasSecond)
  return <section className="mx-auto w-full max-w-lg sm:max-w-xl rounded-2xl border border-fuchsia-300/30 bg-slate-950/90 p-3 text-white text-center">
    <strong>{final ? 'Réagir sur la TV' : 'Ta célébration · #' + rank}</strong>
    <div className="mt-2 flex gap-2">
      {options.map(([key, label]) => <button key={key} type="button" disabled={busy}
        aria-pressed={!final && selected === key} onClick={() => send(key)}
        className="min-h-14 flex-1 rounded-xl bg-indigo-800 p-2 text-sm font-bold aria-pressed:bg-teal-300 aria-pressed:text-slate-950 disabled:opacity-70">
        {label}
      </button>)}
    </div>
    <p className="text-xs text-teal-200 mt-2" role="status">{error ? 'Envoi impossible, réessaie.'
      : final ? selected ? 'Réaction envoyée !' : 'À toi de mettre l’ambiance !'
      : selected ? 'Choix envoyé · Retouche pour annuler' : 'Sans choix, entrée classique'}</p>
  </section>
}

export function Movement({ rows, first, tied }: { rows: Change[], first: boolean, tied?: boolean }) {
  if (!rows.length) return null
  const { up, down } = swings(rows, tied)
  return <div className={css.moves} data-testid="movement">
    {first || (!up && !down)
      ? <span className={css.rise}>★ {first ? 'En tête' : 'Toujours devant'} · {rows[0].name}</span>
      : <>
        {up && <span className={css.rise}>🚀 Remontada · {up.name} +{up.delta}</span>}
        {down && <span className={css.fall}>🪂 Dégringolade · {down.name} −{-down.delta}</span>}
      </>}
  </div>
}

type Show = ReturnType<typeof useCeremony>

export function Stage({ rows, show }: { rows: Finisher[], show: Show }) {
  const hasSecond = rows.some(r => r.rank === 2)
  const picks = rows.map(r => optionsFor(r.rank, hasSecond).find(([key]) => key === show.picks[r.id])?.[0])
  const winner = rows.findIndex(r => r.rank === 1)
  const second = rows.findIndex(r => r.rank === 2)
  const shower = picks[winner] === 'champagne'
  const umbrella = picks[second] === 'umbrella'
  const reverse = picks[second] === 'splash'
  const audience = rows.slice(3).filter((_, i) => picks[i + 3])
  return <div className={css.stage} data-testid="celebration-stage">
    <div className={css.lights} aria-hidden />
    <div className={css.steps} data-count={rows.length}>
      {[1, 0, 2].map(i => {
        const row = rows[i]
        if (!row) return null
        const key = picks[i]
        return <div className={css.step} key={row.id} data-rank={row.rank} data-figure={key || 'standard'}>
          <div className={css.portrait}>
            {row.image ? <img alt="" src={row.image} /> : <b>{row.name.slice(0, 1).toUpperCase()}</b>}
            <span className={css.medal}>{['👑','🥈','🥉'][row.rank - 1]}</span>
            {key === 'umbrella' && <span className={css.umbrella}>☂️</span>}
            {key === 'disco' && <span className={css.disco}>🪩</span>}
            {key === 'rocket' && <span className={css.rocket}>🚀</span>}
            {key === 'fireworks' && [-1, 1].map(side => <span key={side} className={css.firework}
              style={{ left: side < 0 ? '-85%' : '165%' }}>{Array.from({ length: 16 }, (_, n) =>
              <i key={n} style={{ transform: 'rotate(' + n * 22.5 + 'deg) translateY(-4rem)' }} />)}</span>)}
          </div>
          <strong>{row.name}</strong>
          <div className={css.block}><b>{row.rank === 1 ? '1er' : row.rank + 'e'}</b><span>{row.score} pts</span></div>
        </div>
      })}
      {(shower || reverse) && <svg viewBox="0 0 720 380" preserveAspectRatio="none" aria-hidden className={css.spray}>
        {shower && <>
          <g transform="translate(292 109) rotate(-51)">
            <g className={css.bottle}>
              <path d="M-5 0 H5 V16 Q5 20 12 27 V61 Q12 65 8 65 H-8 Q-12 65 -12 61 V27 Q-5 20 -5 16Z" fill="#087348" stroke="#031e25" strokeWidth="2"/>
              <path d="M-4 4 V18 L-8 29 V58" stroke="#6ee7b7" fill="none" strokeWidth="2.5"/>
              <path d="M-7 0 H7 V5 H5 V15 L0 21 -5 15 V5 H-7Z" fill="#f8ce59"/>
              <path d="M-12 34 Q0 29 12 34 V53 Q0 48 -12 53Z" fill="#fff3cd"/>
              <path d="M0 34 L5 41 0 48 -5 41Z" fill="#d89117"/>
            </g>
          </g>
          <g className={css.cork}><rect x="-5" y="-7" width="10" height="14" rx="3" fill="#ca8441" stroke="#ffdb9a" /></g>
          <Jet path={umbrella ? 'M292 109 Q180 -24 120 74' : 'M292 109 Q155 -28 120 157'} color="#fef3af" />
        </>}
        {reverse && <>
          <g transform="translate(194 162) rotate(-31)">
            <path d="M-54 -9 H-7 V9 H-26 L-36 29 H-48 L-43 9 H-54Z" stroke="#062943" strokeWidth="3" fill="#16beb4"/>
            <rect x="-48" y="-17" width="33" height="13" rx="6" fill="#80f1ff"/>
            <rect x="-10" y="-11" width="10" height="22" rx="3" fill="#ff833d"/>
            <circle cx="-24" cy="2" r="5" fill="#fff182"/>
          </g>
          <Jet path="M194 162 Q288 -22 360 92" color="#67e8f9" delay={shower ? 1.65 : 0} />
        </>}
      </svg>}
    </div>
    {audience.map((r, i) => <span className={css.burst} key={r.id} style={{ left: (10 + i * 7) + '%', animationDelay: (1 + i * 0.25) + 's' }}>
      {picks[rows.indexOf(r)] === 'hearts' ? '💗' : '👏'} {r.name}
    </span>)}
    {show.bursts.map(({ player, key, stamp }) => {
      const row = rows.find(r => r.id === player)
      return row && <span data-testid="reaction" className={css.burst} key={player + stamp}
        style={{ left: (12 + (stamp % 77)) + '%' }}>
        {reactionLabel[key as keyof typeof reactionLabel]} {row.name}
      </span>
    })}
  </div>
}

function Jet({ path, color, delay = 0 }: { path: string, color: string, delay?: number }) {
  return <g fill={color}>
    {Array.from({ length: 65 }, (_, i) => <circle key={i} r={2 + i % 5} opacity={0}>
      <animateMotion path={path} begin={(1.1 + delay + i * 0.026) + 's'} dur="0.64s" />
      <animate attributeName="opacity" values="0;1;1;0" begin={(1.1 + delay + i * 0.026) + 's'} dur="0.65s" />
      <animateTransform attributeName="transform" type="translate" from="0 0"
        to={((i * 13) % 69 - 34) + ' ' + ((i * 17) % 65 - 32)} begin={(1.1 + delay + i * 0.026) + 's'} dur="0.65s" />
    </circle>)}
  </g>
}
