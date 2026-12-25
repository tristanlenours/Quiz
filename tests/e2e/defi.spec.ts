import { test, expect, devices, type Browser } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { openStudio } from './studio'

/**
 * Mode Défi 1v1 sans TV (D150) :
 * - Création depuis le Studio (refusée sans accès Studio) ;
 * - 2 téléphones sans mot de passe sur le lien unique ;
 * - Verrou strict à 2 joueurs (3e téléphone bloqué à l'écran et côté API) ;
 * - Manches synchronisées en direct avec révélation auto dès 2 réponses ;
 * - Écran final 1v1 (Victoire / Défaite) + Revanche immédiate ;
 * - Nettoyage complet en base.
 */

for (const file of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), file)
  if (!fs.existsSync(envPath)) continue
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim()
  }
}

const db = createClient(
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || ''
)

async function mobileContext(browser: Browser) {
  const { defaultBrowserType: _ignored, ...pixel } = devices['Pixel 7']
  const context = await browser.newContext({ ...pixel, locale: 'fr-FR' })
  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  return { context, page, errors }
}

test('Mode Défi 1v1 : 2 téléphones synchronisés, verrou 3e joueur, résultat et revanche (D150)', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000)

  // 1. Création refusée sans accès Studio
  const anonCtx = await browser.newContext()
  const unauthRes = await anonCtx.request.post(new URL('/api/defi', baseURL).href, {
    data: { action: 'create', setId: '00000000-0000-0000-0000-000000000000' },
  })
  expect(unauthRes.status()).toBe(401)
  await anonCtx.close()

  // 2. Création d'un Défi 1v1 depuis le Studio sur un tirage Culture générale de 2 manches
  const studioCtx = await browser.newContext()
  await openStudio(studioCtx, baseURL)

  // Le mode oral en blind test doit être refusé en Défi
  const oralRes = await studioCtx.request.post(new URL('/api/blind-test', baseURL).href, {
    data: {
      defi: true,
      settings: { family: 'all', level: 'normal', scoring: 'oral', seconds: 20, count: 2, jokers: false },
    },
  })
  expect(oralRes.status()).toBe(400)

  const createRes = await studioCtx.request.post(new URL('/api/quiz-mix', baseURL).href, {
    data: {
      defi: true,
      settings: {
        kind: 'culture_mix',
        topics: ['history', 'geography'],
        level: 'normal',
        count: 2,
        seconds: 20,
        jokers: true, // doit être ignoré (sans joker en défi)
      },
    },
  })
  expect(createRes.ok()).toBe(true)
  const { id: gameId } = (await createRes.json()) as { id: string }
  await studioCtx.close()

  // Récupérer le setId et les réponses correctes en base pour piloter le duel
  const { data: gameRow } = await db
    .from('quiz_games')
    .select('id, quiz_set_id, play_mode, is_training')
    .eq('id', gameId)
    .single()
  expect(gameRow?.play_mode).toBe('solo')
  expect(gameRow?.is_training).toBe(true)

  const { data: questions } = await db
    .from('quiz_questions')
    .select('id, order, choices:quiz_choices(id, body, is_correct)')
    .eq('quiz_set_id', gameRow!.quiz_set_id)
    .order('order')
  expect(questions?.length).toBe(2)

  const p1 = await mobileContext(browser)
  const p2 = await mobileContext(browser)
  const p3 = await mobileContext(browser)

  try {
    const defiUrl = `${baseURL}/defi/${gameId}`

    // 3. Joueur 1 et Joueur 2 ouvrent le lien SANS mot de passe
    await Promise.all([p1.page.goto(defiUrl), p2.page.goto(defiUrl)])
    await expect(p1.page.getByTestId('defi-copy-link')).toBeVisible({ timeout: 15_000 })

    // Joueur 1 s'inscrit
    await p1.page.locator('#defi-nickname').fill('Alice')
    await p1.page.getByTestId('defi-join-btn').click()
    await expect(p1.page.getByText(/En attente de ton adversaire/)).toBeVisible({ timeout: 10_000 })

    // Joueur 2 voit Alice arriver dans le face-à-face, puis s'inscrit avec un personnage libre
    await expect(p2.page.getByTestId('defi-versus-bar')).toContainText('Alice', { timeout: 10_000 })
    await p2.page.locator('#defi-nickname').fill('Bob')
    await p2.page.getByTestId('defi-join-btn').click()

    // Les deux téléphones voient le bouton Lancer le défi
    await expect(p1.page.getByTestId('defi-start-btn')).toBeVisible({ timeout: 10_000 })
    await expect(p2.page.getByTestId('defi-start-btn')).toBeVisible({ timeout: 10_000 })

    // 4. Un 3e téléphone ouvrant le même lien est bloqué !
    await p3.page.goto(defiUrl)
    await expect(p3.page.getByTestId('defi-full-screen')).toBeVisible({ timeout: 10_000 })
    const p3Join = await p3.context.request.post(new URL('/api/defi', baseURL).href, {
      data: { action: 'join', gameId, nickname: 'Intrus', avatarId: 'david' },
    })
    expect(p3Join.status()).toBe(403)

    // 5. Lancer le défi : les 2 téléphones passent à la manche 1
    await p1.page.getByTestId('defi-start-btn').click()
    await expect(p1.page.getByTestId('defi-choices-grid')).toBeVisible({ timeout: 12_000 })
    await expect(p2.page.getByTestId('defi-choices-grid')).toBeVisible({ timeout: 12_000 })

    // Manche 1 : Alice répond juste, Bob répond faux -> révélation auto
    const q1 = questions![0] as unknown as { choices: { body: string; is_correct: boolean }[] }
    const q1Right = q1.choices.find((c) => c.is_correct)!.body
    const q1Wrong = q1.choices.find((c) => !c.is_correct)!.body

    await p1.page.getByTestId('defi-choices-grid').getByRole('button', { name: q1Right, exact: true }).click()
    await p2.page.getByTestId('defi-choices-grid').getByRole('button', { name: q1Wrong, exact: true }).click()

    await expect(p1.page.getByTestId('defi-reveal-panel')).toBeVisible({ timeout: 10_000 })
    await expect(p2.page.getByTestId('defi-reveal-panel')).toBeVisible({ timeout: 10_000 })
    await expect(p1.page.getByText(/Exact !/)).toBeVisible()
    await expect(p2.page.getByText(/Dommage !/)).toBeVisible()

    // Bob passe à la manche 2
    await p2.page.getByTestId('defi-next-btn').click()
    await expect(p1.page.getByTestId('defi-choices-grid')).toBeVisible({ timeout: 12_000 })
    await expect(p2.page.getByTestId('defi-choices-grid')).toBeVisible({ timeout: 12_000 })

    // Manche 2 : Alice répond juste, Bob répond faux -> révélation auto
    const q2 = questions![1] as unknown as { choices: { body: string; is_correct: boolean }[] }
    const q2Right = q2.choices.find((c) => c.is_correct)!.body
    const q2Wrong = q2.choices.find((c) => !c.is_correct)!.body

    await p1.page.getByTestId('defi-choices-grid').getByRole('button', { name: q2Right, exact: true }).click()
    await p2.page.getByTestId('defi-choices-grid').getByRole('button', { name: q2Wrong, exact: true }).click()

    await expect(p1.page.getByTestId('defi-reveal-panel')).toBeVisible({ timeout: 10_000 })
    await expect(p2.page.getByTestId('defi-reveal-panel')).toBeVisible({ timeout: 10_000 })

    // 6. Résultat final 1v1
    await p1.page.getByTestId('defi-next-btn').click()
    await expect(p1.page.getByTestId('defi-result-screen')).toBeVisible({ timeout: 10_000 })
    await expect(p2.page.getByTestId('defi-result-screen')).toBeVisible({ timeout: 10_000 })
    await expect(p1.page.getByTestId('defi-verdict')).toHaveText('Victoire !')
    await expect(p2.page.getByTestId('defi-verdict')).toHaveText('Défaite !')

    // 7. Revanche immédiate : les deux téléphones repartent en manche 1
    await p2.page.getByTestId('defi-rematch-btn').click()
    await expect(p1.page.getByText(/1\/2/)).toBeVisible({ timeout: 10_000 })
    await expect(p2.page.getByText(/1\/2/)).toBeVisible({ timeout: 10_000 })

    expect([...p1.errors, ...p2.errors, ...p3.errors]).toEqual([])
  } finally {
    await p1.context.close()
    await p2.context.close()
    await p3.context.close()
    await db.from('quiz_games').delete().eq('id', gameId)
    if (gameRow?.quiz_set_id) {
      await db.from('quiz_sets').delete().eq('id', gameRow.quiz_set_id).eq('avatar_theme', 'culture_mix')
    }
  }
})
