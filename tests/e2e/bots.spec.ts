import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'
import pack from '../../packs/love-actually-warmup.json'
import { createGrooveBots, createWrapBots, partyBot } from '../../src/partyBots'
import { applyDoorCloseComposureBonus, applyRacerStep, createInitialRacer, DoorState, GROOVE_SEQUENCE_MARKER } from '../../src/groove'
import { applyPlayerFlee, createInitialWrapPlayer, createMatchRoundPlans, getReflexWindowMs, KarenAlertState, resetPlayersForNextRound, resolveWrapRound, WRAP_SEQUENCE_MARKER } from '../../src/wrap'
import { openStudio } from './studio'

// Bots de répétition hors Jokers (I86, D145). Le salon Jokers est couvert par blind-bots.spec.ts,
// Dernier Buzz par plateau.spec.ts.
loadEnvConfig(process.cwd())
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const tvSize = { width: 1368, height: 912 }
const button = (p: Page, name: RegExp) => p.getByRole('button', { name })

async function createGame(extra: object) {
  const { data: set } = await db.from('quiz_sets').select('id').eq('name', pack.name).single()
  const { data, error } = await db.from('quiz_games').insert({
    quiz_set_id: set!.id, pin_code: String(Math.floor(100000 + Math.random() * 900000)), ...extra,
  }).select().single()
  expect(error).toBeNull()
  return data!
}

/** Ajoute les deux bots, en retire un, le remet : le compteur du bouton de lancement suit. */
async function addBots(tv: Page, launch: RegExp) {
  await button(tv, /Ajouter .*Casual/).click({ timeout: 40000 })
  await button(tv, /Ajouter .*Compétitif/).click()
  await button(tv, /Retirer .*Casual/).click()
  await button(tv, /Ajouter .*Casual/).click()
  await expect(button(tv, launch)).toBeEnabled({ timeout: 10000 })
}

test('Bots des mini-jeux · le Compétitif devance le Casual, les deux restent faillibles', () => {
  const groove = { pro: 0, caught: 0, finished: 0 }
  for (let race = 0; race < 200; race++) {
    const next = createGrooveBots()
    let racers = [partyBot('casual'), partyBot('competitive')].map(createInitialRacer)
    let door: DoorState = 'dancing'
    let until = 3000
    let opened = 0
    for (let now = 0; now < 60000; now += 40) {
      if (now >= until) {
        if (door === 'dancing') { door = 'warning'; until = now + 1100 }
        else if (door === 'warning') { door = 'watching'; opened = now; until = now + 2500 }
        else if (door === 'watching' && Math.random() < 0.5) { door = 'lingering'; until = now + 1300 }
        else { door = 'dancing'; until = now + 4000; racers = applyDoorCloseComposureBonus(racers, now) }
      }
      racers = racers.map(r => {
        const step = next(r, door, now, race % 2 ? 'pocket' : 'thumbs')
        if (!step) return r
        const { racer, outcome } = applyRacerStep(r, step.side, now, 0, door, opened, race % 2 ? 'pocket' : 'thumbs', step.amplitude)
        expect(['grooved', 'caught', 'finished']).toContain(outcome)
        if (outcome === 'caught') groove.caught++
        return racer
      })
    }
    const [casual, pro] = racers
    if (pro.finishedAtMs) groove.finished++
    if ((pro.finishedAtMs ?? Infinity) < (casual.finishedAtMs ?? Infinity)) groove.pro++
  }
  expect(groove.finished).toBeGreaterThan(190)
  expect(groove.pro).toBeGreaterThan(150)
  expect(groove.caught).toBeGreaterThan(20)

  const wrap = { fled: 0, busted: 0, casual: 0, pro: 0 }
  for (let match = 0; match < 200; match++) {
    let players = [partyBot('casual'), partyBot('competitive')].map(createInitialWrapPlayer)
    for (const plan of createMatchRoundPlans()) {
      const flees = createWrapBots()
      players = resetPlayersForNextRound(players)
      let now = 0
      const wait = (layer: number, alert: KarenAlertState, ms: number) => {
        for (const end = now + ms; now < end; now += 50) players = players.map(p =>
          flees(p, layer, alert, now) ? applyPlayerFlee(p, layer, now, null).player : p)
      }
      const last = plan.bustAtLayer ? plan.bustAtLayer - 1 : 10
      for (let layer = 1; layer <= last; layer++) {
        wait(layer, plan.feintLayers.includes(layer) ? 'feint' : 'calm', plan.layerIntervalMs)
      }
      if (plan.bustAtLayer) wait(last, 'spotting', getReflexWindowMs(last))
      wrap.fled += players.filter(p => p.roundStatus === 'fled').length
      wrap.busted += players.filter(p => p.roundStatus !== 'fled').length
      players = resolveWrapRound(players, plan.bustAtLayer ? 'busted' : 'jackpot', now).players
    }
    wrap.casual += players[0].totalScore
    wrap.pro += players[1].totalScore
  }
  expect(wrap.fled).toBeGreaterThan(wrap.busted)
  expect(wrap.busted).toBeGreaterThan(20)
  expect(wrap.pro).toBeGreaterThan(wrap.casual)
  console.log(JSON.stringify({ groove, wrap }))
})

