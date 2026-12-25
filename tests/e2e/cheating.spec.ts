import { randomUUID } from 'node:crypto'
import { test, expect, APIRequestContext, PlaywrightWorkerArgs } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { openStudio } from './studio'
import { computeAnswerScore } from '../../src/scoring'
import pack from '../../packs/love-actually-warmup.json'

// Triche par requêtes directes (D138). Parties de training, supprimées à la fin.
const db = createClient(
  (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

async function game(jokers = false) {
  const { data: set } = await db.from('quiz_sets')
    .select('id,quiz_questions(id,order,is_disabled,audio_duration_sec,quiz_choices(id,is_correct))')
    .eq('name', pack.name).single().throwOnError()
  const questions = set!.quiz_questions.filter((q) => !q.is_disabled).sort((a, b) => a.order - b.order)
  const uuid = randomUUID()
  const { data } = await db.from('quiz_games')
    .insert({ id: jokers ? uuid.slice(0, 14) + '8' + uuid.slice(15) : uuid, quiz_set_id: set!.id, is_training: true })
    .select('id').single().throwOnError()
  return { id: data!.id as string, setId: set!.id as string, questions }
}
const remove = (id: string) => db.from('quiz_games').delete().eq('id', id)
const go = (id: string, values: object) => db.from('quiz_games').update(values).eq('id', id).throwOnError()

async function device(playwright: PlaywrightWorkerArgs['playwright'], baseURL: string | undefined, gameId?: string, avatarId = 'david') {
  const api = await playwright.request.newContext({ baseURL })
  const { sessionId } = await (await api.get('/api/player')).json()
  const joined = gameId
    ? (await (await api.post('/api/player', { data: { gameId, nickname: 'Test ' + avatarId, avatarId } })).json()).participant
    : null
  return { api, sessionId: sessionId as string, id: joined?.id as string }
}
const answer = (api: APIRequestContext, data: object) => api.post('/api/answer', { data })
const right = (q: { quiz_choices: { id: string; is_correct: boolean }[] }) => q.quiz_choices.find((c) => c.is_correct)!.id
const wrongs = (q: { quiz_choices: { id: string; is_correct: boolean }[] }) =>
  q.quiz_choices.filter((c) => !c.is_correct).map((c) => c.id)
const rows = async (playerId: string) =>
  (await db.from('quiz_answers').select('question_id,choice_id,score').eq('participant_id', playerId).throwOnError()).data!
/** Laisse passer les 5 s de lecture que le serveur connaît */
const choicesShown = () => new Promise((resolve) => setTimeout(resolve, 5200))

test('le score vient du serveur, une seule réponse par manche', async ({ playwright, baseURL }) => {
  const { id, questions: [first, second] } = await game()
  const a = await device(playwright, baseURL, id)
  const b = await device(playwright, baseURL, id, 'natalie')
  const stranger = await device(playwright, baseURL)
  const body = { gameId: id, questionId: first.id, choiceId: right(first), elapsed: 1000, score: 99999 }
  try {
    expect((await answer(a.api, body)).status(), 'encore au salon').toBe(409)
    await go(id, { phase: 'quiz' })
    await choicesShown()
    expect((await answer(stranger.api, body)).status(), 'appareil non inscrit').toBe(400)
    expect((await answer(a.api, { ...body, questionId: second.id, choiceId: right(second) })).status(), 'manche suivante').toBe(409)
    expect((await answer(a.api, { ...body, choiceId: right(second) })).status(), 'choix d’une autre question').toBe(400)

    // Les identifiants publics d'un autre joueur ne suffisent pas à répondre à sa place
    await answer(b.api, { ...body, choiceId: wrongs(first)[0], playerId: a.id, sessionId: a.sessionId })
    expect(await rows(a.id)).toHaveLength(0)
    expect((await rows(b.id))[0].score).toBe(0)
    const again = await (await answer(b.api, body)).json()
    expect(again).toMatchObject({ ok: true, score: 0, choiceId: wrongs(first)[0] })

    const { score } = await (await answer(a.api, body)).json()
    expect(score).toBe(computeAnswerScore(true, 1000, (first.audio_duration_sec || 30) * 1000))
    expect(await rows(a.id)).toEqual([{ question_id: first.id, choice_id: right(first), score }])

    await go(id, { current_question_sequence: 1, is_answer_revealed: true })
    expect((await answer(a.api, { ...body, questionId: second.id, choiceId: right(second) })).status(), 'réponse révélée').toBe(409)
  } finally {
    await remove(id)
    await Promise.all([a, b, stranger].map((d) => d.api.dispose()))
  }
})

test('Bouclier à l’aveugle · décision unique, ordre des choix et clôture', async ({ playwright, context, baseURL }) => {
  await openStudio(context, baseURL)
  const { data: set } = await db.from('quiz_sets')
    .select('id,quiz_questions(id,order,is_disabled)').eq('name', pack.name).single().throwOnError()
  const questions = set!.quiz_questions.filter(q => !q.is_disabled).sort((a, b) => a.order - b.order)
  const created = await context.request.post('/api/jokers', { data: { action: 'create', setId: set!.id } })
  expect(created.ok()).toBe(true)
  const { id } = await created.json()
  const devices: Awaited<ReturnType<typeof device>>[] = []
  try {
    for (const avatar of ['david', 'natalie', 'sam']) devices.push(await device(playwright, baseURL, id, avatar))
    const [a, b, c] = devices
    const recap = async (index: number) => {
      await db.from('quiz_answers').insert(devices.map(p => ({
        participant_id: p.id, question_id: questions[index].id, score: 0,
      }))).throwOnError()
      await go(id, { phase: 'quiz', current_question_sequence: index, is_answer_revealed: true })
      return async (p: typeof a | null, action: string) => (await (p?.api ?? context.request).post('/api/jokers', {
        data: { gameId: id, playerId: p?.id, questionId: questions[index].id, action },
      })).status()
    }
    const play = await recap(0)
    expect(await play(a, 'bet')).toBe(409)
    expect(await play(a, 'keep')).toBe(200)
    expect(await play(a, 'shield')).toBe(409)
    expect(await play(a, 'attack:' + b.id)).toBe(200)
    expect(await play(a, 'shield')).toBe(409)
    expect(await play(b, 'shield')).toBe(200)
    expect(await play(b, 'keep')).toBe(409)
    expect(await play(b, 'shield')).toBe(409)
    // Deux clics contradictoires simultanés ne valident qu’un seul choix.
    expect((await Promise.all([play(c, 'keep'), play(c, 'shield')])).sort()).toEqual([200, 409])
    expect(await play(c, 'attack:' + b.id)).toBe(200)
    expect(await play(null, 'finish')).toBe(200)
    expect(await play(b, 'half')).toBe(409)
    const { data } = await db.from('quiz_answers').select('text_answer')
      .eq('participant_id', b.id).eq('question_id', questions[0].id).single().throwOnError()
    expect(data!.text_answer).toBe('pass+shield')
    const next = await recap(1)
    expect(await next(b, 'shield')).toBe(409)
    expect(await next(b, 'half')).toBe(200)
    expect(await next(a, 'shield')).toBe(200)
    expect(await next(a, 'bet')).toBe(200)
    expect(await play(a, 'keep')).toBe(409)
  } finally {
    await remove(id)
    await Promise.all(devices.map(p => p.api.dispose()))
  }
})

test('un personnage pris ou une session forgée est refusé', async ({ playwright, baseURL }) => {
  const { id } = await game()
  const a = await device(playwright, baseURL, id)
  const b = await device(playwright, baseURL)
  try {
    const join = (data: object, headers = {}) => b.api.post('/api/player', { data: { gameId: id, ...data }, headers })
    expect((await join({ nickname: 'Copie', avatarId: 'david' })).status()).toBe(409)
    expect((await join({ nickname: '', avatarId: 'natalie' })).status()).toBe(400)
    const forged = await playwright.request.newContext({
      baseURL, extraHTTPHeaders: { cookie: `quiz-player=${a.sessionId}.${'0'.repeat(64)}` },
    })
    expect((await forged.post('/api/player', { data: { gameId: id, nickname: 'Pirate', avatarId: 'natalie' } })).status()).toBe(401)
    await forged.dispose()
    const { data } = await db.from('quiz_participants').select('nickname').eq('game_id', id)
    expect(data).toEqual([{ nickname: '[#david]Test david' }])
  } finally {
    await remove(id)
    await Promise.all([a, b].map((d) => d.api.dispose()))
  }
})

test('Jokers : effets, usurpation et abstentions contrôlés par le serveur', async ({ playwright, context, baseURL }) => {
  const { id, questions: [first, second] } = await game(true)
  const a = await device(playwright, baseURL, id)
  const b = await device(playwright, baseURL, id, 'natalie')
  const c = await device(playwright, baseURL, id, 'sam')
  try {
    await go(id, { phase: 'quiz', is_answer_revealed: true })
    // Actions déjà validées pour la manche 2 : Fusée sur A, Pari de B, Champi de C
    await db.from('quiz_answers').insert([
      { participant_id: a.id, question_id: first.id, score: 0, text_answer: 'pass' },
      { participant_id: b.id, question_id: first.id, score: 0, text_answer: 'bet' },
      { participant_id: c.id, question_id: first.id, score: 0, text_answer: 'mushroom' },
    ]).throwOnError()
    const steal = await b.api.post('/api/jokers', {
      data: { gameId: id, questionId: first.id, playerId: a.id, sessionId: a.sessionId, action: 'shield' },
    })
    expect(steal.status(), 'jouer le joker d’un autre').toBe(409)
    // D161 : l’Onde de choc retirée est refusée côté serveur
    await db.from('quiz_answers').update({ text_answer: null })
      .eq('participant_id', b.id).eq('question_id', first.id).throwOnError()
    const wave = await b.api.post('/api/jokers', {
      data: { gameId: id, questionId: first.id, playerId: b.id, action: 'wave' },
    })
    expect(wave.status(), 'onde de choc supprimée').toBe(409)
    await db.from('quiz_answers').update({ text_answer: 'attack:' + a.id })
      .eq('participant_id', b.id).eq('question_id', first.id).throwOnError()

    await go(id, { current_question_sequence: 1, is_answer_revealed: false })
    await choicesShown()
    const body = { gameId: id, questionId: second.id, elapsed: 1500 }
    expect((await answer(a.api, { ...body, choiceId: right(second) })).status(), 'boutons bloqués 5 s').toBe(409)
    await new Promise((resolve) => setTimeout(resolve, 3000))
    expect((await answer(a.api, { ...body, elapsed: 3500, choiceId: right(second) })).status(), 'encore bloqué à 3,5 s').toBe(409)
    // Blocage de 5 s écoulé : la même réponse passe
    await new Promise((resolve) => setTimeout(resolve, 2100))
    expect((await answer(a.api, { ...body, elapsed: 5200, choiceId: right(second) })).status()).toBe(200)

    const retry = await (await answer(c.api, { ...body, choiceId: wrongs(second)[0] })).json()
    expect(retry).toMatchObject({ retry: true })
    const secondTry = await (await answer(c.api, { ...body, triedId: wrongs(second)[0], choiceId: right(second) })).json()
    expect(secondTry.score).toBe(500)

    // B s'abstient après un Pari : pénalité posée par le serveur, réservée au Studio
    await db.from('quiz_answers').update({ text_answer: 'bet' })
      .eq('participant_id', b.id).eq('question_id', first.id).throwOnError()
    const seal = { data: { gameId: id, questionId: second.id } }
    expect((await b.api.post('/api/studio/seal', seal)).status()).toBe(401)
    await openStudio(context, baseURL)
    expect((await context.request.post('/api/studio/seal', seal)).status()).toBe(200)
    expect((await rows(b.id)).find((r) => r.question_id === second.id)).toMatchObject({ choice_id: null, score: -500 })
    expect((await answer(b.api, { ...body, choiceId: right(second) })).status(), 'après clôture').toBe(409)
    expect((await rows(c.id)).find((r) => r.question_id === second.id)!.score).toBe(500)
  } finally {
    await remove(id)
    await Promise.all([a, b, c].map((d) => d.api.dispose()))
  }
})

test('un temps de réponse impossible est relevé', async ({ playwright, baseURL }) => {
  const { id, questions: [first] } = await game()
  const a = await device(playwright, baseURL, id)
  try {
    await go(id, { phase: 'quiz' })
    const { data } = await db.from('quiz_games').select('*').eq('id', id).single()
    test.skip(!data.round_started_at, 'migration 20261222180000 pas encore jouée')
    const body = { gameId: id, questionId: first.id, choiceId: right(first), elapsed: 0 }
    expect((await answer(a.api, body)).status(), 'avant l’apparition des choix').toBe(409)
    // Le serveur local compare son horloge à celle de Postgres. Attendre la
    // même échéance, même si les deux machines ont un léger décalage.
    const deadline = Date.parse(data.round_started_at) + 14_000
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, deadline - Date.now())))
    const { score } = await (await answer(a.api, body)).json()
    const duration = (first.audio_duration_sec || 30) * 1000
    // Au moins 9 s écoulées, moins 3 s de tolérance
    expect(score).toBeLessThanOrEqual(computeAnswerScore(true, 5500, duration))
    expect(score).toBeGreaterThanOrEqual(1000)
  } finally {
    await remove(id)
    await a.api.dispose()
  }
})

