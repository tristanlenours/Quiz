import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { moveOral, ORAL_SEQUENCE, OralView } from '@/blind/oral'
import { cleanPlayerName } from '@/playerName'
import { botNames, decision, profiles, Profile } from '@/bots'
import { catalog } from '../catalog'
import { hasStudioAccess } from '../../liveSession'
import { packOral, resolveSong, token, unpackOral } from '../oralState'

// Un bot ne parle pas : il écrit sa proposition, juste ou d’un morceau voisin, et l’arbitre juge (D145).
function proposal(track: string, target: 'artist' | 'title', profile: Profile) {
  const song = resolveSong(track)
  if (!song) return undefined
  if (Math.random() < decision(profile).certainty) return song[target]
  const others = catalog.filter(s => s.family === song.family && s.artist !== song.artist && s.title !== song.title)
  return others[Math.floor(Math.random() * others.length)]?.[target] ?? song[target]
}

const fail = (error: string, status = 409) => Response.json({ error }, { status })

export async function POST(request: NextRequest) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return fail('Serveur indisponible.', 503)
  const { id, action, revision, name, tv, bot: wanted } = (await request.json().catch(() => null)) ?? {}
  if (!request.headers.get('content-type')?.startsWith('application/json') ||
      typeof id !== 'string' || typeof action !== 'string') return fail('Requête invalide.', 400)
  const db = createClient<Database>(url, key)
  const { data: game } = await db.from('quiz_games')
    .select('quiz_set_id,pin_code,quiz_sets(description,avatar_theme)')
    .eq('id', id).eq('current_question_sequence', ORAL_SEQUENCE).eq('is_training', true).single()
  const previous = game?.quiz_sets?.description
  if (!game || !previous || game.quiz_sets?.avatar_theme !== 'blind_mix') return fail('Salon introuvable.', 404)
  const pack = unpackOral(game.quiz_set_id, previous)
  if (!pack) return fail('Salon indisponible.')
  const { tracks } = pack
  let { state } = pack
  const cookie = 'oral-' + id
  const secret = request.cookies.get(cookie)?.value
  const device = secret || crypto.randomUUID()
  const me = token('device:' + id + ':' + device).slice(0, 22)
  if (tv && !hasStudioAccess(request)) return fail('Ouvrez la TV depuis le Studio.', 403)

  if (action !== 'read') {
    // Seule la TV du Studio fait jouer les bots, sans rôle d’arbitre
    const bot = tv ? profiles.find(p => p === wanted) : undefined
    if (bot ? !['join', 'leave', 'buzz'].includes(action) : !secret || tv || action === 'leave') {
      return fail('Rejoignez le salon depuis votre téléphone.', 403)
    }
    const actor = bot ? 'bot:' + bot : me
    const nickname = bot ? botNames[bot] : typeof name === 'string' ? cleanPlayerName(name) : ''
    const joining = ['referee', 'join', 'leave'].includes(action)
    if (!joining && revision !== state.revision) return fail('La main a changé.')
    // Deux appareils ne peuvent prendre ni le sifflet ni la main ensemble.
    // Une arrivée simultanée au salon peut être rejouée, jamais un buzz ou un verdict.
    let expected = previous
    for (let attempt = 0; ; attempt++) {
      const next = moveOral(state, actor, action, nickname)
      if (!next) return fail(joining ? 'Rôle ou prénom déjà pris, ou salon fermé.' : 'Action indisponible.')
      if (bot && action === 'buzz') next.said = proposal(tracks[state.index], state.target, bot)
      const { data, error } = await db.from('quiz_sets')
        .update({ description: packOral(game.quiz_set_id, tracks, next) })
        .eq('id', game.quiz_set_id).eq('description', expected).select('id').maybeSingle()
      if (error) return fail('Enregistrement impossible, réessayez.', 503)
      if (data) {
        state = next
        break
      }
      if (!joining || attempt >= 5) return fail('Un autre téléphone a été plus rapide.')
      const { data: fresh } = await db.from('quiz_sets').select('description').eq('id', game.quiz_set_id).single()
      const latest = fresh?.description && unpackOral(game.quiz_set_id, fresh.description)
      if (!latest || !fresh?.description) return fail('Salon indisponible.')
      state = latest.state
      expected = fresh.description
    }
    // Signal Realtime, la révision signée reste la référence après reconnexion.
    await db.from('quiz_games').update({
      phase: state.phase === 'lobby' ? 'lobby' : state.phase === 'result' ? 'result' : 'quiz',
      is_answer_revealed: state.phase === 'reveal',
    }).eq('id', id).eq('current_question_sequence', ORAL_SEQUENCE)
  }

  const view: OralView = { ...state, me, pin: game.pin_code }
  if (state.phase !== 'lobby' && state.phase !== 'result') {
    const song = resolveSong(tracks[state.index])
    if (!song) return fail('Morceau indisponible.', 503)
    if (tv) view.audio = song.audio
    if (tv && state.phase === 'reveal') view.cover = song.cover
    if (state.phase === 'reveal' || (!tv && state.referee?.id === me)) {
      view.answer = { title: song.title, artist: song.artist }
    }
  }
  const response = NextResponse.json(view, { headers: { 'Cache-Control': 'no-store' } })
  if (!secret) response.cookies.set(cookie, device, {
    httpOnly: true, sameSite: 'strict', path: '/api/blind-test/oral',
    secure: request.nextUrl.protocol === 'https:', maxAge: 86400,
  })
  return response
}