test('Bots en quiz classique · training seulement, réponses comptées et manche suivante', async ({ page, baseURL }) => {
  await page.setViewportSize(tvSize)
  const training = await createGame({ is_training: true })
  // Partie classée : seulement sur un pack temporaire (D64)
  const { data: temp } = await db.from('quiz_sets').insert({ name: 'E2E bots ' + Date.now() }).select('id').single()
  const ranked = await createGame({ quiz_set_id: temp!.id })
  const calls: string[] = []
  page.on('request', r => { if (r.url().endsWith('/api/jokers/bots')) calls.push(r.postDataJSON().action) })
  try {
    const add = (gameId: string) => page.request.post('/api/jokers/bots', { data: { gameId, action: 'add', profile: 'casual' } })
    expect((await add(training.id)).status(), 'sans Studio').toBe(403)
    await openStudio(page.context(), baseURL)
    expect((await add(ranked.id)).status(), 'partie classée').toBe(409)
    await page.goto('/host/game/' + ranked.id)
    await expect(button(page, /Démarrer la partie \(0\)/)).toBeVisible({ timeout: 40000 })
    await expect(page.getByText('Bots de test')).toHaveCount(0)

    await page.goto('/host/game/' + training.id)
    await addBots(page, /Démarrer la partie \(2\)/)
    await button(page, /Démarrer la partie \(2\)/).click()
    await expect(page.getByTestId('bot-status')).toHaveText(/Simulation locale/)
    const { data: players } = await db.from('quiz_participants').select('id').eq('game_id', training.id)
    const answers = async () => (await db.from('quiz_answers').select('question_id,choice_id,score')
      .in('participant_id', players!.map(p => p.id))).data!
    await expect.poll(async () => (await answers()).length, { timeout: 25000 }).toBe(2)
    await button(page, /Manche suivante/).click({ timeout: 10000 })
    await expect.poll(async () => (await answers()).length, { timeout: 30000 }).toBe(4)
    expect((await answers()).every(a => a.choice_id)).toBe(true)
    expect(calls, 'aucun texte envoyé au modèle').not.toContain('plan')
  } finally {
    await db.from('quiz_games').delete().in('id', [training.id, ranked.id])
    await db.from('quiz_sets').delete().eq('id', temp!.id)
  }
})

test('Bots en Downing Street Groove · course complète et podium', async ({ page, baseURL }) => {
  await page.setViewportSize(tvSize)
  const game = await createGame({ is_training: true, current_question_sequence: GROOVE_SEQUENCE_MARKER })
  try {
    await openStudio(page.context(), baseURL)
    await page.goto('/host/groove/' + game.id)
    await addBots(page, /Lancer la course \(2 joueurs\)/)
    await expect(button(page, /Lancer la course/)).toBeInViewport({ ratio: 1 })
    await page.reload()
    await page.getByTestId('groove-mode-pocket').click({ timeout: 40000 })
    await expect(page.getByText('📱✅ Capteur prêt')).toHaveCount(2)
    await button(page, /Lancer la course \(2 joueurs\)/).click()
    await expect(page.getByText(/PALMARÈS OFFICIEL/)).toBeVisible({ timeout: 75000 })
    await expect(page.getByText(/🤖 Compétitif/).first()).toBeVisible()
    const { count } = await db.from('quiz_participants').select('*', { count: 'exact', head: true }).eq('game_id', game.id)
    expect(count).toBe(0)
  } finally {
    await db.from('quiz_games').delete().eq('id', game.id)
  }
})

