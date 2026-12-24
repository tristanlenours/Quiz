import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { openStudio } from './studio'
import { defaults } from '../../src/quizMix/settings'

const db = createClient(
  (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)
const captures = process.env.OBSERVATION_CAPTURE

test('Œil de lynx · réglages incohérents refusés', async ({ context, baseURL }) => {
  const post = (settings: object) => context.request.post('/api/quiz-mix', { data: { settings } })
  expect((await post(defaults('observe_mix'))).status()).toBe(401)
  await openStudio(context, baseURL)
  expect((await post({ ...defaults('observe_mix'), count: 4 })).status()).toBe(400)
  expect((await post({ ...defaults('observe_mix'), count: 21 })).status()).toBe(400)
})

for (const { level, extras, jokers } of [
  { level: 'Tranquille', extras: 0, jokers: true },
  { level: 'Coriace', extras: 9, jokers: false },
]) {
  test(`Œil de lynx · ${level}, ${extras + 1} joueur(s) : la scène, le rideau, puis trois questions`, async ({ page, context, browser, baseURL }) => {
    await openStudio(context, baseURL)
    await page.setViewportSize({ width: 1368, height: 912 })
    await page.goto('/host/dashboard')
    const panel = page.locator('#observation')
    await panel.getByRole('button', { name: 'Configurer le jeu' }).click()
    await panel.getByRole('button', { name: new RegExp(level) }).click()
    await panel.getByLabel('Scènes').selectOption('1')
    if (jokers) await panel.getByLabel('Activer les Jokers').check()
    if (captures) await panel.screenshot({ path: captures + '/studio.png' })
    await panel.getByRole('button', { name: /Lever le rideau/ }).click()
    await page.waitForURL(/host\/game\//)
    const id = page.url().split('/').pop()!
    const { data: game } = await db.from('quiz_games').select('*').eq('id', id).single().throwOnError()
    const setId = game!.quiz_set_id
    const phone = await browser.newPage({ viewport: { width: 375, height: 667 } })
    try {
      expect(game!.is_training).toBe(true)
      const { data: questions } = await db.from('quiz_questions').select('*,choices:quiz_choices(*)')
        .eq('quiz_set_id', setId).order('order').throwOnError()
      expect(questions).toHaveLength(3)
      await expect(page.getByRole('heading', { name: /Œil de lynx/ })).toBeVisible({ timeout: 30000 })
      await phone.goto('/game/' + id)
      await phone.locator('button').filter({ has: phone.getByAltText('Patrick Swayze', { exact: true }) }).click()
      await phone.getByPlaceholder(/^Ex:/).fill('Lilou')
      await phone.getByRole('button', { name: /Rejoindre en tant que/ }).click()
      await expect(phone.getByRole('button', { name: /Changer de personnage/ })).toBeVisible()
      if (extras) {
        await db.from('quiz_participants').insert(Array.from({ length: extras }, (_, i) => ({
          game_id: id, nickname: 'Témoin ' + (i + 1), client_session_id: 'e2e-' + crypto.randomUUID(),
        }))).throwOnError()
        // Un bot répond comme les autres une fois les choix affichés (D145)
        await page.getByRole('button', { name: /Casual/ }).click()
      }
      await page.getByRole('button', { name: `Démarrer la partie (${extras ? extras + 2 : 1})` }).click()

      for (const q of questions!) {
        const correct = q.choices.find((c: { is_correct: boolean }) => c.is_correct)
        const show = page.getByTestId('scene-show')
        if (q.order === 0) {
          await expect(show).toHaveAttribute('data-phase', 'show', { timeout: 15000 })
          // Ni la question ni les réponses pendant la scène, sur aucun écran
          for (const screen of [page, phone]) await expect(screen.getByText(q.body, { exact: true })).toHaveCount(0)
          await expect(phone.getByRole('heading', { name: /Regarde bien la télé/ })).toBeVisible()
          await expect(phone.getByTestId('quiz-choices-grid')).toHaveCount(0)
          const early = await phone.evaluate(async (body) => (await fetch('/api/answer', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          })).status, { gameId: id, questionId: q.id, choiceId: correct.id, elapsed: 0 })
          expect(early, 'réponse envoyée pendant la scène').toBe(409)
          if (captures) {
            await phone.screenshot({ path: `${captures}/phone-scene-${extras}.png` })
            await page.waitForTimeout(level === 'Tranquille' ? 6000 : 3600)
            await page.screenshot({ path: `${captures}/tv-scene-${extras}.png` })
          }
        }
        await expect(show).toHaveCount(0, { timeout: 25000 })
        for (const screen of [page, phone]) await expect(screen.getByRole('heading', { name: q.body, exact: true })).toBeVisible()
        const grid = phone.getByTestId('quiz-choices-grid')
        await expect(grid.getByRole('button')).toHaveCount(4, { timeout: 15000 })
        if (q.order === 0 && extras) {
          // TV rechargée en pleine question : la scène ne repasse pas (elle donnerait la réponse)
          await page.reload()
          await expect(page.getByRole('heading', { name: q.body, exact: true })).toBeVisible({ timeout: 15000 })
          await expect(show).toHaveCount(0)
          await expect(page.getByTestId('host-choice-tile-3')).toBeVisible({ timeout: 10000 })
        }
        if (captures) {
          await phone.screenshot({ path: `${captures}/phone-q${q.order}-${extras}.png` })
          await page.screenshot({ path: `${captures}/tv-q${q.order}-${extras}.png` })
        }
        await grid.getByRole('button', { name: correct.body, exact: true }).click()
        if (extras) {
          await expect(page.getByText(`2/${extras + 2}`, { exact: true })).toBeVisible({ timeout: 15000 })
          await page.getByRole('button', { name: /Révéler maintenant/ }).click()
        }
        await expect(phone.getByText(/Exact !/)).toBeVisible({ timeout: 20000 })
        await expect(phone.getByText(q.reveal_title, { exact: true })).toBeVisible()

        // La scène entière ne revient qu'à la dernière question
        const reveal = page.getByTestId('scene-reveal')
        await expect(reveal).toHaveAttribute('data-full', String(q.order === 2))
        await expect(page.getByTestId('scene-caption')).toHaveText(q.reveal_title)
        await expect(page.getByText('Top 9 Provisoire')).toBeVisible()
        await page.waitForTimeout(800)
        if (captures) await page.screenshot({ path: `${captures}/tv-r${q.order}-${extras}.png` })
        const inside = await page.evaluate(() => {
          const boxes = Array.from(document.querySelectorAll('[data-testid="scene-reveal"], [data-testid^="host-choice-tile-"], h2'))
            .map((e) => e.getBoundingClientRect())
          return boxes.length === 6 && boxes.every((b) => b.top >= 0 && b.left >= 0 && b.bottom <= innerHeight && b.right <= innerWidth)
        })
        expect(inside, 'révélation entière sur la TV').toBe(true)
        if (q.order < 2) await page.getByRole('button', { name: /Clore les jokers|Manche suivante/ }).click()
      }
      await page.getByRole('button', { name: /Voir le Podium Final/ }).click()
      await page.getByRole('link', { name: /Nouveau tirage/ }).click()
      await page.waitForURL('**/host/dashboard#observation', { timeout: 30000 })
    } finally {
      await phone.close()
      await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', 'observe_mix').throwOnError()
    }
  })
}
