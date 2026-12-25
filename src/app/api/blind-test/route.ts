import { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { catalog } from './catalog'
import { drawMix, families, levels, musicHint, scoringModes, Song, validSettings } from '@/blind/mix'
import { defiGameId } from '@/defi'
import { createTrainingSession, hasStudioAccess } from '../liveSession'
import { createOral } from './oralState'

export function GET() {
  const fold = (s: string) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
  const counts: Record<string, number> = {}
  const maxByFamily: Record<string, number> = {}
  for (const key of Object.keys(families)) {
    const rows = key === 'all' ? catalog : catalog.filter(t => t.family === key)
    counts[key] = rows.length
    const byArtist = new Map<string, number>()
    for (const r of rows) byArtist.set(fold(r.artist), (byArtist.get(fold(r.artist)) ?? 0) + 1)
    maxByFamily[key] = Math.min(30, Array.from(byArtist.values()).filter(n => n >= 4).length)
  }
  return Response.json({ ...counts, maxByFamily })
}

async function playable(song: Song) {
  try {
    const response = await fetch(song.audio, {
      method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(3500),
    })
    return response.ok && !!response.headers.get('content-type')?.startsWith('audio/')
  } catch {
    return false
  }
}

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function POST(request: NextRequest) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!key || !url) return fail('Configuration serveur incomplète.', 503)
  if (!hasStudioAccess(request)) return fail('Déverrouillez à nouveau le Studio.', 401)
  const { settings, recent = [], defi = false } = (await request.json().catch(() => null)) ?? {}
  if (!validSettings(settings) || !Array.isArray(recent) || recent.length > 2000 ||
      !recent.every(Number.isSafeInteger)) return fail('Paramètres invalides.', 400)
  const isDefi = defi === true
  if (isDefi && settings.scoring === 'oral') {
    return fail('Le mode oral nécessite un arbitre et ne se joue pas en défi 1v1.', 400)
  }

  const mix = await drawMix(catalog, settings, recent, playable).catch(() => null)
  if (!mix) return fail('Trop peu d’extraits disponibles. Réessayez ou changez de thème.', 503)

  const db = createClient<Database>(url, key)
  const { level, family, seconds, count, scoring } = settings
  const jokers = isDefi ? false : settings.jokers
  const setId = crypto.randomUUID()
  const oral = scoring === 'oral'
  const tracks = mix.map(m => m.song.id)
  const { error } = await db.from('quiz_sets').insert({
    id: setId, mode: 'blind_test', avatar_theme: 'blind_mix',
    name: ['Blind test', families[family], levels[level], count + ' titres', scoringModes[scoring], oral ? '' : seconds + ' s'].filter(Boolean).join(' · '),
    description: oral ? createOral(setId, tracks, level === 'easy' ? 'artist' : 'title') : JSON.stringify({
      scoring, hints: scoring === 'first' && jokers ? mix.map(m => musicHint(m.song)) : [],
    }),
  })
  if (error) return fail('Impossible de préparer le blind test.', 503)
  try {
    if (oral) return await createTrainingSession(request, db, setId, false, { tracks }, true)
    const questions = mix.map(({ song, body }, order) => ({
      id: crypto.randomUUID(), quiz_set_id: setId, order, body,
      question_type: 'blind_test' as const, audio_url: song.audio, audio_duration_sec: seconds,
      reveal_artist: song.artist, reveal_title: song.title, reveal_cover_url: song.cover,
    }))
    await db.from('quiz_questions').insert(questions).throwOnError()
    const choices = mix.flatMap(({ choices }, i) =>
      choices.map(c => ({ ...c, question_id: questions[i].id }))
    )
    await db.from('quiz_choices').insert(choices).throwOnError()
    if (isDefi) {
      const id = defiGameId()
      await db.from('quiz_games').insert({
        id, quiz_set_id: setId, play_mode: 'solo', is_training: true,
        phase: 'lobby', current_question_sequence: 0, is_answer_revealed: false,
      }).throwOnError()
      return Response.json({ id, tracks, defi: true })
    }
    return await createTrainingSession(request, db, setId, jokers, { tracks })
  } catch {
    await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', 'blind_mix')
    return fail('Création interrompue. Relancez le tirage.', 503)
  }
}
