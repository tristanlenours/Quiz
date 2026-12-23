import type { NextRequest } from 'next/server'
import { generators, levels, subjects, validRecent, validSettings } from '@/quizMix/settings'
import { createTrainingSession, hasStudioAccess } from '../liveSession'
import { serviceDb } from '../playerSession'
import { culture } from './culture'
import { puzzles } from './logic'
import { draw } from './draw'

const fail = (error: string, status: number) => Response.json({ error }, { status })

export async function POST(request: NextRequest) {
  if (!hasStudioAccess(request)) return fail('Déverrouillez à nouveau le Studio.', 401)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Format invalide.', 415)
  const { settings, recent = [] } = (await request.json().catch(() => null)) ?? {}
  if (!validSettings(settings) || !validRecent(recent)) return fail('Paramètres invalides.', 400)
  const db = serviceDb()
  if (!db) return fail('Configuration serveur incomplète.', 503)

  const { kind, count, seconds, jokers } = settings
  const subtitle = settings.kind === 'culture_mix'
    ? [settings.topics.length === 1 ? subjects[settings.topics[0]] : settings.topics.length + ' thèmes', levels[settings.level]]
    : ['Difficulté croissante']
  const setId = crypto.randomUUID()
  const mix = draw(settings, recent, culture, puzzles)
  const { error } = await db.from('quiz_sets').insert({
    id: setId, mode: 'quiz', avatar_theme: kind,
    name: [generators[kind].title, ...subtitle, count + ' questions', seconds + ' s'].join(' · '),
  })
  if (error) return fail('Création du quiz impossible.', 503)
  try {
    const questions = mix.map(({ body, topic, explanation }, order) => ({
      id: crypto.randomUUID(), quiz_set_id: setId, order, body,
      question_type: 'quiz' as const, audio_duration_sec: seconds,
      reveal_artist: typeof topic === 'number' ? 'Palier ' + topic + '/5' : subjects[topic],
      reveal_title: explanation ?? null,
    }))
    await db.from('quiz_questions').insert(questions).throwOnError()
    const choices = mix.flatMap(({ choices }, i) =>
      choices.map(c => ({ ...c, question_id: questions[i].id })))
    await db.from('quiz_choices').insert(choices).throwOnError()
    return await createTrainingSession(request, db, setId, jokers, { questionIds: mix.map(m => m.id) })
  } catch {
    await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', kind)
    return fail('Création interrompue. Relancez le tirage.', 503)
  }
}
