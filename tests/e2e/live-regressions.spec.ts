import { openStudio } from './studio'
import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'
import { computeAnswerScore } from '../../src/scoring'
import pack from '../../packs/love-actually-warmup.json'

// Non-régression du socle live (D136). Sessions de training, supprimées à la fin.
loadEnvConfig(process.cwd())
const db = createClient(
  (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

async function session(phase: 'lobby' | 'quiz' | 'result') {
  const { data: set } = await db
    .from('quiz_sets')
    .select('id,quiz_questions(id,order,is_disabled,quiz_choices(id,body,is_correct))')
    .eq('name', pack.name)
    .single()
    .throwOnError()
  const questions = set!.quiz_questions
    .filter((q) => !q.is_disabled)
    .sort((a, b) => a.order - b.order)
  const { data: game } = await db
    .from('quiz_games')
    .insert({
      quiz_set_id: set!.id,
      is_training: true,
      play_mode: 'live',
      phase,
      current_question_sequence: phase === 'result' ? questions.length - 1 : 0,
      is_answer_revealed: phase === 'result',
    })
    .select()
    .single()
    .throwOnError()
  const { data: player } = await db
    .from('quiz_participants')
    .insert({ game_id: game!.id, nickname: 'Avant', client_session_id: 'e2e-' + game!.id })
    .select()
    .single()
    .throwOnError()
  return { id: game!.id as string, player: player!, questions }
}
const remove = (id: string) => db.from('quiz_games').delete().eq('id', id).throwOnError()
const nextButton = (page: Page) => page.getByRole('button', { name: /Manche suivante|Podium Final/ })

test('rejouer un pack classique repart sans les anciennes réponses', async ({ page, playwright, baseURL }) => {
  const { id, player, questions } = await session('result')
  try {
    await db
      .from('quiz_answers')
      .insert(
        questions.map((q) => ({
          participant_id: player.id,
          question_id: q.id,
          choice_id: q.quiz_choices.find((c) => c.is_correct)!.id,
          score: 1010,
        })),
      )
      .throwOnError()
    const count = async () =>
      (await db.from('quiz_answers').select('id', { count: 'exact', head: true }).eq('participant_id', player.id)).count

    // Sans déverrouillage du Studio, rien ne bouge
    const stranger = await playwright.request.newContext({ baseURL })
    expect((await stranger.post('/api/replay', { data: { gameId: id } })).status()).toBe(401)
    await stranger.dispose()
    expect(await count()).toBe(questions.length)

    await openStudio(page.context(), baseURL)
    await page.goto('/host/game/' + id)
    await page.getByRole('button', { name: /Rejouer ce Pack/ }).click()
    await expect(page.getByRole('button', { name: /Révéler maintenant/ })).toBeVisible()
    expect(await count()).toBe(0)
    // Les anciennes réponses déclenchaient la révélation environ 1 s après le rejeu
    await page.waitForTimeout(3500)
    await expect(nextButton(page)).toHaveCount(0)
    const { data } = await db.from('quiz_games').select('is_answer_revealed').eq('id', id).single()
    expect(data!.is_answer_revealed).toBe(false)
  } finally {
    await remove(id)
  }
})

test('le salon TV suit un changement de prénom et de personnage', async ({ page, baseURL }) => {
  const { id, player } = await session('lobby')
  try {
    await openStudio(page.context(), baseURL)
    await page.goto('/host/game/' + id)
    await expect(page.getByText('Avant', { exact: true })).toBeVisible()
    await db.from('quiz_participants').update({ nickname: 'Après' }).eq('id', player.id).throwOnError()
    await expect(page.getByText('Après', { exact: true })).toBeVisible()
    await expect(page.getByText('Avant', { exact: true })).toHaveCount(0)
  } finally {
    await remove(id)
  }
})

test('la révélation est réessayée après une coupure réseau', async ({ page, baseURL }) => {
  const { id } = await session('quiz')
  let failures = 0
  try {
    await openStudio(page.context(), baseURL)
    await page.route('**/rest/v1/quiz_games*', (route) =>
      route.request().method() === 'PATCH' && failures < 2
        ? (failures++, route.abort())
        : route.continue(),
    )
    await page.goto('/host/game/' + id)
    await page.getByRole('button', { name: /Révéler maintenant/ }).click()
    await expect
      .poll(async () => (await db.from('quiz_games').select('is_answer_revealed').eq('id', id).single()).data!.is_answer_revealed)
      .toBe(true)
    expect(failures).toBe(2)
  } finally {
    await remove(id)
  }
})

test('recharger la manette ne relance pas le chrono', async ({ page }) => {
  const { id, player, questions } = await session('quiz')
  try {
    await page.addInitScript((s) => localStorage.setItem('quiz_client_session_id', s), player.client_session_id)
    await page.goto('/game/' + id)
    const grid = page.getByTestId('quiz-choices-grid')
    await expect(grid).toBeVisible({ timeout: 15_000 })
    const saved = () => page.evaluate((k) => localStorage.getItem(k), `quiz_round_${id}_${player.id}`)
    const before = await saved()
    expect(JSON.parse(before!).questionId).toBe(questions[0].id)
    await page.waitForTimeout(4000)
    await page.reload()
    await expect(grid).toBeVisible()
    expect(await saved()).toBe(before)
    const right = questions[0].quiz_choices.find((c) => c.is_correct)!
    await grid.getByRole('button', { name: right.body, exact: true }).click()
    const answer = () => db.from('quiz_answers').select('score').eq('participant_id', player.id).maybeSingle()
    await expect.poll(async () => (await answer()).data?.score ?? 0).toBeGreaterThan(1000)
    // Au moins 4 s consommées : un chrono relancé redonnerait presque tout le bonus de vitesse
    const durationMs = (pack.questions[0].audio_duration_sec || 20) * 1000
    expect((await answer()).data!.score).toBeLessThanOrEqual(computeAnswerScore(true, 4000, durationMs))
    await db.from('quiz_games').update({ is_answer_revealed: true }).eq('id', id).throwOnError()
    await expect.poll(saved).toBeNull()
  } finally {
    await remove(id)
  }
})
