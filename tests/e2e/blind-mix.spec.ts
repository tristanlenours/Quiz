import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'

loadEnvConfig(process.cwd())
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

for (const scoring of ['first', 'quiz']) {
  test('Blind test à la carte · ' + scoring, async ({ browser, page }) => {
    const first = scoring === 'first'
    const phones: Page[] = []
    const rejected = await page.request.post('/api/blind-test', { data: {} })
    expect(rejected.status()).toBe(401)
    const auth = await page.request.post('/api/host-auth', { data: { password: process.env.SITE_PASSWORD } })
    expect(auth.ok()).toBe(true)
    await page.addInitScript(() => sessionStorage.setItem('quiz_host_unlocked', '1'))
    await page.goto('/host/dashboard')
    await page.getByRole('button', { name: 'Configurer le blind test' }).click()
    const studio = page.locator('#blind-test')
    await studio.getByLabel('Thème').selectOption('rock')
    await studio.getByLabel('Difficulté').selectOption(first ? 'hard' : 'easy')
    await studio.getByLabel('Questions').fill('2')
    await studio.getByLabel('Mode de score').selectOption(scoring)
    await studio.getByLabel('Temps de réponse').selectOption(first ? '20' : '30')
    await studio.getByLabel(/Jokers/).setChecked(first)
    const created = page.waitForResponse(r => r.url().endsWith('/api/blind-test') && r.request().method() === 'POST')
    await studio.getByRole('button', { name: /Lancer le blind test/ }).click()
    const response = await created
    expect(response.ok()).toBe(true)
    await page.waitForURL(/host\/game\//)
    const id = page.url().split('/').pop()!
    const { data: game } = await db.from('quiz_games').select('*').eq('id', id).single()
    const setId = game!.quiz_set_id
    try {
      expect(game!.is_training).toBe(true)
      expect(id[14]).toBe(first ? '8' : '4')
      const { data: qs } = await db.from('quiz_questions').select('*,choices:quiz_choices(*)')
        .eq('quiz_set_id', setId).order('order')
      expect(qs).toHaveLength(2)
      const [q, next] = qs!
      expect(q.audio_duration_sec).toBe(first ? 20 : 30)
      const correct = first ? q.reveal_title : q.reveal_artist
      const choice = (p: Page, name: string) => p.getByTestId('quiz-choices-grid').getByRole('button', { name, exact: true })
      await expect(page.getByRole('heading', { name: /Blind test · Rock/ })).toBeVisible({ timeout: 30000 })
      for (const [nickname, avatar] of [['Léa', 'Patrick Swayze'], ['Max', 'Ryan Gosling']]) {
        const p = await browser.newPage({ viewport: { width: 375, height: 720 } })
        phones.push(p)
        await p.goto('/game/' + id)
        await p.locator('button').filter({ has: p.getByAltText(avatar, { exact: true }) }).click()
        await p.getByPlaceholder(/^Ex:/).fill(nickname)
        await p.getByRole('button', { name: /Rejoindre en tant que/ }).click()
        await expect(p.getByRole('button', { name: /Changer de personnage/ })).toBeVisible()
      }
      await page.getByRole('button', { name: /Démarrer la partie \(2\)/ }).click()
      await expect(page.locator('audio')).toHaveAttribute('src', q.audio_url)
      for (const p of phones) {
        await expect(p.locator('audio,video,iframe')).toHaveCount(0)
        await expect(p.getByText('Morceau mystère')).toHaveCount(0)
      }
      await Promise.all(phones.map(p => expect(choice(p, correct)).toBeEnabled()))
      await Promise.all(phones.map(p => choice(p, correct).click()))
      await expect(page.getByText('Révélation Musicale')).toBeVisible()
      const { data: scores } = await db.from('quiz_answers').select('score').eq('question_id', q.id)
      expect(scores).toHaveLength(2)
      if (first) {
        expect(scores!.map(s => s.score).sort()).toEqual([0, 1000])
        await expect(page.getByText(/remporte la manche/)).toBeVisible()
        for (const p of phones) await p.getByRole('button', { name: 'Le garder' }).click()
        for (const p of phones) await expect(p.getByRole('button', { name: /50\/50 · 1/ })).toBeVisible()
        await expect.poll(async () => (await Promise.all(phones.map(p => p.getByText(/Indice pour la suite/).count()))).sort()).toEqual([0, 1])
        await phones[0].getByRole('button', { name: /50\/50 · 1/ }).click()
        await expect(phones[0].getByText('50/50 activé')).toBeVisible()
        await page.getByRole('button', { name: /Clore les jokers/ }).click()
        await expect(phones[0].getByTestId('quiz-choices-grid').getByRole('button')).toHaveCount(2)
        const wrong = next.choices.filter((c: { is_correct: boolean }) => !c.is_correct)
        await choice(phones[0], wrong[0].body).or(choice(phones[0], wrong[1].body))
          .or(choice(phones[0], wrong[2].body)).click()
        await expect(phones[0].getByText(/Réponse verrouillée/)).toBeVisible()
        await choice(phones[1], next.reveal_title).click()
        await expect(page.getByText('Révélation Musicale')).toBeVisible()
        for (const p of phones) await expect(p.getByText(/Ta célébration/)).toBeVisible()
        const [gold, silver] = await phones[0].getByText(/Ta célébration · #1/).isVisible() ? phones : [phones[1], phones[0]]
        await expect(gold.getByRole('button', { name: /Lunettes Deal with it/ })).toBeVisible()
        await gold.getByRole('button', { name: /Arroser le deuxième/ }).click()
        await silver.getByRole('button', { name: /Ouvrir le parapluie/ }).click()
        for (const p of phones) await expect(p.getByText(/Choix envoyé/)).toBeVisible()
        await expect(page.getByTestId('movement')).toBeVisible()
        await page.getByRole('button', { name: /Voir le Podium Final/ }).click()
        const stage = page.getByTestId('celebration-stage')
        await expect(stage).toHaveAttribute('data-theme', 'blind_mix')
        await expect(stage.getByRole('button', { name: /Effets/ })).toBeVisible()
        await expect(stage.locator('[data-figure="champagne"]')).toBeVisible()
        await expect(stage.locator('[data-figure="umbrella"]')).toBeVisible()
        if (process.env.PODIUM_CAPTURE) {
          await page.waitForTimeout(1850)
          await stage.screenshot({ path: process.env.PODIUM_CAPTURE })
        }
        await silver.getByRole('button', { name: 'Bravo !' }).click()
        await expect(stage.getByTestId('reaction')).toHaveText(/👏/)
        await gold.getByRole('button', { name: 'Trop facile 😎' }).click()
        await expect(stage.getByTestId('podium-sign')).toContainText('Trop facile')
        await silver.getByRole('button', { name: 'C’était truqué !' }).click()
        await expect(stage.getByTestId('podium-sign')).toHaveCount(2)
        await gold.getByRole('button', { name: 'Trop facile 😎' }).click()
        await expect(stage.getByTestId('podium-sign')).toHaveCount(1)
        await gold.getByRole('button', { name: 'Corne de brume' }).click()
        await expect(stage.getByTestId('reaction').last()).toHaveText(/🎺/)
      } else {
        expect(scores!.every(s => s.score > 1000 && s.score <= 1025)).toBe(true)
      }
    } finally {
      await Promise.all(phones.map(p => p.close()))
      await db.from('quiz_sets').delete().eq('id', setId).eq('avatar_theme', 'blind_mix')
    }
  })
}
