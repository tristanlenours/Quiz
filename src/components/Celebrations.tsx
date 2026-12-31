import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { supabase } from '@/types/types'
import {
  Change,
  Finisher,
  optionsFor,
  photoFinishGap,
  reactions,
  signLabelFor,
  signs,
  signsFor,
  swings,
} from '@/celebrations'
import { getPodiumPalette } from '@/themes'
import {
  playFigureSfx,
  playPodiumFanfare,
  playReactionSfx,
  playSignSfx,
  unlockPodiumAudio,
} from '@/podiumSfx'
import css from './Celebrations.module.css'

type Event = { player: string, key: string, stamp: number }
type SignEvent = { key: string, stamp: number }

const channelName = (id: string) => 'ceremony-' + id
const reactionLabel: Record<string, string> = {
  clap: '👏',
  hearts: '💗',
  laugh: '😂',
  horn: '🎺',
  pie: '🧁',
}
const allSignKeys = new Set<string>(signs.flatMap(group => group.map(([key]) => key)))

export function useCeremony(gameId: string, active: boolean, final: boolean) {
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [bursts, setBursts] = useState<Event[]>([])
  const [activeSigns, setActiveSigns] = useState<Record<string, SignEvent>>({})
  const finished = useRef(final)
  useEffect(() => { finished.current = final }, [final])
  useEffect(() => {
    setPicks({})
    setBursts([])
    setActiveSigns({})
    if (!active) return
    const lastReaction = new Map<string, number>()
    const lastSign = new Map<string, number>()
    const channel = supabase.channel(channelName(gameId))
      .on('broadcast', { event: 'show' }, ({ payload }) => {
        const { player, key, reaction, sign } = payload ?? {}
        if (typeof player !== 'string' || !/^[\w-]{12,48}$/.test(player) ||
            typeof key !== 'string' || key.length > 16 || lastReaction.size > 64) return
        const stamp = Date.now()
        if (sign) {
          if (!finished.current || (key !== '' && !allSignKeys.has(key)) ||
              stamp - (lastSign.get(player) || 0) < 350) return
          lastSign.set(player, stamp)
          setActiveSigns(current => {
            if (!key) {
              const next = { ...current }
              delete next[player]
              return next
            }
            return { ...current, [player]: { key, stamp } }
          })
        } else if (reaction) {
          if (!finished.current || !reactions.some(([value]) => value === key) ||
              stamp - (lastReaction.get(player) || 0) < 650) return
          lastReaction.set(player, stamp)
          setBursts(current => [...current.slice(-9), { player, key, stamp }])
        } else if (!finished.current) {
          lastReaction.set(player, 0)
          setPicks(current => ({ ...current, [player]: key }))
        }
      }).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [gameId, active])
  return { picks, bursts, signs: activeSigns }
}

export function CelebrationControls({ gameId, player, rank, hasSecond, final = false }: {
  gameId: string, player: string, rank: number, hasSecond: boolean, final?: boolean
}) {
  const [selected, setSelected] = useState('')
  const [activeSign, setActiveSign] = useState('')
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

  async function sendSign(key: string) {
    if (!channel.current || busy) return
    setBusy(true)
    const value = activeSign === key ? '' : key
    const result = await channel.current.send({
      type: 'broadcast', event: 'show', payload: { player, key: value, sign: true },
    }).catch(() => 'error')
    setError(result !== 'ok')
    if (result === 'ok') setActiveSign(value)
    await new Promise(resolve => setTimeout(resolve, 350))
    setBusy(false)
  }

  const options = final ? reactions : optionsFor(rank, hasSecond)
  const rankSigns = signsFor(rank)

  return <section className="mx-auto w-full max-w-lg sm:max-w-xl rounded-2xl border border-fuchsia-300/30 bg-slate-950/90 p-3 text-white text-center space-y-3">
    <div>
      <strong>{final ? 'Réagir sur la TV' : 'Ta célébration · #' + rank}</strong>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(([key, label]) => <button key={key} type="button" disabled={busy}
          aria-pressed={!final && selected === key} onClick={() => send(key)}
          className="min-h-12 flex-1 min-w-[6.4rem] rounded-xl bg-indigo-800 px-2.5 py-2 text-sm font-bold aria-pressed:bg-teal-300 aria-pressed:text-slate-950 disabled:opacity-70">
          {label}
        </button>)}
      </div>
    </div>

    {final && (
      <div className="border-t border-white/10 pt-2.5">
        <strong className="text-xs uppercase tracking-wider text-amber-200">
          Brandir une pancarte · #{rank}
        </strong>
        <div className="mt-2 flex flex-wrap gap-2">
          {rankSigns.map(([key, label]) => <button key={key} type="button" disabled={busy}
            aria-pressed={activeSign === key} onClick={() => sendSign(key)}
            className="min-h-11 flex-1 min-w-[8rem] rounded-xl bg-amber-50/10 border border-amber-200/30 px-2.5 py-2 text-xs sm:text-sm font-bold text-amber-100 aria-pressed:bg-amber-300 aria-pressed:text-slate-950 aria-pressed:border-amber-200 disabled:opacity-70">
            {label}
          </button>)}
        </div>
      </div>
    )}

    <p className="text-xs text-teal-200" role="status">{error ? 'Envoi impossible, réessaie.'
      : final
        ? activeSign
          ? 'Pancarte affichée · Retouche pour la baisser'
          : selected
            ? 'Réaction envoyée !'
            : 'Réagis ou brandis une pancarte sur la TV !'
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

export function Stage({ rows, show, themeId }: { rows: Finisher[], show: Show, themeId?: string | null }) {
  const [sfxOn, setSfxOn] = useState(true)
  const sfxRef = useRef(true)
  useEffect(() => { sfxRef.current = sfxOn }, [sfxOn])

  const introPlayedRef = useRef(false)
  const lastBurstRef = useRef(0)
  const lastSignRef = useRef(0)

  const hasSecond = rows.some(r => r.rank === 2)
  const picks = rows.map(r => optionsFor(r.rank, hasSecond).find(([key]) => key === show.picks[r.id])?.[0])
  const winner = rows.findIndex(r => r.rank === 1)
  const second = rows.findIndex(r => r.rank === 2)
  const third = rows.findIndex(r => r.rank === 3)
  const shower = picks[winner] === 'champagne'
  const shades = picks[winner] === 'shades'
  const umbrella = picks[second] === 'umbrella'
  const reverse = picks[second] === 'splash'
  const heist = picks[second] === 'heist' && winner >= 0
  const audience = rows.slice(3).filter((_, i) => picks[i + 3])
  const audiencePie = audience.some(r => picks[rows.indexOf(r)] === 'pie')
  const photoFinish = photoFinishGap(rows)
  const palette = getPodiumPalette(themeId)

  const crownWobble = heist && !shades
  const crowdSigns = rows.slice(3)
    .map(r => {
      const entry = show.signs?.[r.id]
      const label = entry ? signLabelFor(r.rank, entry.key) : null
      return label ? { id: r.id, name: r.name, label, stamp: entry.stamp } : null
    })
    .filter((item): item is { id: string, name: string, label: string, stamp: number } => item !== null)
    .sort((a, b) => b.stamp - a.stamp)
    .slice(0, 4)

  const pieBursts = show.bursts.filter(b => b.key === 'pie')

  // Bruitages Web Audio synchronisés à l'entrée du podium (TV uniquement)
  useEffect(() => {
    if (!rows.length || introPlayedRef.current) return
    introPlayedRef.current = true
    playPodiumFanfare(sfxRef.current)
    const winnerPick = winner >= 0 ? picks[winner] : undefined
    const secondPick = second >= 0 ? picks[second] : undefined
    const thirdPick = third >= 0 ? picks[third] : undefined
    if (winnerPick) playFigureSfx(winnerPick, sfxRef.current)
    if (secondPick) playFigureSfx(secondPick, sfxRef.current, secondPick === 'splash' && shower ? 1.65 : 0)
    if (thirdPick) playFigureSfx(thirdPick, sfxRef.current)
    if (audiencePie) playFigureSfx('pie', sfxRef.current, 0.25)
  }, [rows.length, winner, second, third, shower, audiencePie, picks])

  // Bruitages sur réactions live
  useEffect(() => {
    const latest = show.bursts[show.bursts.length - 1]
    if (!latest || latest.stamp <= lastBurstRef.current) return
    lastBurstRef.current = latest.stamp
    playReactionSfx(latest.key, sfxRef.current)
  }, [show.bursts])

  // Bruitage pop sur nouvelle pancarte
  useEffect(() => {
    const stamps = Object.values(show.signs ?? {}).map(s => s.stamp)
    const latest = stamps.length ? Math.max(...stamps) : 0
    if (latest > lastSignRef.current) {
      lastSignRef.current = latest
      playSignSfx(sfxRef.current)
    }
  }, [show.signs])

  const stageStyle = {
    '--stage-glow': palette.glow,
    '--stage-mid': palette.mid,
    '--stage-deep': palette.deep,
    '--stage-beam': palette.beam,
    '--stage-accent': palette.accent,
  } as CSSProperties

  return <div className={css.stage} style={stageStyle} data-theme={themeId || 'default'} data-testid="celebration-stage">
    <div className={css.lights} aria-hidden />
    <div className={css.stageBar}>
      {photoFinish && (
        <span className={css.photoFinish} data-testid="photo-finish">
          {photoFinish.kind === 'tie'
            ? '🤝 Égalité parfaite !'
            : `⚡ Photo-finish ! (+${photoFinish.gap} pts)`}
        </span>
      )}
      <button
        type="button"
        className={css.sfxBtn}
        aria-pressed={sfxOn}
        onClick={() => {
          unlockPodiumAudio()
          setSfxOn(current => !current)
        }}
      >
        {sfxOn ? '🔊 Effets' : '🔇 Effets'}
      </button>
    </div>

    <div className={css.steps} data-count={rows.length}>
      {[1, 0, 2].map(i => {
        const row = rows[i]
        if (!row) return null
        const key = picks[i]
        const signEntry = show.signs?.[row.id]
        const signText = signEntry ? signLabelFor(row.rank, signEntry.key) : null
        return <div className={css.step} key={row.id} data-rank={row.rank} data-figure={key || 'standard'}>
          <div className={css.portrait}>
            {signText && <div className={css.placard} data-testid="podium-sign">{signText}</div>}
            {row.image ? <img alt="" src={row.image} /> : <b>{row.name.slice(0, 1).toUpperCase()}</b>}
            <span className={css.medal + (row.rank === 1 && crownWobble ? ' ' + css.crownWobble : '')}>
              {['👑', '🥈', '🥉'][row.rank - 1]}
            </span>
            {row.rank === 2 && photoFinish?.kind === 'close' && <span className={css.sweat} aria-hidden>💦</span>}
            {key === 'shades' && <DealWithItShades />}
            {key === 'umbrella' && <span className={css.umbrella}>☂️</span>}
            {key === 'disco' && <span className={css.disco}>🪩</span>}
            {key === 'rocket' && <span className={css.rocket}>🚀</span>}
            {key === 'fireworks' && [-1, 1].map(side => <span key={side} className={css.firework}
              style={{ left: side < 0 ? '-85%' : '165%' }}>{Array.from({ length: 16 }, (_, n) =>
              <i key={n} style={{ transform: 'rotate(' + n * 22.5 + 'deg) translateY(-4rem)' }} />)}</span>)}
          </div>
          <strong>{row.name}</strong>
          <div className={css.block}>
            {key === 'ladder' && <StepLadder />}
            <b>{row.rank === 1 ? '1er' : row.rank + 'e'}</b>
            <span>{row.score} pts</span>
          </div>
        </div>
      })}

      {(shower || reverse || heist) && <svg viewBox="0 0 720 380" preserveAspectRatio="none" aria-hidden className={css.spray}>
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
        {heist && <>
          <path d="M172 172 Q250 112 340 62" fill="none" stroke="#e2e8f0" strokeWidth="5" strokeLinecap="round" strokeDasharray="8 6" className={css.heistArm} />
          <g className={css.heistClaw}>
            <path d="M-12 6 C-12 -10 12 -10 12 6 M-6 4 L-12 14 M6 4 L12 14" fill="none" stroke="#fde047" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="0" cy="-2" r="5" fill="#f59e0b" />
          </g>
        </>}
      </svg>}
    </div>

    {crowdSigns.length > 0 && (
      <div className={css.crowdPlacards}>
        {crowdSigns.map(item => (
          <div key={item.id + '-' + item.stamp} className={css.crowdPlacard} data-testid="podium-sign">
            « {item.label} » <em>{item.name}</em>
          </div>
        ))}
      </div>
    )}

    {audiencePie && <CreamSplat left="50%" top="44%" delay="1.05s" />}
    {pieBursts.map(b => (
      <CreamSplat
        key={'splat-' + b.player + b.stamp}
        left={(26 + (b.stamp % 48)) + '%'}
        top={(28 + ((b.stamp >> 3) % 30)) + '%'}
      />
    ))}

    {audience.map((r, i) => {
      const fig = picks[rows.indexOf(r)]
      const icon = fig === 'hearts' ? '💗' : fig === 'pie' ? '🧁' : '👏'
      return <span className={css.burst} key={r.id} style={{ left: (10 + i * 7) + '%', animationDelay: (1 + i * 0.25) + 's' }}>
        {icon} {r.name}
      </span>
    })}
    {show.bursts.map(({ player, key, stamp }) => {
      const row = rows.find(r => r.id === player)
      return row && <span data-testid="reaction" className={css.burst} key={player + stamp}
        style={{ left: (12 + (stamp % 77)) + '%' }}>
        {reactionLabel[key] ?? '👏'} {row.name}
      </span>
    })}
  </div>
}

function DealWithItShades() {
  return (
    <svg viewBox="0 0 120 34" aria-hidden className={css.shades} data-testid="deal-with-it-shades">
      <rect x="0" y="6" width="120" height="7" fill="#09090b" />
      <rect x="8" y="13" width="44" height="17" fill="#09090b" />
      <rect x="68" y="13" width="44" height="17" fill="#09090b" />
      <rect x="14" y="28" width="32" height="5" fill="#09090b" />
      <rect x="74" y="28" width="32" height="5" fill="#09090b" />
      <rect x="14" y="11" width="7" height="5" fill="#ffffff" />
      <rect x="21" y="16" width="7" height="5" fill="#ffffff" />
      <rect x="28" y="21" width="7" height="5" fill="#ffffff" />
      <rect x="74" y="11" width="7" height="5" fill="#ffffff" />
      <rect x="81" y="16" width="7" height="5" fill="#ffffff" />
      <rect x="88" y="21" width="7" height="5" fill="#ffffff" />
    </svg>
  )
}

function StepLadder() {
  return (
    <svg viewBox="0 0 64 84" aria-hidden className={css.ladder}>
      <path d="M12 82 L22 4 M52 82 L42 4" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
      <path d="M16 68 H48 M18 52 H46 M20 36 H44 M22 20 H42" stroke="#fde68a" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}

function CreamSplat({ left, top, delay }: { left: string, top: string, delay?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className={css.splat}
      style={{ left, top, animationDelay: delay }}
    >
      <path
        d="M50 12 C58 10 61 24 70 22 C80 20 86 30 78 39 C88 46 86 60 74 62 C78 74 66 84 56 76 C50 88 34 86 34 74 C22 78 12 66 20 56 C10 48 16 32 28 34 C26 22 38 14 50 12 Z"
        fill="#fffbeb"
        stroke="#fde68a"
        strokeWidth="3"
      />
      <circle cx="14" cy="22" r="5" fill="#fffbeb" />
      <circle cx="88" cy="74" r="4.5" fill="#fffbeb" />
      <circle cx="84" cy="18" r="3.5" fill="#fef3c7" />
      <circle cx="50" cy="48" r="8" fill="#fb7185" />
    </svg>
  )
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
