import { test, expect, chromium, firefox, webkit, type BrowserType } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Test multi-moteurs de rendu de la Manette Quiz (D91) et de l'Écran Solo (D94) :
 * Vérifie sur Blink (Chromium / Chrome), WebKit (Safari iOS) et Gecko (Firefox)
 * et sur plusieurs tailles de téléphones (compact 360×640, iPhone SE 375×667,
 * grand mobile 412×915) que les 4 boutons de réponse :
 * - commencent juste sous la question / le média (pas tassés tout en bas),
 * - sont grands et lisibles (police >= 18 px, hauteur généreuse),
 * - ne débordent ni en bas ni horizontalement, et ne se chevauchent pas,
 * - enregistrent bien la réponse au clic.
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

const ENGINES: Array<{ name: string; engine: BrowserType }> = [
  { name: 'Chromium (Blink / Chrome)', engine: chromium },
  { name: 'WebKit (Safari iOS)', engine: webkit },
  { name: 'Firefox (Gecko)', engine: firefox },
]

const VIEWPORTS = [
  { label: 'Android Chrome compact', width: 360, height: 640, minBtnHeight: 88 },
  { label: 'iPhone SE', width: 375, height: 667, minBtnHeight: 92 },
  { label: 'Grand smartphone (Pixel 7)', width: 412, height: 915, minBtnHeight: 115 },
]

test('Manette quiz (D91) : réponses grandes et bien placées sur Blink, WebKit et Gecko', async ({
  baseURL,
}) => {
  const { data: warmup, error: wErr } = await db
    .from('quiz_sets')
    .select('id, questions:quiz_questions(id, order, is_disabled, choices:quiz_choices(id, body, is_correct))')
    .ilike('name', '%Love Actually — Le Warm-Up%')
    .single()
  expect(wErr).toBeNull()

  const activeQuestions = (warmup!.questions as Array<{
    id: string
    order: number
    is_disabled?: boolean
    choices: Array<{ id: string; body: string; is_correct: boolean }>
  }>)
    .filter((q) => !q.is_disabled)
    .sort((a, b) => a.order - b.order)
  expect(activeQuestions.length).toBeGreaterThan(0)
  const firstQuestion = activeQuestions[0]

  const pinCode = String(Math.floor(100000 + Math.random() * 900000))
  const { data: game, error: gErr } = await db
    .from('quiz_games')
    .insert({
      quiz_set_id: warmup!.id,
      pin_code: pinCode,
      phase: 'quiz',
      current_question_sequence: 0,
      is_answer_revealed: false,
      is_training: true,
    })
    .select()
    .single()
  expect(gErr).toBeNull()

  try {
    for (let eIdx = 0; eIdx < ENGINES.length; eIdx++) {
      const { name, engine } = ENGINES[eIdx]
      const browser = await engine.launch()

      try {
        const context = await browser.newContext({
          viewport: { width: VIEWPORTS[0].width, height: VIEWPORTS[0].height },
          locale: 'fr-FR',
        })
        const page = await context.newPage()
        const pageErrors: string[] = []
        page.on('pageerror', (err) => pageErrors.push(err.message))

        const clientSessionId = `layout_${eIdx}_${Date.now()}`
        const { data: participant, error: pErr } = await db
          .from('quiz_participants')
          .insert({
            game_id: game!.id,
            nickname: `[#${['david', 'natalie', 'sam'][eIdx]}]Test${eIdx}`,
            avatar_id: ['david', 'natalie', 'sam'][eIdx],
            client_session_id: clientSessionId,
          })
          .select()
          .single()
        expect(pErr, `Insertion participant ${name}`).toBeNull()

        await page.addInitScript((sid: string) => {
          window.localStorage.setItem('quiz_client_session_id', sid)
        }, clientSessionId)

        await page.goto(`${baseURL}/game/${game!.id}`)

        // Attendre l'apparition des 4 choix (après les 5 s de lecture)
        const grid = page.getByTestId('quiz-choices-grid')
        await expect(grid, `Grille des réponses visible sur ${name}`).toBeVisible({
          timeout: 12_000,
        })
        const buttons = grid.locator('button')
        await expect(buttons).toHaveCount(4)

        for (const vp of VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height })
          await page.waitForTimeout(80)

          const metrics = await page.evaluate(() => {
            const h2 = document.querySelector('h2')
            const btns = Array.from(
              document.querySelectorAll('[data-testid="quiz-choices-grid"] button')
            )
            const qRect = h2!.getBoundingClientRect()
            const btnMetrics = btns.map((b) => {
              const r = b.getBoundingClientRect()
              const style = window.getComputedStyle(b)
              return {
                top: r.top,
                bottom: r.bottom,
                left: r.left,
                right: r.right,
                height: r.height,
                width: r.width,
                fontSize: parseFloat(style.fontSize),
              }
            })
            return {
              vw: window.innerWidth,
              vh: window.innerHeight,
              scrollWidth: document.documentElement.scrollWidth,
              questionBottom: qRect.bottom,
              buttons: btnMetrics,
            }
          })

          const tag = `${name} @ ${vp.label} (${vp.width}×${vp.height})`
          expect(metrics.buttons.length, tag).toBe(4)
          expect(
            metrics.scrollWidth,
            `${tag} : aucun débordement horizontal`
          ).toBeLessThanOrEqual(metrics.vw + 1)

          const first = metrics.buttons[0]
          const last = metrics.buttons[3]

          // 1. Pas trop en bas : le premier choix commence juste sous la question
          expect(
            first.top - metrics.questionBottom,
            `${tag} : pas de grand vide entre la question et les réponses`
          ).toBeLessThanOrEqual(48)
          expect(
            first.top,
            `${tag} : le 1er choix commence dans la moitié supérieure de l'écran`
          ).toBeLessThan(metrics.vh * 0.45)

          // 2. Pas coupé ni collé au bord inférieur (marge de confort pour la barre navigateur)
          expect(
            last.bottom,
            `${tag} : le dernier choix reste au-dessus du bord bas avec marge`
          ).toBeLessThanOrEqual(metrics.vh - 12)

          // 3. Boutons grands, lisibles, sans chevauchement
          for (let i = 0; i < metrics.buttons.length; i++) {
            const b = metrics.buttons[i]
            expect(
              b.height,
              `${tag} : bouton #${i + 1} assez grand (>= ${vp.minBtnHeight}px)`
            ).toBeGreaterThanOrEqual(vp.minBtnHeight)
            expect(
              b.fontSize,
              `${tag} : texte bouton #${i + 1} lisible (>= 18px)`
            ).toBeGreaterThanOrEqual(18)
            expect(b.top, `${tag} : bouton #${i + 1} sous la question`).toBeGreaterThanOrEqual(
              metrics.questionBottom - 1
            )
            if (i > 0) {
              expect(
                b.top,
                `${tag} : aucun chevauchement entre boutons #${i} et #${i + 1}`
              ).toBeGreaterThanOrEqual(metrics.buttons[i - 1].bottom - 1)
            }
          }

          // 4. Les 4 boutons couvrent une vraie part confortable de l'écran (>= 50 %)
          const totalChoicesHeight = last.bottom - first.top
          expect(
            totalChoicesHeight / metrics.vh,
            `${tag} : les réponses occupent au moins 50 % de la hauteur`
          ).toBeGreaterThanOrEqual(0.5)
        }

        // Vérifier que le clic sur une réponse fonctionne bien sur ce moteur
        await buttons.first().click()
        await expect(
          page.getByText(/Réponse verrouillée/i),
          `Clic enregistré sur ${name}`
        ).toBeVisible({ timeout: 10_000 })

        const { data: saved } = await db
          .from('quiz_answers')
          .select('choice_id')
          .eq('participant_id', participant!.id)
          .eq('question_id', firstQuestion.id)
          .maybeSingle()
        expect(saved?.choice_id, `Réponse enregistrée en base sur ${name}`).toBeTruthy()
        expect(pageErrors, `Aucune erreur JS sur ${name}`).toEqual([])

        await context.close()
      } finally {
        await browser.close()
      }
    }
  } finally {
    await db.from('quiz_games').delete().eq('id', game!.id)
  }
})

