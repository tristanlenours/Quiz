import { test, expect } from '@playwright/test'
import { openStudio } from './studio'
import { normalizePackTitleForSort } from '../../src/packSort'

test('favoris API : refus sans accès Studio et validation du format (D137, D165)', async ({
  request,
  context,
  baseURL,
}) => {
  expect((await request.get('/api/studio/favorites')).status()).toBe(401)
  expect(
    (
      await request.put('/api/studio/favorites', {
        data: { favoriteIds: [] },
      })
    ).status()
  ).toBe(401)

  await openStudio(context, baseURL)
  expect(
    (
      await context.request.put('/api/studio/favorites', {
        data: { favoriteIds: ['not-a-uuid'] },
      })
    ).status()
  ).toBe(400)
})

test('Studio : tri chronologique / alphabétique et favoris persistés en premier (D165)', async ({
  page,
  context,
  baseURL,
}) => {
  await openStudio(context, baseURL)

  // Sauvegarder l'état initial des favoris pour le restaurer en fin de test
  const initialRes = await context.request.get('/api/studio/favorites')
  expect(initialRes.ok()).toBe(true)
  const initialFavorites: string[] = (await initialRes.json()).favoriteIds ?? []

  try {
    // Repartir d'une liste vide pour tester le tri pur puis l'épinglage en favoris
    const clearRes = await context.request.put('/api/studio/favorites', {
      data: { favoriteIds: [] },
    })
    expect(clearRes.ok()).toBe(true)

    await page.goto('/host/dashboard')
    const cards = page.locator('[data-testid="pack-card"]')
    await expect(cards.first()).toBeVisible({ timeout: 20_000 })
    const count = await cards.count()
    expect(count).toBeGreaterThanOrEqual(4)

    const getCardIds = () =>
      cards.evaluateAll((els) =>
        els.map((el) => el.getAttribute('data-pack-id') || '')
      )
    const getCardTitles = () =>
      cards.evaluateAll((els) =>
        els.map((el) => el.querySelector('h2')?.textContent?.trim() || '')
      )

    // 1. Par défaut : chronologique décroissant (plus récents)
    await expect(page.getByTestId('sort-chrono_desc')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    const chronoDescIds = await getCardIds()

    // 2. Chronologique croissant : ordre inversé
    await page.getByTestId('sort-chrono_asc').click()
    await expect(page.getByTestId('sort-chrono_asc')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    const chronoAscIds = await getCardIds()
    expect(chronoAscIds[0]).toBe(chronoDescIds[chronoDescIds.length - 1])
    expect(chronoAscIds[chronoAscIds.length - 1]).toBe(chronoDescIds[0])

    // 3. Alphabétique A -> Z (sans emojis de tête, numérique)
    await page.getByTestId('sort-alpha_asc').click()
    const alphaAscTitles = await getCardTitles()
    const frCollator = new Intl.Collator('fr', {
      sensitivity: 'base',
      numeric: true,
    })
    for (let i = 1; i < alphaAscTitles.length; i++) {
      const prev = normalizePackTitleForSort(alphaAscTitles[i - 1])
      const curr = normalizePackTitleForSort(alphaAscTitles[i])
      expect(
        frCollator.compare(prev, curr),
        `"${prev}" doit précéder "${curr}" en A → Z`
      ).toBeLessThanOrEqual(0)
    }

    // 4. Alphabétique Z -> A
    await page.getByTestId('sort-alpha_desc').click()
    const alphaDescTitles = await getCardTitles()
    expect(alphaDescTitles[0]).toBe(alphaAscTitles[alphaAscTitles.length - 1])

    // 5. Épingler Quiz 2027 et Rétro 2026 en favoris -> passent immédiatement en tête
    await page.getByTestId('sort-alpha_asc').click()
    const quiz2027 = cards
      .filter({ has: page.locator('h2', { hasText: /Quiz 2027/ }) })
      .first()
    const retro2026 = cards
      .filter({ has: page.locator('h2', { hasText: /^Rétro 2026$/ }) })
      .first()
    await expect(quiz2027).toBeVisible()
    await expect(retro2026).toBeVisible()

    const put1 = page.waitForResponse(
      (r) =>
        r.url().includes('/api/studio/favorites') &&
        r.request().method() === 'PUT'
    )
    await quiz2027.getByTestId('favorite-toggle').click()
    expect((await put1).ok()).toBe(true)

    const put2 = page.waitForResponse(
      (r) =>
        r.url().includes('/api/studio/favorites') &&
        r.request().method() === 'PUT'
    )
    await retro2026.getByTestId('favorite-toggle').click()
    expect((await put2).ok()).toBe(true)

    await expect(page.getByTestId('favorites-count-badge')).toContainText(
      '2 favoris en premier'
    )

    // En A -> Z : Quiz 2027 puis Rétro 2026 en tout premier
    const topTwoAlpha = (await getCardTitles()).slice(0, 2)
    expect(topTwoAlpha[0]).toContain('Quiz 2027')
    expect(topTwoAlpha[1]).toContain('Rétro 2026')

    // En Z -> A : toujours en tête, mais Rétro 2026 avant Quiz 2027
    await page.getByTestId('sort-alpha_desc').click()
    const topTwoAlphaDesc = (await getCardTitles()).slice(0, 2)
    expect(topTwoAlphaDesc[0]).toContain('Rétro 2026')
    expect(topTwoAlphaDesc[1]).toContain('Quiz 2027')

    // 6. Rechargement complet : le tri et les favoris restent persistés
    await page.reload()
    await expect(cards.first()).toBeVisible({ timeout: 20_000 })
    await expect(page.getByTestId('sort-alpha_desc')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    await expect(page.getByTestId('favorites-count-badge')).toContainText(
      '2 favoris en premier'
    )
    const afterReloadTopTwo = (await getCardTitles()).slice(0, 2)
    expect(afterReloadTopTwo[0]).toContain('Rétro 2026')
    expect(afterReloadTopTwo[1]).toContain('Quiz 2027')
  } finally {
    await context.request.put('/api/studio/favorites', {
      data: { favoriteIds: initialFavorites },
    })
  }
})
