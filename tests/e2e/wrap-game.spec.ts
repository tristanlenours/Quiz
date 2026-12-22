import { openStudio } from './studio'
import { test, expect, devices } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { WRAP_SEQUENCE_MARKER } from '../../src/wrap'

/**
 * Test E2E navigateur de « 🎁 L'Emballage de trop » (D100) :
 * 1 Écran Hôte TV (/host/wrap/[id]) + 2 Manettes mobiles (/wrap/[id])
 * avec redirection PIN depuis l'accueil (/), avatars exclusifs Love Actually,
 * prénom obligatoire gardé en cookie (D72), scène Selfridges, fuite en temps réel,
 * verdict de manche et Grand Podium + Trophées.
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
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '',
)

test('L’Emballage de trop E2E : 1 TV + 2 manettes mobiles (salon, redirection PIN, fuite, podium)', async ({
  browser,
  baseURL,
}) => {
  const { data: warmup, error: wErr } = await db
    .from('quiz_sets')
    .select('id')
    .ilike('name', '%Love Actually — Le Warm-Up%')
    .single()
  expect(wErr).toBeNull()

  const pinCode = String(Math.floor(100000 + Math.random() * 900000))
  const { data: game, error: gErr } = await db
    .from('quiz_games')
    .insert({
      quiz_set_id: warmup!.id,
      pin_code: pinCode,
      current_question_sequence: WRAP_SEQUENCE_MARKER,
      is_training: true,
    })
    .select()
    .single()
  expect(gErr).toBeNull()

  const tvContext = await browser.newContext({
    viewport: { width: 1368, height: 912 },
    locale: 'fr-FR',
  })
  const { defaultBrowserType: _ignored, ...pixel } = devices['Pixel 7']
  const p1Context = await browser.newContext({ ...pixel, locale: 'fr-FR' })
  const p2Context = await browser.newContext({ ...pixel, locale: 'fr-FR' })

  try {
    await openStudio(tvContext, baseURL)
    const tvPage = await tvContext.newPage()
    const p1Page = await p1Context.newPage()
    const p2Page = await p2Context.newPage()

    // 1. Ouvrir la TV sur /host/wrap/[id]
    await tvPage.goto(`/host/wrap/${game!.id}`)
    await expect(
      tvPage.getByRole('heading', { name: /L’Emballage de trop/i }),
    ).toBeVisible()
    await expect(tvPage.getByText(pinCode)).toBeVisible()

    // 2. Joueur 1 rejoint via le code PIN sur l'accueil `/` -> redirigé vers /wrap/[id]
    await p1Page.goto('/')
    await p1Page.getByPlaceholder(/Code PIN/i).fill(pinCode)
    await p1Page.getByRole('button', { name: /Entrer dans le salon/i }).click()
    await expect(p1Page).toHaveURL(new RegExp(`/wrap/${game!.id}$`))

    // Choisir Harry + saisir prénom obligatoire (D72)
    await p1Page
      .locator('form button')
      .filter({ has: p1Page.locator('img[alt="Harry"]') })
      .click()
    const p1Join = p1Page.getByRole('button', {
      name: /Écris ton prénom ou pseudo/,
    })
    await expect(p1Join).toBeDisabled()
    await p1Page.getByPlaceholder(/^Ex:/).fill('Alan')
    await p1Page.getByRole('button', { name: /Rejoindre en tant que Alan/ }).click()
    await expect(
      p1Page.getByRole('heading', { name: 'Alan', exact: true }),
    ).toBeVisible()
    const nameCookie = (await p1Context.cookies()).find(
      (c) => c.name === 'quiz_player_name',
    )
    expect(nameCookie?.value).toBe('Alan')

    // 3. Joueur 2 rejoint directement via l'URL QR Code /wrap/[id] et choisit Rufus
    await p2Page.goto(`/wrap/${game!.id}`)
    await p2Page
      .locator('form button')
      .filter({ has: p2Page.locator('img[alt^="Rufus"]') })
      .click()
    await p2Page.getByPlaceholder(/^Ex:/).fill('Rowan')
    await p2Page.getByRole('button', { name: /Rejoindre en tant que Rowan/ }).click()
    await expect(
      p2Page.getByRole('heading', { name: 'Rowan', exact: true }),
    ).toBeVisible()

    // 4. Lancer la partie depuis la TV
    const startBtn = tvPage.getByRole('button', {
      name: /Lancer la partie \(2 joueurs\)/i,
    })
    await expect(startBtn).toBeEnabled({ timeout: 10_000 })
    await startBtn.click()

    // 5. Attendre la fin du décompte et l'apparition de la scène Selfridges + radar Karen + bouton Fuir
    await expect(tvPage.getByTestId('selfridges-scene')).toBeVisible({
      timeout: 10_000,
    })
    await expect(tvPage.getByTestId('wrap-karen-radar')).toBeVisible()
    const fleeBtn1 = p1Page.getByTestId('wrap-flee-btn')
    const fleeBtn2 = p2Page.getByTestId('wrap-flee-btn')
    await expect(fleeBtn1).toBeEnabled({ timeout: 10_000 })
    await expect(fleeBtn2).toBeEnabled({ timeout: 10_000 })

    // 6. Joueur 1 fuit immédiatement, Joueur 2 fuit juste après (les 2 sécurisent leurs points)
    await fleeBtn1.click()
    await expect(p1Page.getByTestId('wrap-player-fled')).toBeVisible({
      timeout: 5_000,
    })
    await p2Page.waitForTimeout(300)
    await fleeBtn2.click()
    await expect(p2Page.getByTestId('wrap-player-fled')).toBeVisible({
      timeout: 5_000,
    })

    // Vérifier que les deux joueurs apparaissent comme sortis en sécurité sur la TV
    await expect(
      tvPage.locator('[data-testid^="wrap-player-"][data-status="fled"]'),
    ).toHaveCount(2, { timeout: 5_000 })

    // Le bandeau de fin de manche anticipée apparaît
    await expect(tvPage.getByTestId('wrap-round-banner')).toBeVisible({
      timeout: 6_000,
    })

    // 7. Terminer la partie et vérifier le Grand Podium + Chronique + Trophées sur TV et Mobile
    await tvPage.getByRole('button', { name: /🏁 Terminer/i }).click()

    await expect(
      tvPage.getByRole('heading', {
        name: /Le Grand Podium de l’Emballage de trop/i,
      }),
    ).toBeVisible({ timeout: 10_000 })
    await expect(
      tvPage.getByText(/La Chronique du Comptoir Selfridges/i),
    ).toBeVisible()
    await expect(tvPage.getByText(/Maître du Paquet d’Or/i)).toBeVisible()

    await expect(
      p1Page.getByText(/Partie Terminée • Selfridges London/i),
    ).toBeVisible({ timeout: 10_000 })
  } finally {
    await tvContext.close()
    await p1Context.close()
    await p2Context.close()
    await db.from('quiz_games').delete().eq('id', game!.id)
  }
})
