import { openStudio } from './studio'
import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'
import pack from '../../packs/love-actually-warmup.json'

loadEnvConfig(process.cwd())
const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY!,
)

test('Jokers live · bouclier à l’aveugle, renvoi, pari et 50/50 sur le Warm-Up', async ({
  browser,
  page,
  context,
  baseURL,
}) => {
  await openStudio(context, baseURL)
  await page.goto('/host/dashboard')
  const card = page
    .locator('div')
    .filter({ hasText: pack.name })
    .filter({ has: page.getByRole('button', { name: /Jokers/ }) })
    .last()
  const popup = context.waitForEvent('page')
  await card.getByRole('button', { name: /Jokers/ }).click()
  const host = await popup
  await host.waitForURL(/host\/game\//)
  const id = host.url().split('/').pop()!
  const phones: Page[] = []
  const join = async (name: string, avatar: string) => {
    const phone = await browser.newPage({
      viewport: { width: 375, height: 720 },
    })
    phones.push(phone)
    await phone.goto('/game/' + id)
    await phone
      .locator('button')
      .filter({ has: phone.getByAltText(avatar, { exact: true }) })
      .click()
    await phone.getByPlaceholder(/^Ex:/).fill(name)
    await phone.getByRole('button', { name: /Rejoindre en tant que/ }).click()
    await expect(
      phone.getByRole('button', { name: /Changer de personnage/ }),
    ).toBeVisible()
    return phone
  }
  const pick = (p: Page, index: number, correct = true) =>
    p.getByRole('button', {
      name: pack.questions[index].choices.find((c) => c.is_correct === correct)!
        .body,
      exact: true,
    })
  const shield = (p: Page) => p.getByRole('button', { name: 'Jouer mon bouclier' })
  const keep = (p: Page) => p.getByRole('button', { name: 'Le garder' })
  const advance = () =>
    host.getByRole('button', { name: /Clore les jokers/ }).click()
  try {
    expect(
      (
        await db
          .from('quiz_games')
          .select('is_training,play_mode')
          .eq('id', id)
          .single()
      ).data,
    ).toEqual({ is_training: true, play_mode: 'live' })
    // Vérifier la page dédiée des règles (/jokers, D119)
    const rulesPage = await browser.newPage()
    await rulesPage.goto('/jokers')
    await expect(rulesPage.getByRole('heading', { name: /Mario Kart/ })).toBeVisible()
    await expect(rulesPage.getByRole('heading', { name: 'Fusée (Blocage 5 s)' })).toBeVisible()
    await expect(rulesPage.getByRole('heading', { name: 'Sablier (8 s)' })).toBeVisible()
    await expect(rulesPage.getByRole('heading', { name: 'Peau de banane' })).toBeVisible()
    await expect(rulesPage.getByRole('heading', { name: 'Champi 2e chance' })).toBeVisible()
    await expect(rulesPage.getByRole('heading', { name: /Cumul des attaques/ })).toBeVisible()
    await expect(rulesPage.getByText(/Onde de choc/)).toHaveCount(0)
    await rulesPage.close()

    await host.getByRole('button', { name: /Règles des jokers/ }).click()
    await expect(host.getByRole('dialog')).toContainText('5 secondes')
    await expect(host.getByRole('dialog')).not.toContainText('Onde de choc')
    await host.getByRole('button', { name: /Retour au salon/ }).click()
    const a = await join('Alice', 'Natalie')
    const b = await join('Bob', 'Sam')
    await host.getByRole('button', { name: /Démarrer la partie \(2\)/ }).click()
    await pick(a, 0).click()
    await pick(b, 0, false).click()
    await expect(a.getByText(/Seule bonne réponse/)).toBeVisible()
    await expect(a.getByText(/Plus rapide ! Bonus gagné/)).toBeVisible()
    await expect(host.getByText(/Plus rapide : Alice gagne/)).toBeVisible()
    await expect(host.getByText('Le mariage')).toBeVisible()
    await expect(shield(b)).toBeVisible()
    await expect(a.getByRole('button', { name: /50\/50/ })).toHaveCount(0)
    await keep(a).click()
    await expect(a.getByRole('button', { name: /50\/50 · 2/ })).toBeEnabled()
    await a.reload()
    await expect(a.getByText('🛡️ Bouclier gardé')).toBeVisible()
    await expect(shield(a)).toHaveCount(0)
    await a.getByLabel('Adversaire').selectOption({ label: 'Bob' })
    await a.getByRole('button', { name: /Bloquer/ }).click()
    await expect(host.getByText('1 / 2 prêts')).toBeVisible()
    await expect(host.getByText(/Alice 🎯 → Bob/)).toHaveCount(0)
    await expect(b.getByText(/Sale coup reçu|t’envoie/)).toHaveCount(0)
    await shield(b).click()
    await expect(b.getByText(/Bouclier joué/)).toBeVisible()
    await expect(b.getByText(/Bouclier réussi/)).toHaveCount(0)
    await expect(a.getByText(/Bouclier adverse/)).toHaveCount(0)
    await expect(host.getByText('1 / 2 prêts')).toBeVisible()
    await b.getByRole('button', { name: 'Passer' }).click()
    await expect(host.getByText('2 / 2 prêts')).toBeVisible()
    await advance()
    await expect(b.getByText(/Bouclier réussi ! Renvoi à Alice/)).toBeVisible()
    await expect(a.getByText(/Bob a renvoyé ton coup/)).toBeVisible()
    await expect(pick(a, 1)).toBeVisible({ timeout: 15000 })
    await expect(pick(a, 1)).toBeDisabled()
    await pick(b, 1).click()
    await pick(a, 1).click()
    await keep(a).click()
    await expect(shield(b)).toHaveCount(0)
    await a.getByRole('button', { name: /Pari ×1,5/ }).click()
    await b.getByRole('button', { name: /50\/50/ }).click()
    await expect(host.getByText('2 / 2 prêts')).toBeVisible()
    await advance()
    await pick(a, 2).click()
    await expect(
      b.getByTestId('quiz-choices-grid').getByRole('button'),
    ).toHaveCount(2)
    await pick(b, 2).click()
    await expect(a.getByText(/Exact ! \+20\d\d pts/)).toBeVisible()
    await keep(a).click()
    await expect(a.getByRole('button', { name: /Pari ×1,5/ })).toBeDisabled()
    await expect(a.getByRole('button', { name: /Bloquer 5 s/ })).toHaveCount(0)
    await expect(b.getByRole('button', { name: /50\/50/ })).toBeDisabled()
    await expect(b.getByRole('button', { name: /Onde de choc/ })).toHaveCount(0)
    await expect(a.getByRole('button', { name: /Onde de choc/ })).toHaveCount(0)
    await expect(
      b.getByLabel('Adversaire').locator('option').last(),
    ).toHaveText('👑 Alice')
    await b.getByRole('button', { name: /Pari ×1,5/ }).click()
    await expect(b.getByText(/Pari engagé/)).toBeVisible()
    await advance()
    await pick(b, 3, false).click()
    await host.getByRole('button', { name: /Révéler maintenant/ }).click()
    await expect(b.getByText(/Pari perdu/)).toBeVisible()
    await shield(a).click()
    await a.getByRole('button', { name: /50\/50/ }).click()
    await expect(a.getByText(/50\/50 activé/)).toBeVisible()
    await b.reload()
    await expect(b.getByRole('button', { name: /Pari ×1,5/ })).toBeDisabled()
    await b.getByLabel('Adversaire').selectOption({ label: '👑 Alice' })
    await b.getByRole('button', { name: /Bloquer 5 s/ }).click()
    await expect(host.getByText('2 / 2 prêts')).toBeVisible()
    await expect(host.getByText(/Bob 🎯 → Alice/)).toHaveCount(0)
    await expect(a.getByText(/Bouclier réussi/)).toHaveCount(0)
    await advance()
    await expect(a.getByText(/Bouclier réussi ! Renvoi à Bob/)).toBeVisible()
    await expect(pick(b, 4)).toBeVisible()
    await expect(pick(b, 4)).toBeDisabled()
    await expect(
      a.getByTestId('quiz-choices-grid').getByRole('button'),
    ).toHaveCount(2)
    await pick(a, 4).click()
    await pick(b, 4).click()
    await expect(
      host.getByRole('button', { name: /Voir le Podium/ }),
    ).toBeVisible()
    await expect(a.getByText('Prochaine manche')).toHaveCount(0)
    await expect(a.getByText(/Plus rapide ! Bonus gagné/)).toHaveCount(0)
    await host.getByRole('button', { name: /Voir le Podium/ }).click()
    await host.getByRole('button', { name: /Rejouer ce Pack/ }).click()
    await expect(pick(a, 0)).toBeEnabled()
    await pick(a, 0).click()
    await pick(b, 0).click()
    await shield(a).click()
    await expect(a.getByRole('button', { name: /Pari ×1,5/ })).toBeEnabled()
    await expect(a.getByLabel('Adversaire')).toBeVisible()
    await expect(a.getByRole('button', { name: /50\/50 · 1/ })).toBeEnabled()
    // Alice joue à vide, Bob ne fait aucun choix avant la clôture.
    await a.getByRole('button', { name: 'Passer' }).click()
    await expect(host.getByText('1 / 2 prêts')).toBeVisible()
    await advance()
    await expect(a.getByText(/Bouclier joué dans le vide/)).toBeVisible()
    await pick(a, 1).click()
    await pick(b, 1).click()
    await expect(shield(b)).toBeVisible()
    await expect(a.getByText('Bouclier déjà utilisé')).toBeVisible()
    await expect(shield(a)).toHaveCount(0)
  } finally {
    await Promise.all(phones.map((p) => p.close()))
    await host.close()
    await db.from('quiz_games').delete().eq('id', id).eq('is_training', true)
  }
})
