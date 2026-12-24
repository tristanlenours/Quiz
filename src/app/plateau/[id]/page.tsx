'use client'

import { loadPlayerSession } from '@/playerClient'
import Lobby from '@/app/game/[id]/lobby'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { getParticipantIdentity } from '@/avatars'
import { Participant, supabase } from '@/types/types'
import { Input, PLATEAU_SEQUENCE, ranking, Snapshot } from '@/plateau/game'
import { useLink } from '@/plateau/link'
import { useAwake } from '@/plateau/useAwake'
import { useEffect, useRef, useState } from 'react'
import '@/plateau/style.css'

export default function Handset() {
  const { id } = useParams<{ id: string }>()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [player, setPlayer] = useState<Participant | null>(null)
  const [error,setError] = useState('')
  const [ready,setReady] = useState(false)
  const [pending,setPending] = useState<number>()
  const last = useRef(0)
  const received = useRef(0)
  useAwake()
  const { online, send } = useLink(id, message => {
    if (message.type !== 'state' || message.state.serial < last.current) return
    last.current = message.state.serial
    received.current = Date.now()
    setSnapshot(message.state)
  })

  useEffect(()=>{
    async function load() {
      const { data } = await supabase.from('quiz_games').select('phase')
        .eq('current_question_sequence',PLATEAU_SEQUENCE).eq('id',id).eq('is_training',true).maybeSingle()
      if (!data) return setError('Salon introuvable. Vérifie le code sur la TV.')
      const { data: me } = await supabase.from('quiz_participants').select()
        .eq('game_id',id).eq('client_session_id',await loadPlayerSession().catch(()=>'')).maybeSingle()
      if (me) setPlayer(me)
      else if (data.phase !== 'lobby') setError('Les inscriptions sont closes.')
      setReady(true)
    }
    void load()
    const timer = setInterval(()=>{
      if (Date.now() - received.current > 5000) {
        send({ type: 'sync' })
        setSnapshot(undefined)
      }
    },3000)
    return ()=>clearInterval(timer)
  },[id,send])

  useEffect(()=>{
    if (pending === undefined) return
    const reset = setTimeout(()=>setPending(undefined), 1300)
    return ()=>clearTimeout(reset)
  },[pending])

  if (error || !online || !ready || !snapshot) return <main className="db-stage db-phone justify-center">
    <h1>{error || 'Connexion au plateau…'}</h1>
    <p>Garde le salon ouvert sur la TV.</p><Link href="/">Retour au code PIN</Link>
  </main>
  const { view: v, teams, seconds } = snapshot
  if (!player) return v ? <main className="db-stage db-phone">Les inscriptions sont closes.</main> :
    <Lobby gameId={id} team={teams} themeId="pop_culture" onRegisterCompleted={setPlayer}/>

  const me = v?.players.find(p=>p.id===player.id)
  const owner = v?.players.find(p=>p.id===v.owner)
  const answered = v?.answered.includes(player.id)
  const mine = v?.owner===player.id
  const winner = v?.winners.includes(player.id)
  function act(choice: Input['choice']) {
    if (!v || !me || pending===v.turn) return
    setPending(v.turn)
    send({type:'input',input:{id:me.id,turn:v.turn,choice}})
  }
  return <main className="db-stage db-phone">
    <header>
      <strong className="truncate">{getParticipantIdentity(player).displayName}</strong>
      <b>{me?.score || 0} pts</b>
      {v && v.phase!=='podium' && <strong className="db-clock">{seconds} s</strong>}
    </header>
    {!v ? <section>
      <h1>Dernier <em>Buzz</em></h1>
      <p>{teams ? 'Votre équipe est inscrite !' : 'Tu es dans la partie !'}</p>
      <p>Regarde la TV et garde ce téléphone à portée de main.</p>
    </section> : !me ? <section>La partie a déjà commencé.</section> :
    v.paused ? <section>Partie en pause</section> :
    v.phase==='intro' ? <section>
      <small>Manche {v.round+1} / 4</small><h1>{v.title}</h1>
      <p>{v.buzz ? 'Buzze puis choisis en 7 secondes. Une tentative par question.' : 'Chacun répond sur son téléphone.'}</p>
      <b>+{v.points} points</b>
    </section> : v.phase==='podium' ? <section>
      <small>Classement final</small>
      <h1>Place n° {ranking(v.players).find(p=>p.id===player.id)?.rank}</h1>
      <p>{me.score} points</p>
      {ranking(v.players).slice(0,3).map(p=><p key={p.id}>{p.rank} · {p.name} · {p.score}</p>)}
      <Link href="/">Nouvelle partie</Link>
    </section> : v.phase==='reveal' ? <section>
      <small>Bonne réponse</small><h1>{v.solution}</h1>
      <b>{winner ? '+'+v.points+' points !' : '0 point'}</b>
      <p>Classement · {ranking(v.players).find(p=>p.id===me.id)?.rank} / {v.players.length}</p>
    </section> : <>
      <small>Manche {v.round+1} · Question {v.question+1}/{v.count} · {v.points} pts</small>
      <h2>{v.prompt || 'Mémorise la grille sur la TV'}</h2>
      {v.phase==='look' ? <section>Regarde la TV…</section> :
        answered ? <section>{v.buzz ? 'C’est raté ! Les autres peuvent buzzer.' : 'Réponse enregistrée'}</section> :
        owner && !mine ? <section><h1>{owner.name}</h1> a la main. Prépare-toi à rebuzzer !</section> :
        v.buzz && !owner ? <section><button className="db-buzzer" disabled={pending===v.turn} onClick={()=>act('buzz')}>BUZZ !</button></section> :
        <div className="db-choices">{v.choices.map((choice,i)=>
          <button key={i} disabled={pending===v.turn} onClick={()=>act(i)}><span>{'ABCD'[i]}</span>{choice}</button>)}</div>}
    </>}
  </main>
}
