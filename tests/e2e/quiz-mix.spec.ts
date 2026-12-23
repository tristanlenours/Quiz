import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { openStudio } from './studio'
import { generators, defaults } from '../../src/quizMix/settings'

const db = createClient(
  (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)
const endpoint = '/api/quiz-mix'

test('Tirages · accès Studio et paramètres contrôlés avant création', async ({ context, baseURL }) => {
  const post = (settings: object) => context.request.post(endpoint, { data: { settings } })
  expect((await post(defaults('culture_mix'))).status()).toBe(401)
  await openStudio(context, baseURL)
  expect((await post({ ...defaults('culture_mix'), topics: ['sport'], count: 13 })).status()).toBe(400)
  expect((await post({ ...defaults('logic_mix'), seconds: -1 })).status()).toBe(400)
})

for (const kind of ['culture_mix', 'logic_mix'] as const) {
  const { title, anchor } = generators[kind]
  const logic = kind === 'logic_mix'

  test(title + ' · du Studio au podium puis nouveau tirage', async ({ page, context, browser, baseURL }) => {
    await openStudio(context, baseURL)
    await page.setViewportSize({ width: 1368, height: 912 })
    await page.goto('/host/dashboard')
    const panel = page.locator('#' + anchor)
    await panel.getByRole('button', { name: /Configurer/ }).click()
    if (!logic) {
      await panel.getByText('Tout désélectionner').click()
      await expect(panel.getByRole('button', { name: /Lancer/ })).toBeDisabled()
      await panel.getByRole('button', { name: 'Sciences' }).click()
      await panel.getByRole('button', { name: 'Difficile' }).click()
      await panel.getByLabel('Activer les Jokers').check()
    }
    await expect(panel.getByRole('button', { name: /Lancer/ })).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await panel.getByLabel('Questions').fill('2')
    if (process.env.QUIZ_MIX_CAPTURE) await panel.screenshot({ path: process.env.QUIZ_MIX_CAPTURE + '/' + kind + '.png' })
    const creation = page.waitForResponse(r => r.url().endsWith(endpoint))
    await panel.getByRole('button', { name: /Lancer/ }).click()
    const response = await creation
    expect(response.ok()).toBe(true)
    await page.waitForURL(/host\/game\//)
    const id = page.url().split('/').pop()!
    const { data: game } = await db.from('quiz_games').select('*').eq('id', id).single().throwOnError()
    const setId = game!.quiz_set_id
    const phone = await browser.newPage({ viewport: { width: 375, height: 740 } })
    try {
      expect(game!.is_training).toBe(true)
      expect(game!.play_mode).toBe('live')
      expect(id[14]).toBe(logic ? '4' : '8')
      const questionIds = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).recent, 'quiz_' + kind)
      expect(questionIds).toHaveLength(2)
      if (!logic) expect(questionIds.every((q: string) => q.startsWith('hard-science-'))).toBe(true)
      expect((await context.request.post('/api/jokers', { data: { action: 'create', setId } })).status()).toBe(409)
      const { data: questions } = await db.from('quiz_questions').select('*,choices:quiz_choices(*)')
        .eq('quiz_set_id', setId).order('order').throwOnError()
      expect(questions!.map(q => q.reveal_artist)).toEqual(logic ? ['Palier 1/5', 'Palier 5/5'] : ['Sciences', 'Sciences'])
      await expect(page.getByRole('heading', { name: new RegExp(title) })).toBeVisible({ timeout: 30000 })
      await expect(page.locator('audio')).toHaveCount(0)
      await phone.goto('/game/' + id)
      await phone.locator('button').filter({ has: phone.getByAltText('Patrick Swayze', { exact: true }) }).click()
      await phone.getByPlaceholder(/^Ex:/).fill('Lilou')
      await phone.getByRole('button', { name: /Rejoindre en tant que/ }).click()
      await expect(phone.getByRole('button', { name: /Changer de personnage/ })).toBeVisible()
      await page.getByRole('button', { name: /Démarrer la partie \(1\)/ }).click()
      for (const q of questions!) {
        expect(q.audio_duration_sec).toBe(logic ? 30 : 20)
        const correct = q.choices.find((c: { is_correct: boolean }) => c.is_correct)
        for (const screen of [page, phone]) {
          await expect(screen.getByRole('heading', { name: q.body, exact: true })).toBeVisible()
          await expect(screen.getByTestId('logic-explanation')).toHaveCount(0)
          await expect(screen.locator('audio,video,iframe')).toHaveCount(0)
        }
        const grid = phone.getByTestId('quiz-choices-grid')
        await expect(grid.getByRole('button')).toHaveCount(4, { timeout: 15000 })
        if (logic && q.order === 1 && process.env.QUIZ_MIX_CAPTURE) {
          await phone.screenshot({ path: process.env.QUIZ_MIX_CAPTURE + '/phone.png' })
          await page.screenshot({ path: process.env.QUIZ_MIX_CAPTURE + '/tv.png' })
        }
        await grid.getByRole('button', { name: correct.body, exact: true }).click()
        await expect(phone.getByText(/Exact !/)).toBeVisible({ timeout: 20000 })
        if (logic) {
          for (const screen of [page, phone]) await expect(screen.getByTestId('logic-explanation')).toHaveText(q.reveal_title)
        }
        if (q.order === 0) await page.getByRole('button', { name: /Clore les jokers|Manche suivante/ }).click()
      }
      await page.getByRole('button', { name: /Voir le Podium Final/ }).click()
      await page.getByRole('link', { name: /Nouveau tirage/ }).click()
      await page.waitForURL('**/host/dashboard#' + anchor, { timeout: 30000 })
      await expect(panel.getByLabel('Questions')).toHaveValue('2')
      await expect(panel.getByLabel('Activer les Jokers')).toBeChecked({ checked: !logic })
      await expect(page.getByRole('heading', { name: new RegExp(title + ' ·') })).toHaveCount(0)
    } finally {
      await phone.close()
      await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', kind).throwOnError()
    }
  })
}
