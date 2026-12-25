import type { NextRequest } from 'next/server'
import { cultureLevels, generators, perScene, subjects, validRecent, validSettings } from '@/quizMix/settings'
import { createTrainingSession, hasStudioAccess } from '../liveSession'
import { serviceDb } from '../playerSession'
import { culture } from './culture'
import { puzzles } from './logic'
import { draw } from './draw'
import { drawScenes, levels as views } from '@/observation/scene'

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
    ? [settings.topics.length === 1 ? subjects[settings.topics[0]] : settings.topics.length + ' thèmes', cultureLevels[settings.level]]
    : settings.kind === 'observe_mix' ? [views[settings.level].label, count / perScene + ' scènes'] : ['Difficulté croissante']
  const setId = crypto.randomUUID()
  // Œil de lynx : la référence de la scène voyage avec la question, la TV la redessine (D149)
  const mix = settings.kind === 'observe_mix'
    ? drawScenes(count / perScene, settings.level, recent)
      .map(({ id, topic, body, choices, caption, ref }) => ({ id, topic, body, choices, explanation: caption, ref }))
    : draw(settings, recent, culture, puzzles).map((q) => ({
      ...q, ref: null, topic: typeof q.topic === 'number' ? 'Palier ' + q.topic + '/5' : subjects[q.topic],
    }))
  const { error } = await db.from('quiz_sets').insert({
    id: setId, mode: 'quiz', avatar_theme: kind,
    name: [generators[kind].title, ...subtitle, count + ' questions', seconds + ' s'].join(' · '),
  })
  if (error) return fail('Création du quiz impossible.', 503)
  try {
    const questions = mix.map(({ body, topic, explanation, ref }, order) => ({
      id: crypto.randomUUID(), quiz_set_id: setId, order, body,
      question_type: 'quiz' as const, audio_duration_sec: seconds,
      reveal_artist: topic, reveal_title: explanation ?? null, reveal_cover_url: ref,
    }))
    await db.from('quiz_questions').insert(questions).throwOnError()
    const choices = mix.flatMap(({ choices }, i) =>
      choices.map(c => ({ ...c, question_id: questions[i].id })))
    await db.from('quiz_choices').insert(choices).throwOnError()
    return await createTrainingSession(request, db, setId, jokers, { questionIds: Array.from(new Set(mix.map(m => m.id))) })
  } catch {
    await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', kind)
    return fail('Création interrompue. Relancez le tirage.', 503)
  }
}
