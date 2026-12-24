import { studioDb } from '@/studioDb'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getParticipantIdentity } from '@/avatars'
import { supabase } from '@/types/types'
import { advance, Match, pause, play, Player, Program, publicView, secondsLeft, start, storageKey, tick, PLATEAU_SEQUENCE } from './game'
import { useLink, type Message } from './link'
import { botPlayer, createBots } from './bots'
import { profiles, type Profile } from '@/bots'

async function readRoster(id: string): Promise<Player[] | null> {
  const { data } = await supabase.from('quiz_participants').select().eq('game_id',id).order('created_at')
  return data && data.map(p=>{
    const identity = getParticipantIdentity(p)
    return {id:p.id,name:identity.displayName,avatar:identity.avatar?.imageUrl,score:0}
  })
}

export function useHost(id: string) {
  const [program,setProgram] = useState<Program>()
  const [pin,setPin] = useState('')
  const [error,setError] = useState('')
  const [humans,setHumans] = useState<Player[]>([])
  const [bots,setBots] = useState<Profile[]>([])
  const [nextBotMove] = useState(()=>createBots())
  const players = [...humans, ...bots.map(botPlayer)]
  const [match,setMatch] = useState<Match>()
  const [starting,setStarting] = useState(false)
  const [now,setNow] = useState(0)
  const live = useRef<Match | undefined>(undefined)
  const lastSent = useRef(0)

  const { online, send } = useLink(id, receive)
  const publish = useCallback((m?: Match)=>{
    if (!program || !pin) return
    const time = Date.now()
    lastSent.current = Math.max(time, lastSent.current+1)
    send({type:'state', state:{
      serial:lastSent.current, teams:program.teams, view:m ? publicView(m) : null,
      seconds:m ? secondsLeft(m,time) : 0,
    }})
  },[program,pin,send])

  const commit = useCallback((next: Match)=>{
    if (live.current===next) return
    live.current = next
    setMatch(next)
    sessionStorage.setItem(storageKey(id),JSON.stringify({program:next.program,match:next}))
    publish(next)
    if (next.phase==='podium') void studioDb().from('quiz_games').update({phase:'result'})
      .eq('id',id).eq('current_question_sequence',PLATEAU_SEQUENCE).then(({error})=>{
        if (error) setError('Podium local · synchronisation de fin impossible.')
      })
  },[id,publish])

  function receive(message: Message) {
    if (message.type==='sync') publish(live.current)
    if (live.current && message.type==='input' && message.input)
      commit(play(live.current,message.input,Date.now()))
  }

  useEffect(()=>{
    const saved = sessionStorage.getItem(storageKey(id))
    if (!saved) return setError('Rouvrez l’onglet où vous avez composé cette soirée.')
    const { program, match, bots } = JSON.parse(saved) as { program: Program; match?: Match; bots?: Profile[] }
    setProgram(program)
    setBots(bots ?? [])
    live.current = match
    setMatch(match)
    setNow(Date.now())
    void supabase.from('quiz_games').select('pin_code').eq('id',id).eq('is_training',true)
      .eq('current_question_sequence',PLATEAU_SEQUENCE).maybeSingle().then(({data})=>{
        if (data) setPin(data.pin_code)
        else setError('Salon introuvable. Vérifiez la connexion ou créez une autre partie.')
      })
  },[id])

  const inLobby = !match
  useEffect(()=>{
    if (!inLobby || !pin) return
    let disposed = false
    const refresh = async ()=>{
      const roster = await readRoster(id)
      if (roster && !disposed) setHumans(roster)
    }
    void refresh()
    const roster = supabase.channel('plateau-lobby:'+id)
      .on('postgres_changes',{event:'*',schema:'public',table:'quiz_participants',filter:'game_id=eq.'+id},refresh)
      .subscribe()
    const timer = setInterval(refresh,2500)
    return ()=>{disposed=true;clearInterval(timer);void supabase.removeChannel(roster)}
  },[inLobby,pin,id])

  useEffect(()=>{
    if (!pin) return
    if (!online && live.current && live.current.pausedAt===null) commit(pause(live.current,Date.now()))
    if (!online) return
    publish(live.current)
    const timer = setInterval(()=>{
      const time = Date.now()
      const m = live.current
      if (m && m.phase!=='podium') {
        setNow(time)
        const next = tick(m,time)
        const move = nextBotMove(next,time)
        commit(move ? play(next,move,time) : next)
      }
      if (time-lastSent.current >= 950) publish(live.current)
    },100)
    return ()=>clearInterval(timer)
  },[pin,online,publish,commit,nextBotMove])

  async function launch() {
    if (!program || !players.length || starting || !online) return
    setStarting(true)
    const { data } = await studioDb().from('quiz_games').update({phase:'quiz'})
      .eq('id',id).eq('current_question_sequence',PLATEAU_SEQUENCE).eq('phase','lobby').select('id').maybeSingle()
    if (data) {
      // Relire après la fermeture du salon : un joueur inscrit à la dernière seconde joue aussi (D144)
      const roster = await readRoster(id)
      setNow(Date.now())
      commit(start(program,[...(roster ?? humans), ...bots.map(botPlayer)],Date.now()))
    } else setError('Impossible de lancer la partie. Rechargez cet onglet.')
    setStarting(false)
  }

  function toggleBot(profile: Profile) {
    const next = profiles.filter(p=>bots.includes(p) !== (p===profile))
    setBots(next)
    sessionStorage.setItem(storageKey(id),JSON.stringify({program,bots:next}))
  }

  return { bots, toggleBot, pin, error, players, match, program, starting, online, launch, now,
    next: ()=>live.current && commit(advance(live.current,Date.now())),
    toggle: ()=>live.current && commit(pause(live.current,Date.now())) }
}
