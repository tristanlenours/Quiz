import { openStudio } from './studio'
import { test, expect, devices } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'
import { GROOVE_SEQUENCE_MARKER } from '../../src/groove'

/**
 * Test E2E navigateur de « 🕺 Downing Street Groove » (D71) :
 * 1 Écran Hôte TV (/host/groove/[id]) + 2 Manettes mobiles (/groove/[id])
 * avec redirection PIN depuis l'accueil (/), avatars exclusifs Love Actually,
 * prénom obligatoire gardé en cookie (D72), course en temps réel et podium + trophées.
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

test('Downing Street Groove E2E : 1 TV + 2 manettes mobiles (salon, redirection PIN, course, podium)', async ({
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
      current_question_sequence: GROOVE_SEQUENCE_MARKER,
      is_training: true,
    })
    .select()
    .single()
  expect(gErr).toBeNull()

  let nextGameId: string | null = null
  const tvContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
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

    // 1. Ouvrir la TV sur /host/groove/[id]
    await tvPage.goto(`/host/groove/${game!.id}`)
    await expect(
      tvPage.getByRole('heading', { name: /Downing Street Groove/i })
    ).toBeVisible()
    await expect(tvPage.getByText(pinCode)).toBeVisible()

    // 2. Joueur 1 rejoint via le code PIN sur l'accueil `/` -> redirigé vers /groove/[id]
    await p1Page.goto('/')
    await p1Page.getByPlaceholder(/Code PIN/i).fill(pinCode)
    await p1Page.getByRole('button', { name: /Entrer dans le salon/i }).click()
    await expect(p1Page).toHaveURL(new RegExp(`/groove/${game!.id}$`))

    // Choisir l'avatar du Premier Ministre (David)
    await p1Page
      .locator('form button')
      .filter({ has: p1Page.locator('img[alt="Le Premier Ministre"]') })
      .click()
    // Sans prénom, impossible de rejoindre (D72)
    const p1Join = p1Page.getByRole('button', { name: /Écris ton prénom ou pseudo/ })
    await expect(p1Join).toBeDisabled()
    await p1Page.getByPlaceholder(/^Ex:/).fill('   ')
    await expect(p1Join).toBeDisabled()
    await p1Page.getByPlaceholder(/^Ex:/).fill('Hugh')
    await p1Page.getByRole('button', { name: /Rejoindre en tant que Hugh/ }).click()
    await expect(p1Page.getByRole('heading', { name: 'Hugh', exact: true })).toBeVisible()
    const nameCookie = (await p1Context.cookies()).find((c) => c.name === 'quiz_player_name')
    expect(nameCookie?.value, 'Prénom gardé en cookie').toBe('Hugh')

    // 3. Joueur 2 rejoint directement via l'URL QR Code /groove/[id] et choisit Natalie
    await p2Page.goto(`/groove/${game!.id}`)
    await p2Page
      .locator('form button')
      .filter({ has: p2Page.locator('img[alt="Natalie"]') })
      .click()
    await p2Page.getByPlaceholder(/^Ex:/).fill('Martine')
    await p2Page.getByRole('button', { name: /Rejoindre en tant que Martine/ }).click()
    await expect(p2Page.getByRole('heading', { name: 'Martine', exact: true })).toBeVisible()

    // 4. Vérifier que les 2 joueurs apparaissent sur la TV et lancer la course
    const startBtn = tvPage.getByRole('button', {
      name: /Lancer la course \(2 joueurs\)/i,
    })
    await expect(startBtn).toBeEnabled({ timeout: 10_000 })
    await startBtn.click()

    // 5. Attendre la fin du décompte 3, 2, 1 et le passage en course (`racing`)
    const leftBtn1 = p1Page.getByTestId('groove-btn-left')
    const rightBtn1 = p1Page.getByTestId('groove-btn-right')
    await expect(leftBtn1).toBeEnabled({ timeout: 10_000 })

    // 6. Joueur 1 alterne GAUCHE / DROITE quand la porte est en mode `dancing`
    for (let i = 0; i < 12; i++) {
      const doorState = await tvPage
        .getByTestId('groove-door-banner')
        .getAttribute('data-door-state')
      if (doorState === 'dancing') {
        if (i % 2 === 0) {
          await leftBtn1.click()
        } else {
          await rightBtn1.click()
        }
      }
      await p1Page.waitForTimeout(160)
    }

    // Joueur 2 fait quelques pas aussi (espacés pour respecter le plafond anti-spam D90)
    await p2Page.getByTestId('groove-btn-left').click()
    await p2Page.waitForTimeout(180)
    await p2Page.getByTestId('groove-btn-right').click()

    // 7. Terminer la course et vérifier le Podium & les Trophées sur TV et Manette
    await tvPage.getByRole('button', { name: /🏁 Terminer/i }).click()

    await expect(
      tvPage.getByRole('heading', { name: /Le Podium du Déhanché Ministériel/i })
    ).toBeVisible()
    await expect(
      tvPage.getByText(/Le Rapport du Chef de Cabinet/i)
    ).toBeVisible()
    await expect(
      tvPage.getByText(/Roi du Déhanché Ministériel/i)
    ).toBeVisible()

    await expect(
      p1Page.getByText(/Course Terminée • 10 Downing Street/i)
    ).toBeVisible({ timeout: 10_000 })
    await expect(p1Page.getByText(/1re Place/i)).toBeVisible()

    // 7 bis. Basculer sur la variante « Téléphone en poche » depuis le podium, revenir au salon et rejouer (D89)
    await tvPage.getByTestId('podium-mode-pocket').click()
    await tvPage.getByRole('button', { name: /Retour au salon/i }).click()
    await expect(tvPage.getByTestId('groove-mode-pocket')).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Joueur 1 active le capteur en salon et simule un déhanché de test via `devicemotion`
    await expect(p1Page.getByTestId('pocket-lobby-panel')).toBeVisible({
      timeout: 10_000,
    })
    await p1Page.getByTestId('enable-pocket-sensor-btn').click()
    await p1Page.evaluate(async () => {
      const fire = (ax: number) => {
        const ev = new Event('devicemotion') as DeviceMotionEvent & {
          acceleration: { x: number; y: number; z: number }
          accelerationIncludingGravity: { x: number; y: number; z: number }
        }
        Object.defineProperty(ev, 'acceleration', {
          value: { x: ax, y: 0, z: 0 },
        })
        Object.defineProperty(ev, 'accelerationIncludingGravity', {
          value: { x: ax, y: 9.81, z: 0 },
        })
        window.dispatchEvent(ev)
      }
      // Laisser le capteur mesurer la gravité au repos et échantillonner
      // chaque crête puis sa décroissance, comme un téléphone à 25 Hz.
      for (const x of [0, 0, 6.5, 6.5, 0, 0, 0, 0, -6.5, -6.5, 0, 0]) {
        fire(x)
        await new Promise((r) => setTimeout(r, 40))
      }
    })
    await expect(p1Page.getByTestId('pocket-sensor-ready')).toBeVisible({
      timeout: 10_000,
    })
    await expect(p1Page.getByTestId('pocket-test-steps')).toContainText(
      /[1-9]\d* pas test/
    )
    await expect(tvPage.getByText(/Capteur prêt/i)).toBeVisible({
      timeout: 10_000,
    })

    // Joueur 2 sans événement capteur -> message d'erreur clair et AUCUN secours pouces (mode homogène D90)
    await expect(p2Page.getByTestId('pocket-lobby-panel')).toBeVisible({
      timeout: 10_000,
    })
    await p2Page.getByTestId('enable-pocket-sensor-btn').click()
    await expect(p2Page.getByTestId('pocket-sensor-error')).toBeVisible({
      timeout: 5_000,
    })
    await expect(p2Page.getByTestId('pocket-fallback-thumbs-btn')).toHaveCount(0)

    // Joueur 2 réessaie et active son capteur de déhanché (tout le monde joue en poche)
    await p2Page.getByTestId('enable-pocket-sensor-btn').click()
    await p2Page.evaluate(async () => {
      const fire = (ax: number) => {
        const ev = new Event('devicemotion')
        Object.defineProperty(ev, 'acceleration', {
          value: { x: ax, y: 0, z: 0 },
        })
        Object.defineProperty(ev, 'accelerationIncludingGravity', {
          value: { x: ax, y: 9.81, z: 0 },
        })
        window.dispatchEvent(ev)
      }
      fire(6.5)
      await new Promise((r) => setTimeout(r, 80))
      fire(0)
    })
    await expect(p2Page.getByTestId('pocket-sensor-ready')).toBeVisible({
      timeout: 10_000,
    })

    // Lancer la course en poche (décompte 5 s), puis déhancher J1 et J2 en poche
    await tvPage
      .getByRole('button', { name: /Lancer la course \(2 joueurs\)/i })
      .click()
    await expect(p1Page.getByTestId('pocket-motion-pad')).toBeVisible({
      timeout: 10_000,
    })
    await expect(p2Page.getByTestId('pocket-motion-pad')).toBeVisible({
      timeout: 10_000,
    })
    // Attendre la fin du décompte de 5 s et l'entrée en `racing`
    await expect(tvPage.getByTestId('groove-door-banner')).toBeVisible()
    await expect(p1Page.getByText(/DANSE À FOND/i)).toBeVisible({
      timeout: 12_000,
    })

    // J1 et J2 se déhanchent de droite à gauche (téléphone en poche) pendant `dancing`
    const swayBoth = async (page: typeof p1Page, val: number) => {
      await page.evaluate(async (xVal) => {
        const fire = (x: number) => {
          const ev = new Event('devicemotion')
          Object.defineProperty(ev, 'acceleration', {
            value: { x, y: 0, z: 0 },
          })
          Object.defineProperty(ev, 'accelerationIncludingGravity', {
            value: { x, y: 9.81, z: 0 },
          })
          window.dispatchEvent(ev)
        }
        fire(xVal)
        await new Promise((r) => setTimeout(r, 70))
        fire(0)
        await new Promise((r) => setTimeout(r, 70))
        fire(0)
      }, val)
    }

    for (let i = 0; i < 6; i++) {
      const doorState = await tvPage
        .getByTestId('groove-door-banner')
        .getAttribute('data-door-state')
      if (doorState === 'dancing') {
        const ax = i % 2 === 0 ? 7.0 : -7.0
        await swayBoth(p1Page, ax)
        if (i < 3) await swayBoth(p2Page, ax)
      }
      await p1Page.waitForTimeout(160)
    }

    // Vérifier que les deux joueurs ont avancé sur la piste TV
    await expect(async () => {
      const lanes = await tvPage
        .locator('[data-testid^="racer-lane-"]')
        .evaluateAll((els) =>
          els.map((el) => Number(el.getAttribute('data-distance') || '0'))
        )
      expect(lanes.filter((d) => d > 0).length).toBeGreaterThanOrEqual(2)
    }).toPass({ timeout: 5_000 })

    // Terminer la course en poche et vérifier le trophée « Hanches Supersoniques »
    await tvPage.getByRole('button', { name: /🏁 Terminer/i }).click()
    await expect(tvPage.getByText(/Hanches Supersoniques/i)).toBeVisible({
      timeout: 10_000,
    })

    // 8. On enchaîne sur un quiz live : le prénom est déjà rempli (cookie, D72)
    const { data: quizGame, error: qErr } = await db
      .from('quiz_games')
      .insert({ quiz_set_id: warmup!.id, is_training: true })
      .select()
      .single()
    expect(qErr).toBeNull()
    nextGameId = quizGame!.id
    const nextPage = await p1Context.newPage()
    await nextPage.goto(`/game/${nextGameId}`)
    await expect(nextPage.getByPlaceholder(/^Ex:/)).toHaveValue('Hugh', { timeout: 15_000 })
    await expect(nextPage.getByRole('button', { name: /Rejoindre en tant que Hugh/ })).toBeVisible()

    // 9. Le lien quiz d'un salon Groove renvoie vers la manette du mini-jeu
    await nextPage.goto(`/game/${game!.id}`)
    await expect(nextPage).toHaveURL(new RegExp(`/groove/${game!.id}$`), { timeout: 15_000 })
  } finally {
    await p1Context.close()
    await p2Context.close()
    await tvContext.close()
    await db.from('quiz_games').delete().eq('id', game!.id)
    if (nextGameId) await db.from('quiz_games').delete().eq('id', nextGameId)
  }
})
