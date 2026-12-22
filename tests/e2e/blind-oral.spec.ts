import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'

loadEnvConfig(process.cwd())
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

test('Blind test oral · un arbitre, buzz simultané, refus, rebond et podium', async ({ browser, page }) => {
  const phones: Page[] = []
  const auth = await page.request.post('/api/host-auth', { data: { password: process.env.SITE_PASSWORD } })
  expect(auth.ok()).toBe(true)
  await page.addInitScript(() => sessionStorage.setItem('quiz_host_unlocked', '1'))
  await page.goto('/host/dashboard')
  await page.getByRole('button', { name: 'Configurer le blind test' }).click()
  const studio = page.locator('#blind-test')
  await studio.getByLabel('Questions').fill('2')
  await studio.getByLabel('Mode de score').selectOption('oral')
  await studio.getByRole('button', { name: /Lancer le blind test/ }).click()
  await page.waitForURL(/oral\/.+tv=1/)
  const path = new URL(page.url()).pathname
  const id = path.split('/').pop()!
  const { data: game } = await db.from('quiz_games').select('*').eq('id', id).single()
  const button = (p: Page, name: RegExp) => p.getByRole('button', { name })
  try {
    expect(game!.is_training).toBe(true)
    await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 })
    for (const name of ['Julie', 'Sam', 'Marc']) {
      const p = await browser.newPage({ viewport: { width: 375, height: 720 } })
      phones.push(p)
      if (name === 'Marc') {
        await p.goto('/')
        await p.locator('input').first().fill(game!.pin_code)
        await p.locator('button[type="submit"]').click()
      } else await p.goto(path)
      await p.getByLabel(/Prénom ou pseudo/).fill(name)
    }
    const [a, b, c] = phones
    const nominate = (p: Page, name: string) => p.request.post('/api/blind-test/oral', {
      data: { id, action: 'referee', name },
    })
    const requests = await Promise.all([nominate(a, 'Julie'), nominate(b, 'Sam')])
    expect(requests.map(r => r.status()).sort()).toEqual([200, 409])
    const [ref, other] = requests[0].ok() ? [a, b] : [b, a]
    await expect(button(ref, /Démarrer/)).toBeDisabled()
    await expect(button(other, /Arbitre/)).toBeDisabled()
    await Promise.all([other, c].map(p => button(p, /Joueur/).click()))
    await button(ref, /Démarrer.*2/).click()
    await expect(ref.getByText('Corrigé privé')).toBeVisible()
    await expect(page.locator('audio')).toHaveCount(1)
    for (const p of phones) await expect(p.locator('audio,video,img')).toHaveCount(0)
    const playerState = await (await c.request.post('/api/blind-test/oral', {
      data: { id, action: 'read' },
    })).json()
    expect(playerState.answer).toBeUndefined()
    expect(playerState.audio).toBeUndefined()
    for (const p of [other, c]) await expect(button(p, /Répondre/)).toBeEnabled()
    // Clic natif : le perdant peut voir son bouton désactivé avant son clic, sans que le test l'attende
    await Promise.all([other, c].map(p => button(p, /Répondre/).evaluate((b: HTMLButtonElement) => b.click())))
    await expect(page.getByRole('heading', { name: /a la main/ })).toBeVisible()
    const first = await page.getByRole('heading', { name: /Marc a la main/ }).isVisible() ? c : other
    const second = first === c ? other : c
    await expect(first.getByText('À toi de répondre !')).toBeVisible()
    await ref.reload()
    await expect(ref.getByText('Corrigé privé')).toBeVisible()
    await button(ref, /Refuser/).click()
    await expect(button(first, /Répondre/)).toBeDisabled()
    await button(second, /Répondre/).click()
    await button(ref, /Valider/).click()
    await expect(page.getByRole('heading', { name: /1 000 pts/ })).toBeVisible()
    await button(ref, /Extrait suivant/).click()
    await expect(button(first, /Répondre/)).toBeEnabled()
    await button(ref, /Passer sans point/).click()
    await expect(button(second, /Arroser le deuxième/)).toBeVisible()
    await button(ref, /Voir le podium/).click()
    await expect(page.getByTestId('celebration-stage').locator('[data-figure="standard"]')).toHaveCount(2)
    await expect(page.getByText(/Podium · 2/)).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveCount(2)
    await expect(page.getByRole('listitem').first()).toContainText('1000 pts')
    await expect(page.getByRole('listitem').last()).toContainText('0 pts')
  } finally {
    await Promise.all(phones.map(p => p.close()))
    await db.from('quiz_sets').delete().eq('id', game!.quiz_set_id).eq('avatar_theme', 'blind_mix')
  }
})