test('Bots chez Selfridges · cinq manches enchaînées et podium', async ({ page, baseURL }) => {
  test.setTimeout(180000)
  await page.setViewportSize(tvSize)
  const game = await createGame({ is_training: true, current_question_sequence: WRAP_SEQUENCE_MARKER })
  try {
    await openStudio(page.context(), baseURL)
    await page.goto('/host/wrap/' + game.id)
    await addBots(page, /Lancer la partie \(2 joueurs\)/)
    await expect(button(page, /Lancer la partie/)).toBeInViewport({ ratio: 1 })
    await button(page, /Lancer la partie/).click()
    await expect(page.getByTestId('wrap-round-banner')).toBeVisible({ timeout: 25000 })
    await expect(page.getByRole('heading', { name: /Le Grand Podium/ })).toBeVisible({ timeout: 120000 })
    await expect(page.getByText(/🤖 Compétitif/).first()).toBeVisible()
  } finally {
    await db.from('quiz_games').delete().eq('id', game.id)
  }
})

test('Bots en blind test oral · ils buzzent, écrivent leur réponse et l’arbitre juge', async ({ browser, page, baseURL }) => {
  await page.setViewportSize(tvSize)
  await openStudio(page.context(), baseURL)
  await page.goto('/host/dashboard')
  await button(page, /Configurer le blind test/).click({ timeout: 40000 })
  const studio = page.locator('#blind-test')
  await studio.getByLabel('Questions').fill('2')
  await studio.getByLabel('Mode de score').selectOption('oral')
  await studio.getByRole('button', { name: /Lancer le blind test/ }).click()
  await page.waitForURL(/oral\/.+tv=1/, { timeout: 40000 })
  const id = new URL(page.url()).pathname.split('/').pop()!
  const { data: game } = await db.from('quiz_games').select('quiz_set_id').eq('id', id).single()
  const phone = await browser.newPage({ viewport: { width: 375, height: 720 } })
  try {
    await phone.goto('/oral/' + id)
    await phone.getByLabel(/Prénom ou pseudo/).fill('Julie', { timeout: 40000 })
    await button(phone, /Arbitre/).click()
    // Un téléphone ne peut ni ajouter un bot, ni buzzer à sa place, ni retirer quelqu’un
    for (const data of [{ action: 'join', bot: 'casual' }, { action: 'leave' }, { action: 'join', bot: 'casual', tv: true }]) {
      expect((await phone.request.post('/api/blind-test/oral', { data: { id, revision: 1, ...data } })).ok()).toBe(false)
    }
    await button(page, /Ajouter .*Casual/).click()
    await expect(button(page, /Retirer .*Casual/)).toBeVisible()
    await button(page, /Retirer .*Casual/).click()
    await button(page, /Ajouter .*Casual/).click()
    await button(page, /Ajouter .*Compétitif/).click()
    await button(phone, /Démarrer la partie \(2\)/).click()
    await expect(page.getByTestId('bot-said')).toBeVisible({ timeout: 25000 })
    const said = await page.getByTestId('bot-said').innerText()
    await expect(phone.getByTestId('bot-said')).toHaveText(said)
    await button(phone, /Refuser/).click()
    // L’autre bot prend le rebond, avec sa propre proposition
    await expect(page.getByRole('heading', { name: /a la main/ })).toBeVisible({ timeout: 20000 })
    await button(phone, /Valider/).click()
    await expect(page.getByRole('heading', { name: /1 000 pts/ })).toBeVisible()
    await expect(page.getByTestId('bot-said')).toHaveCount(0)
    await button(phone, /Extrait suivant/).click()
    await button(phone, /Passer sans point/).click()
    await button(phone, /Voir le podium/).click()
    await expect(page.getByText(/Podium · 2/)).toBeVisible()
  } finally {
    await phone.close()
    await db.from('quiz_sets').delete().eq('id', game!.quiz_set_id).eq('avatar_theme', 'blind_mix')
  }
})
