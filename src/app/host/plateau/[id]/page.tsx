'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useQRCode } from 'next-qrcode'
import { useEffect, useRef, useState } from 'react'
import { current, Player, ranking, secondsLeft } from '@/plateau/game'
import { useHost } from '@/plateau/useHost'
import Scene from '@/plateau/Scene'
import { botNames, profiles } from '@/bots'
import '@/plateau/style.css'

function Board({ players, winners = [], lobby=false }: { players: Player[]; winners?: string[]; lobby?: boolean }) {
  return <div className={'db-board '+(players.length>(lobby?4:7)?'db-many':'')}>
    {ranking(players).map(p=><div key={p.id} className={winners.includes(p.id)?'db-win':''}>
      {!lobby && <b>{p.rank}</b>}
      {p.avatar && <img alt="" src={p.avatar}/>}
      <strong className="truncate">{p.name}</strong>
      {!lobby && <b>{p.score}</b>}
    </div>)}
  </div>
}

function Music({ url, paused }: { url:string; paused:boolean }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [retry,setRetry] = useState(false)
  useEffect(()=>{
    const audio = ref.current!
    if (paused) audio.pause()
    else if (!audio.ended) audio.play().catch(()=>setRetry(true))
  },[url,paused])
  return <div>
    <audio ref={ref} src={url} onPlaying={()=>setRetry(false)} onError={()=>setRetry(true)} />
    {retry ? <button className="db-action" onClick={()=>ref.current?.play().catch(()=>setRetry(true))}>Relancer le son</button> :
      <div className="db-wave" aria-label="Extrait musical">
        {Array.from({length:39},(_,i)=><i key={i} style={{animationDelay:-i*0.154+'s',animationPlayState:paused?'paused':'running'}}/>)}
      </div>}
  </div>
}