test('solo : partie, points et fin réservés à son joueur', async ({ playwright, baseURL }) => {
  const { id: unused, setId, questions: [first] } = await game()
  await remove(unused)
  const a = await device(playwright, baseURL)
  const b = await device(playwright, baseURL)
  const solo = (api: APIRequestContext, data: object) => api.post('/api/solo', { data })
  let id = ''
  try {
    const start = await solo(a.api, { action: 'start', setId, nickname: 'Solo', avatarId: 'david', training: true })
    id = (await start.json()).gameId
    expect(id).toBeTruthy()
    const body = { action: 'answer', gameId: id, questionId: first.id, choiceId: right(first), elapsed: 2000, score: 99999 }
    for (const data of [body, { action: 'finish', gameId: id }, { action: 'discard', gameId: id }])
      expect((await solo(b.api, data)).ok()).toBe(false)
    expect((await (await solo(a.api, body)).json()).score)
      .toBe(computeAnswerScore(true, 2000, (first.audio_duration_sec || 30) * 1000))
    expect((await solo(a.api, { action: 'finish', gameId: id })).ok()).toBe(true)
    expect((await solo(a.api, { ...body, questionId: first.id })).status(), 'partie terminée').toBe(409)
    expect((await solo(a.api, { action: 'discard', gameId: id })).ok()).toBe(true)
    expect((await db.from('quiz_games').select('id').eq('id', id)).data).toHaveLength(0)
  } finally {
    if (id) await remove(id)
    await Promise.all([a, b].map((d) => d.api.dispose()))
  }
})
