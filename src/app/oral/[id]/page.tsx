'use client'

import Link from 'next/link'
import { useQRCode } from 'next-qrcode'
import { useParams, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { OralView } from '@/blind/oral'
import { CelebrationControls, Movement, Stage, useCeremony } from '@/components/Celebrations'
import { BotButtons } from '@/components/BotButtons'
import { profiles, Profile } from '@/bots'
import { cleanPlayerName, readSavedPlayerName, savePlayerName, PLAYER_NAME_MAX_LENGTH } from '@/playerName'
import { supabase } from '@/types/types'

const primary = 'rounded-2xl px-5 py-4 font-black text-lg bg-teal-300 text-slate-950 hover:bg-teal-200 disabled:opacity-40'
const secondary = 'rounded-2xl px-5 py-4 font-bold text-lg bg-white/10 hover:bg-white/20 disabled:opacity-40'

export default function OralPage() {
  const { id } = useParams<{ id: string }>()
  const tv = useSearchParams().get('tv') === '1'
  const [view, setView] = useState<OralView>()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [connected, setConnected] = useState(true)
  const { Canvas } = useQRCode()
  const reading = useRef(false)
  const show = useCeremony(id, tv && !!view && view.index + 1 === view.count, view?.phase === 'result')

  const send = useCallback(async (action: string, revision?: number, nickname?: string) => {
    const read = action === 'read'
    if (read && reading.current) return
    if (read) reading.current = true
    else {
      setBusy(true)
      setError('')
    }
    try {
      const r = await fetch('/api/blind-test/oral', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, tv, action, revision, name: nickname }),
      })
      const data = await r.json()
      setConnected(true)
      if (!r.ok) {
        setError(data.error)
        return
      }
      if (nickname) savePlayerName(nickname)
      setView(previous => previous && previous.revision > data.revision ? previous : data)
    } catch {
      setConnected(false)
    } finally {
      if (read) reading.current = false
      else setBusy(false)
    }
  }, [id, tv])

  // Bots de répétition, pilotés par la TV du Studio (D145)
  const sendBot = useCallback(async (bot: Profile, action: string, revision?: number) => {
    try {
      const r = await fetch('/api/blind-test/oral', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, tv, action, revision, bot }),
      })
      if (!r.ok) return
      const data = await r.json()
      setView(previous => previous && previous.revision > data.revision ? previous : data)
    } catch { /* Nouvel essai au prochain passage */ }
  }, [id, tv])
  const bots = profiles.filter(p => view?.players.some(x => x.id === 'bot:' + p))
  const listening = tv && view?.phase === 'open' ? bots.filter(p => !view.missed.includes('bot:' + p)).join() : ''
  const rebound = Boolean(view?.missed.length)
  const turn = view?.revision
  useEffect(() => {
    if (!listening) return
    let busy = false
    const due = (listening.split(',') as Profile[]).map(bot => {
      const [min, max] = bot === 'competitive' ? [4000, 10000] : [8000, 18000]
      return { bot, at: Date.now() + (min + Math.random() * (max - min)) * (rebound ? 0.4 : 1) }
    })
    const timer = setInterval(async () => {
      const ready = due.find(d => Date.now() >= d.at)
      if (busy || !ready) return
      busy = true
      ready.at = Date.now() + 1500
      await sendBot(ready.bot, 'buzz', turn)
      busy = false
    }, 250)
    return () => clearInterval(timer)
  }, [listening, rebound, turn, sendBot])

  useEffect(() => {
    setName(readSavedPlayerName())
    const refresh = () => { void send('read') }
    refresh()
    const channel = supabase.channel('oral-' + id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'quiz_games', filter: 'id=eq.' + id }, refresh)
      .subscribe()
    const interval = setInterval(refresh, 2000)
    return () => { clearInterval(interval); supabase.removeChannel(channel) }
  }, [id, send])

  if (!view) return <main className="min-h-[100dvh] bg-slate-950 text-white grid place-items-center">
    {error || (connected ? 'Ouverture du salon…' : 'Reconnexion…')}
  </main>

  const { phase, players, referee, me, hand, index, count, missed, answer } = view
  const judge = !tv && referee?.id === me
  const playing = !tv && players.some(p => p.id === me)
  const speaker = players.find(p => p.id === hand)
  const open = phase === 'open'
  const held = phase === 'held'
  const reveal = phase === 'reveal'
  const lobby = phase === 'lobby'
  const final = phase === 'result'
  const next = index + 1 < count
  const act = async (action: string) => {
    await send(action, view.revision, ['join', 'referee'].includes(action) ? cleanPlayerName(name) : undefined)
    await send('read')
  }
  const ranking = players.slice().sort((a, b) => b.score - a.score)
  const finishers = ranking.map(p => ({ ...p, rank: ranking.findIndex(r => r.score === p.score) + 1 }))
  const rank = finishers.find(p => p.id === me)?.rank
  const registered = tv || judge || playing
  const prompt = view.target === 'artist' ? 'Qui interprète ce morceau ?' : 'Quel est le titre de ce morceau ?'

  const board = (
    <section className="rounded-3xl bg-slate-950/60 p-4 border border-white/10">
      <h2 className="text-sm uppercase font-bold tracking-widest text-teal-200 mb-3">
        {final ? 'Podium' : 'Joueurs'} · {players.length}
      </h2>
      <ol className={tv && ranking.length > 7 ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
        {ranking.map(p => <li key={p.id} className={
          'flex items-center justify-between gap-2 rounded-xl px-3 py-2 font-bold ' +
          (hand === p.id && !final ? 'bg-amber-300 text-slate-950' : 'bg-white/5') +
          (tv ? ' text-2xl' : ' text-base')
        }>
          <span className="truncate">{!lobby && '#' + (ranking.findIndex(x => x.score === p.score) + 1) + ' '}
            {p.name}{p.id === me && ' (toi)'}</span>
          {missed.includes(p.id) && !final && <span className="text-xs">Essai joué</span>}
          {!lobby && <span className="tabular-nums whitespace-nowrap">{p.score} pts</span>}
        </li>)}
      </ol>
      {!players.length && <p className="text-slate-300">En attente du premier joueur…</p>}
    </section>
  )

  return (
    <main className="min-h-[100dvh] bg-gradient-to-br from-teal-950 via-slate-950 to-indigo-950 text-white p-4 sm:p-8"
      style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}>
      <div className={tv ? 'mx-auto max-w-6xl space-y-6' : 'mx-auto max-w-md space-y-4'}>
        <header className="flex items-center justify-between gap-3 text-teal-200 text-sm font-black tracking-widest uppercase">
          <span>Blind test · {judge ? 'Arbitre' : playing ? 'Joueur' : 'À voix haute'}</span>
          <span>{lobby ? 'Salon' : final ? 'Final' : (index + 1) + ' / ' + count}</span>
        </header>
        {(!connected || error) && <p role="alert" className="text-amber-200">{connected ? error : 'Reconnexion…'}</p>}
        {tv && lobby && <section className="flex items-center justify-between gap-8 rounded-3xl bg-white/5 border border-white/10 p-6">
          <div className="space-y-3">
            <h1 className="text-5xl font-black">À vous de buzzer !</h1>
            <p className="text-2xl">Scannez et choisissez votre rôle sur le téléphone.</p>
            <p className="font-mono font-black text-6xl text-teal-200 tracking-widest">{view.pin}</p>
            <p className="text-2xl font-bold">{referee ? 'Arbitre · ' + referee.name : 'Un arbitre doit rejoindre la partie'}</p>
            <p className="text-xl">{prompt}</p>
            <p className="text-lg text-slate-300">{count} extraits · 1 000 pts par victoire · L’arbitre lance la partie</p>
          </div>
          <div className="bg-white rounded-2xl p-2 shrink-0">
            <Canvas text={window.location.origin + '/oral/' + id} options={{ width: 250, margin: 2 }} />
          </div>
        </section>}

        {tv && lobby && <section className="flex flex-wrap items-center gap-2">
          <BotButtons active={bots} full={players.length >= 15}
            onToggle={bot => sendBot(bot, bots.includes(bot) ? 'leave' : 'join')} />
          <span className="text-sm text-slate-300">Ils buzzent et écrivent leur réponse. Un arbitre humain juge.</span>
        </section>}

        {!registered && (lobby ? <section className="space-y-4 mt-8">
          <h1 className="text-3xl font-black">Choisis ton rôle</h1>
          <label className="block font-bold">Prénom ou pseudo
            <input maxLength={PLAYER_NAME_MAX_LENGTH} value={name} onChange={e => setName(e.target.value)}
              className="w-full mt-2 rounded-xl p-4 bg-slate-900 border border-white/30 text-xl" />
          </label>
          <button disabled={busy || !cleanPlayerName(name)} onClick={() => act('join')} className={primary + ' w-full'}>Joueur · Je buzze</button>
          <button disabled={busy || !cleanPlayerName(name) || !!referee} onClick={() => act('referee')} className={secondary + ' w-full'}>
            {referee ? 'Arbitre · ' + referee.name : 'Arbitre · Je valide les réponses'}
          </button>
          <p className="text-sm text-slate-300">L’arbitre voit le corrigé et ne participe pas au classement.</p>
        </section> : <p>Les inscriptions sont closes.</p>)}

        {registered && lobby && !tv && <section className="grid gap-3">
          <h1 className="text-2xl font-black">{judge ? 'Tu es l’arbitre' : 'Prépare-toi à buzzer !'}</h1>
          {judge ? <button className={primary} disabled={busy || !players.length} onClick={() => act('start')}>
            Démarrer la partie ({players.length})
          </button> : <p>{referee ? referee.name + ' lancera la partie.' : 'En attente d’un arbitre…'}</p>}
        </section>}

        {registered && !lobby && !final && <section className="text-center space-y-4">
          {!reveal && <p className={tv ? 'text-3xl font-bold' : 'text-lg font-bold'}>{prompt}</p>}
          {tv && <Track key={index} src={view.audio!} playing={open} reveal={reveal} />}
          {answer && <div className="bg-white/10 rounded-3xl p-4 border border-white/20 flex items-center justify-center gap-6">
            {tv && view.cover && <img className="rounded-xl w-36 h-36" src={view.cover} alt="Pochette" />}
            <div>
              <p className="text-xs font-bold uppercase text-teal-200 tracking-widest">{reveal ? 'Réponse' : 'Corrigé privé'}</p>
              <h2 className={tv ? 'text-5xl font-black' : 'text-2xl font-black'}>
                {view.target === 'artist' ? answer.artist : answer.title}
              </h2>
              <p className={tv ? 'text-3xl' : 'text-lg'}>{view.target === 'artist' ? answer.title : answer.artist}</p>
            </div>
          </div>}
          <h1 aria-live="polite" className={'text-amber-200 font-black ' + (tv ? 'text-6xl py-5' : 'text-2xl')}>
            {held ? hand === me ? 'À toi de répondre !' : speaker?.name + ' a la main'
              : reveal ? speaker ? speaker.name + ' · +1 000 pts' : 'Aucun point'
              : missed.includes(me) ? 'Essai déjà joué' : 'Buzzer ouvert'}
          </h1>
          {held && view.said && <p data-testid="bot-said" className={tv ? 'text-4xl font-bold' : 'text-xl font-bold'}>« {view.said} »</p>}
          {playing && !reveal && <button
            disabled={busy || !open || missed.includes(me)} onClick={() => act('buzz')}
            className="mx-auto block rounded-full w-[min(74vw,48dvh)] aspect-square bg-rose-500 border-8 border-rose-300 shadow-xl text-3xl font-black active:scale-95 disabled:opacity-40">
            Répondre
          </button>}
          {judge && <div className="grid gap-3">
            {held && <>
              <button className={primary} disabled={busy} onClick={() => act('accept')}>Valider · +1 000 pts</button>
              <button className={secondary} disabled={busy} onClick={() => act('refuse')}>Refuser · Rendre la main</button>
            </>}
            {open && <button disabled={busy} className={secondary} onClick={() => act('skip')}>Passer sans point</button>}
            {reveal && <button disabled={busy} className={primary} onClick={() => act('next')}>{next ? 'Extrait suivant' : 'Voir le podium'}</button>}
          </div>}
        </section>}
        {final && <h1 className="text-center text-4xl font-black text-amber-200">
          🏆 {ranking.filter(p => p.score === ranking[0].score).map(p => p.name).join(' & ')}
        </h1>}
        {tv && reveal && <Movement tied first={index === 0} rows={ranking.map(p => ({
          ...p, earned: hand === p.id ? 1000 : 0,
        }))} />}
        {tv && reveal && !next && <p className="text-center text-teal-200">Choisissez votre célébration sur vos téléphones !</p>}
        {tv && final && <Stage themeId="blind_mix" rows={finishers} show={show} />}
        {playing && rank && !next && (reveal || final) && <CelebrationControls key={phase} gameId={id}
          player={me} rank={rank} hasSecond={finishers.some(p => p.rank === 2)} final={final} />}
        {(tv || judge || reveal || lobby || final) && board}
        {final && tv && <Link className={primary + ' inline-block'} href="/host/dashboard#blind-test">Nouveau tirage</Link>}
      </div>
    </main>
  )
}

function Track({ src, playing, reveal }: { src: string, playing: boolean, reveal: boolean }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [silent, setSilent] = useState(true)
  useEffect(() => {
    const el = audio.current
    if (!el) return
    if (playing) el.play().catch(() => setSilent(true))
    else el.pause()
  }, [playing, src])
  return <>
    <audio ref={audio} src={src} onPlaying={() => setSilent(false)} onPause={() => setSilent(true)} onEnded={() => setSilent(true)} />
    {playing && (silent
      ? <button className={primary} onClick={() => audio.current?.play().catch(() => setSilent(true))}>▶ Lire l’extrait</button>
      : <p className="text-xl font-bold text-teal-200">♫ Écoute en cours</p>)}
    {!playing && !reveal && <p className="text-xl text-slate-200">Musique en pause</p>}
  </>
}