export default function HostPlateau() {
  const { id } = useParams<{ id: string }>()
  const { Canvas } = useQRCode()
  const { pin, error, players, match:m, program, starting, online, launch, now, next, toggle, bots, toggleBot } = useHost(id)
  const [origin,setOrigin]=useState('')
  useEffect(()=>setOrigin(process.env.NEXT_PUBLIC_APP_URL || window.location.origin),[])
  const sound = useRef<AudioContext | undefined>(undefined)
  const owner=m?.owner
  const phase=m?.phase
  useEffect(()=>{
    const ctx=sound.current
    if (!ctx || (!owner && !['reveal','intro','podium'].includes(phase || ''))) return
    const notes=owner?[740,480]:phase==='podium'?[523,659,784,1046,784,1046]:[440,660,880]
    notes.forEach((hz,i)=>{
      const osc=ctx.createOscillator(), gain=ctx.createGain(), time=ctx.currentTime+i*0.1
      osc.frequency.value=hz
      gain.gain.setValueAtTime(0.08,time)
      gain.gain.exponentialRampToValueAtTime(0.001,time+0.35)
      osc.connect(gain).connect(ctx.destination)
      osc.start(time)
      osc.stop(time+0.36)
    })
  },[owner,phase])

  if (!program || !pin) return <main className="db-stage db-tv">
    <h2>{error || 'Ouverture du plateau…'}</h2><Link href="/host/dashboard#dernier-buzz">Retour au Studio</Link>
  </main>
  const unit = program.teams?'équipe':'joueur'
  if (!m) return <main className="db-stage db-tv">
    <header><Link href="/host/dashboard#dernier-buzz">← Studio</Link><small>4 manches · {program.rounds[0].cards.length*4} questions · Finale ×2</small></header>
    <div className="db-split">
      <section>
        <h1>Dernier <em>Buzz</em></h1>
        <p>Un téléphone par {unit}</p>
        <div className="db-qr">{origin && <Canvas text={origin+'/plateau/'+id} options={{width:350,margin:2}} />}</div>
        <small>Code PIN</small><strong className="db-pin" data-testid="plateau-pin">{pin}</strong>
        <div className="db-bots">
          {profiles.map(p=><button key={p} aria-pressed={bots.includes(p)} disabled={starting || (!bots.includes(p) && players.length>=15)}
            onClick={()=>toggleBot(p)}>{bots.includes(p)?'Retirer':'Ajouter'} {botNames[p]}</button>)}
        </div>
      </section>
      <section>
        <div className="db-lineup">{program.rounds.map((r,i)=><div key={i}><b>0{i+1}</b> {r.title} <small>{r.buzz?'Buzz':'QCM'}</small></div>)}</div>
        <Board players={players} lobby/>
        {error && <p>{error}</p>}
        <button className="db-action" disabled={!players.length || starting || !online}
          onClick={()=>{
            if (window.AudioContext) sound.current ??= new AudioContext()
            void launch()
          }}>{online?'Lancer le plateau ('+players.length+')':'Connexion…'}</button>
      </section>
    </div>
  </main>
  const {round,card,points}=current(m)
  const leader=m.players.find(p=>p.id===m.owner)
  const winners=m.players.filter(p=>m.answers[p.id]===card.correct)
  const seconds=secondsLeft(m,now)
  const paused=m.pausedAt!==null
  const looking=m.phase==='look' && !!card.memory
  const key=m.round+'-'+m.question
  const ended=m.phase==='podium'
  return <main className="db-stage db-tv">
    <header>
      <strong>DERNIER <em>BUZZ</em></strong>
      <small>{ended?'Classement final':(m.round===3?'Finale ×2':'Manche '+(m.round+1)+' / 4')+' · '+round.title}</small>
      {!ended && <strong className="db-clock">{seconds} s</strong>}
    </header>
    {ended ? <section>
      <small>Podium · {m.players.length} {unit}{m.players.length>1?'s':''}</small>
      <h1>Bravo <em>{ranking(m.players).filter(p=>p.rank===1).length>1?'aux premiers':ranking(m.players)[0].name} !</em></h1>
      <Board players={m.players} winners={ranking(m.players).filter(p=>p.rank===1).map(p=>p.id)}/>
      <Link className="db-action" href="/host/dashboard#dernier-buzz">Retour au Studio</Link>
    </section> : m.phase==='intro' ? <section>
      <small>À gagner · {points} points par question</small>
      <h1>{round.buzz?'Premier au buzzer':'Tous ensemble'}</h1>
      <p>{round.buzz?'Buzzez, puis répondez en 7 secondes. Une erreur et la main passe !':'Chacun choisit sa réponse sur son téléphone.'}</p>
      {card.memory && <p>Mémorisez la grille en 10 secondes. La question arrive ensuite.</p>}
      <p>Une tentative par question · Tout le monde joue les quatre manches</p>
    </section> : m.phase==='reveal' ? <div className="db-split">
      <section>
        <small>Bonne réponse</small>
        <h1>{card.choices[card.correct]}</h1>
        {card.credit && <p>{card.credit}</p>}
        {card.memory && <Grid items={card.memory}/>}
        <b>{winners.length ? '+'+points+' pts · '+winners.length+' bonne'+(winners.length>1?'s réponses':' réponse') : 'Personne n’a trouvé !'}</b>
      </section>
      <section><small>Classement général</small><Board players={m.players} winners={winners.map(p=>p.id)}/></section>
    </div> : <section key={key}>
      <small>{m.question+1} / {round.cards.length} &nbsp; · &nbsp; {points} points</small>
      <h2>{looking?'Mémorisez ces 9 éléments':card.prompt}</h2>
      {looking && <Grid items={card.memory!}/>}
      {card.scene && <Scene scene={card.scene}/>}
      {card.audio && <Music url={card.audio} paused={paused}/>}
      {m.phase==='play' && (round.buzz ?
        <h2><em>{leader ? leader.name+' a la main !' : Object.keys(m.answers).length?'Rebond ! Buzzez !':'À vos buzzers !'}</em></h2> :
        <div className="db-choices">{card.choices.map((choice,i)=><div key={i}><span>{'ABCD'[i]}</span>{choice}</div>)}</div>)}
    </section>}
    {!ended && <footer>
      <strong>{paused?'En pause':m.phase==='play'?Object.keys(m.answers).length+' / '+m.players.length+' réponses':m.phase==='intro'?'Début dans '+seconds+' s':m.phase==='look'?'Préparez-vous…':'Suite dans '+seconds+' s'}</strong>
      {online ? <div className="flex gap-3">
        <button onClick={toggle}>{paused?'Reprendre':'Pause'}</button>
        <button disabled={paused} onClick={next}>{m.phase==='intro'?'Commencer':m.phase==='play'?'Révéler':m.phase==='look'?'Ouvrir les réponses':'Continuer'} →</button>
      </div> : <strong>Reconnexion…</strong>}
    </footer>}
    {error && <p>{error}</p>}
  </main>
}

function Grid({items}:{items:string[]}) {
  return <div className="db-memory">{items.map(icon=><div key={icon}>{icon}</div>)}</div>
}