const SOLO_VIEWPORTS = [
  { label: 'Android Chrome compact', width: 360, height: 640, minBtnHeight: 68 },
  { label: 'iPhone SE', width: 375, height: 667, minBtnHeight: 74 },
  { label: 'Grand smartphone (Pixel 7)', width: 412, height: 915, minBtnHeight: 108 },
]

test('Écran Solo (D94) : réponses grandes et remontées avec image sur Blink, WebKit et Gecko', async ({
  baseURL,
}) => {
  const { data: hpPack, error: hpErr } = await db
    .from('quiz_sets')
    .select('id, name')
    .ilike('name', '%Harry Potter — Le Quiz du Vrai Connaisseur%')
    .single()
  expect(hpErr).toBeNull()

  const createdSessionIds: string[] = []

  try {
    for (let eIdx = 0; eIdx < ENGINES.length; eIdx++) {
      const { name, engine } = ENGINES[eIdx]
      const browser = await engine.launch()
      const clientSessionId = `solo_layout_${eIdx}_${Date.now()}`
      createdSessionIds.push(clientSessionId)

      try {
        const context = await browser.newContext({
          viewport: { width: SOLO_VIEWPORTS[0].width, height: SOLO_VIEWPORTS[0].height },
          locale: 'fr-FR',
        })
        await context.addInitScript((sid: string) => {
          try {
            if (window.top !== window) return
            window.localStorage.setItem('quiz_client_session_id', sid)
            window.localStorage.setItem('quiz_solo_unlocked', '1')
            window.sessionStorage.setItem('quiz_host_unlocked', '1')
          } catch {
            // frame tierce
          }
        }, clientSessionId)

        const page = await context.newPage()
        const pageErrors: string[] = []
        page.on('pageerror', (err) => {
          if (/youtube\.com|ytimg\.com|googlevideo\.com/.test(err.stack || '')) return
          pageErrors.push(err.message)
        })

        await page.goto(`${baseURL}/solo/${hpPack!.id}?training=1`)
        await expect(page.getByRole('heading', { name: hpPack!.name })).toBeVisible({
          timeout: 30_000,
        })
        await page.getByPlaceholder(/^Ton prénom/).fill(`Solo${eIdx}`)
        await page.getByRole('button', { name: '🎬 Commencer' }).click()

        // Attendre l'apparition des 4 choix (après les 5 s de lecture)
        const grid = page.getByTestId('solo-choices-grid')
        await expect(grid, `Grille solo visible sur ${name}`).toBeVisible({
          timeout: 12_000,
        })
        const buttons = grid.locator('button')
        await expect(buttons).toHaveCount(4)

        for (const vp of SOLO_VIEWPORTS) {
          await page.setViewportSize({ width: vp.width, height: vp.height })
          await page.waitForTimeout(80)

          const metrics = await page.evaluate(() => {
            const h2 = document.querySelector('h2')
            const img = document.querySelector('img[alt="Illustration question"]')
            const btns = Array.from(
              document.querySelectorAll('[data-testid="solo-choices-grid"] button')
            )
            const qRect = h2!.getBoundingClientRect()
            const imgRect = img ? img.getBoundingClientRect() : null
            const btnMetrics = btns.map((b) => {
              const r = b.getBoundingClientRect()
              const style = window.getComputedStyle(b)
              return {
                top: r.top,
                bottom: r.bottom,
                height: r.height,
                fontSize: parseFloat(style.fontSize),
              }
            })
            return {
              vw: window.innerWidth,
              vh: window.innerHeight,
              scrollWidth: document.documentElement.scrollWidth,
              questionBottom: qRect.bottom,
              mediaBottom: imgRect ? imgRect.bottom : qRect.bottom,
              mediaHeight: imgRect ? imgRect.height : 0,
              buttons: btnMetrics,
            }
          })

          const tag = `Solo ${name} @ ${vp.label} (${vp.width}×${vp.height})`
          expect(metrics.buttons.length, tag).toBe(4)
          expect(
            metrics.scrollWidth,
            `${tag} : aucun débordement horizontal`
          ).toBeLessThanOrEqual(metrics.vw + 1)
          expect(metrics.mediaHeight, `${tag} : illustration toujours visible`).toBeGreaterThan(40)

          const first = metrics.buttons[0]
          const last = metrics.buttons[3]

          // 1. Pas de grand vide entre l'illustration et le 1er choix (mt-auto supprimé)
          expect(
            first.top - metrics.mediaBottom,
            `${tag} : pas de grand vide au-dessus des réponses`
          ).toBeLessThanOrEqual(40)

          // 2. Tous les boutons tiennent dans 100dvh avec une marge basse
          expect(
            last.bottom,
            `${tag} : les 4 choix tiennent dans la hauteur visible`
          ).toBeLessThanOrEqual(metrics.vh - 8)

          // 3. Boutons grands, lisibles (>= 18 px), sans chevauchement
          for (let i = 0; i < metrics.buttons.length; i++) {
            const b = metrics.buttons[i]
            expect(
              b.height,
              `${tag} : bouton #${i + 1} assez grand (>= ${vp.minBtnHeight}px)`
            ).toBeGreaterThanOrEqual(vp.minBtnHeight)
            expect(
              b.fontSize,
              `${tag} : texte bouton #${i + 1} lisible (>= 18px)`
            ).toBeGreaterThanOrEqual(18)
            expect(b.top, `${tag} : bouton #${i + 1} sous le média`).toBeGreaterThanOrEqual(
              metrics.mediaBottom - 1
            )
            if (i > 0) {
              expect(
                b.top,
                `${tag} : aucun chevauchement entre boutons #${i} et #${i + 1}`
              ).toBeGreaterThanOrEqual(metrics.buttons[i - 1].bottom - 1)
            }
          }

          // 4. Les 4 choix couvrent une vraie part confortable de l'écran (>= 45 %)
          const totalChoicesHeight = last.bottom - first.top
          expect(
            totalChoicesHeight / metrics.vh,
            `${tag} : les réponses occupent au moins 45 % de la hauteur`
          ).toBeGreaterThanOrEqual(0.45)
        }

        // Vérifier que le clic enregistre la réponse et affiche le résultat
        await buttons.first().click()
        await expect(
          page.getByText(/^(Exact ! \+\d+ pts|Dommage !)$/),
          `Clic enregistré en solo sur ${name}`
        ).toBeVisible({ timeout: 10_000 })
        expect(pageErrors, `Aucune erreur JS en solo sur ${name}`).toEqual([])

        await context.close()
      } finally {
        await browser.close()
      }
    }
  } finally {
    // Supprimer les parties training créées par ce test de layout
    const { data: parts } = await db
      .from('quiz_participants')
      .select('game_id')
      .in('client_session_id', createdSessionIds)
    const gameIds = Array.from(new Set((parts ?? []).map((p) => p.game_id)))
    if (gameIds.length > 0) {
      await db.from('quiz_games').delete().in('id', gameIds)
    }
  }
})
