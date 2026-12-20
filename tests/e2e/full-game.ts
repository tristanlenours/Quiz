import { shuffleChoicesForGame } from '../../src/choiceOrder'
import {
  test,
  expect,
  devices,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { computeAnswerScore, MAX_SPEED_BONUS, POINTS_PER_CORRECT } from '../../src/scoring'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Moteur commun des E2E « vraie soirée » (Décisions D28 et D31).
 *
 * 1 Écran Hôte (TV, desktop) + 4 manettes mobiles, chacune dans son propre
 * contexte navigateur (localStorage isolé = 4 vrais téléphones), branchés sur
 * la vraie base Supabase. Le scénario mélange réponses éclair, réponses à la
 * dernière seconde, joueurs qui ne répondent pas, rechargement de page en
 * cours de manche et révélation anticipée par l'hôte, puis va jusqu'au podium
 * et à l'analyse de fin de partie. Chaque écran est confronté à la base.
 */

for (const file of ['.env.local', '.env']) {
  const envPath = path.resolve(process.cwd(), file)
  if (!fs.existsSync(envPath)) continue
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim()
  }
}

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''

const db = createClient(SUPABASE_URL, SUPABASE_KEY)

const CHOICE_REVEAL_MS = 5000
const PLAYER_COUNT = 4

type Choice = { id: string; body: string; is_correct: boolean }
export type Question = {
  id: string
  order: number
  body: string
  question_type: string
  image_url: string | null
  audio_url: string | null
  video_url: string | null
  audio_start_sec: number | null
  reveal_title: string | null
  audio_duration_sec: number | null
  choices: Choice[]
}

export type PlayerKey = 'titou' | 'chloe' | 'sam' | 'max'

export type PlayerAction = {
  /** Délai (ms) après l'apparition des choix sur CETTE manette */
  at: number
  pick: 'correct' | 'wrong'
  /** Recharge la page juste après avoir répondu (téléphone qui se met en veille, etc.) */
  reloadAfter?: boolean
  /** La réponse arrive après la révélation : la manette doit l'empêcher */
  expectBlocked?: boolean
  /** Réponse au buzzer : elle peut légitimement passer ou être refusée, mais tout doit rester cohérent */
  lastSecond?: boolean
}

export type RoundScenario = {
  label: string
  reveal: 'auto' | 'timer' | 'host'
  hostRevealAt?: number
  actions: Record<PlayerKey, PlayerAction | null>
}

type Player = {
  key: PlayerKey
  nickname: string
  displayName: string
  avatarName: string
  context: BrowserContext
  page: Page
  participantId?: string
  errors: string[]
}

const PLAYER_DEFS: Array<Pick<Player, 'key' | 'nickname' | 'displayName' | 'avatarName'>> = [
  { key: 'titou', nickname: 'Titou', displayName: 'Titou', avatarName: 'Le Premier Ministre' },
  { key: 'chloe', nickname: 'Chloé', displayName: 'Chloé', avatarName: 'Natalie' },
  // Pas de surnom : le joueur prend le nom du personnage
  // Prénom obligatoire (D72) : Sam garde le nom de son personnage
  { key: 'sam', nickname: 'Sam', displayName: 'Sam', avatarName: 'Sam' },
  { key: 'max', nickname: 'Max', displayName: 'Max', avatarName: 'Rufus (Mr Bean)' },
]

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const sleepUntil = (t: number) => sleep(Math.max(0, t - Date.now()))

function log(msg: string) {
  // eslint-disable-next-line no-console
  console.log(`[e2e ${new Date().toISOString().slice(11, 23)}] ${msg}`)
}

function trackErrors(page: Page, sink: string[], label: string) {
  page.on('pageerror', (err) => {
    // Erreurs internes du lecteur YouTube embarqué (iframe tierce) : hors périmètre de l'appli
    if (/youtube\.com|ytimg\.com|googlevideo\.com/.test(err.stack || '')) return
    const stack = (err.stack || '').split('\n').slice(0, 3).join(' | ')
    sink.push(`[${label}] pageerror: ${err.message} @ ${stack}`)
  })
  page.on('dialog', async (dialog) => {
    sink.push(`[${label}] alert inattendue: ${dialog.message()}`)
    await dialog.dismiss().catch(() => {})
  })
}

async function newPlayerContext(browser: Browser) {
  const { defaultBrowserType: _ignored, ...pixel } = devices['Pixel 7']
  return browser.newContext({ ...pixel, locale: 'fr-FR' })
}

function choiceButton(page: Page, choice: Choice): Locator {
  return page.getByRole('button', { name: choice.body, exact: true })
}

async function fetchAnswers(questionId: string, participantIds: string[]) {
  const { data, error } = await db
    .from('quiz_answers')
    .select('participant_id, choice_id, score, created_at')
    .eq('question_id', questionId)
    .in('participant_id', participantIds)
  if (error) throw new Error(error.message)
  return data ?? []
}

async function fetchStandings(gameId: string) {
  const { data, error } = await db
    .from('quiz_game_results')
    .select()
    .eq('game_id', gameId)
    .order('total_score', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as Array<{ participant_id: string; nickname: string; total_score: number }>
}

const YOUTUBE_ID = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/

/**
 * La TV porte le bon média de la manche : extrait YouTube calé, bande-son, image chargée (Décision D31).
 * Réutilisé par l'Écran Solo, qui diffuse les mêmes médias (D62).
 */
export async function expectHostMedia(host: Page, q: Question) {
  const isBlindTest = q.question_type === 'blind_test'
  const videoId = !isBlindTest && q.video_url ? q.video_url.match(YOUTUBE_ID)?.[1] : undefined
  if (q.video_url && !isBlindTest) {
    expect(videoId, `URL YouTube exploitable pour « ${q.body} »`).toBeTruthy()
  }
  if (videoId) {
    const iframe = host.locator(`iframe[src*="youtube.com/embed/${videoId}"]`)
    await expect(iframe, `Extrait vidéo sur la TV (« ${q.body} »)`).toHaveCount(1)
    const params = new URL((await iframe.getAttribute('src'))!).searchParams
    const start = q.audio_start_sec || 0
    expect(params.get('start'), 'Début de l’extrait').toBe(String(start))
    expect(params.get('end'), 'Fin de l’extrait = début + temps de réponse').toBe(
      String(start + (q.audio_duration_sec || 30))
    )
    expect(params.get('autoplay')).toBe('1')
    return
  }
  await expect(host.locator('iframe'), 'Aucune vidéo parasite sur la TV').toHaveCount(0)
  if (q.audio_url) {
    await expect(host.locator('audio'), `Bande-son sur la TV (« ${q.body} »)`).toHaveAttribute('src', q.audio_url)
  }
  if (!isBlindTest && q.image_url) {
    const img = host.locator(`img[src="${q.image_url}"]`).first()
    await expect(img, `Image de la question sur la TV (« ${q.body} »)`).toBeVisible()
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), {
        message: `Image effectivement chargée sur la TV (${q.image_url})`,
        timeout: 15_000,
      })
      .toBe(true)
  }
}

/**
 * Pendant les 5 s de lecture, avant les choix : l'extrait vidéo tourne déjà (D81).
 * Vérification légère, pour ne pas fausser la mesure du temps de lecture. Le son est
 * lancé au même moment, mais le Chromium de Playwright ne lit pas l'AAC : non vérifiable ici.
 */
export async function expectVideoDuringReading(screen: Page, q: Question) {
  if (q.question_type === 'blind_test' || !q.video_url) return
  const videoId = q.video_url.match(YOUTUBE_ID)?.[1]
  await expect(
    screen.locator(`iframe[src*="youtube.com/embed/${videoId}"]`),
    `Extrait vidéo lancé dès la question, avant les choix (« ${q.body} »)`
  ).toHaveCount(1, { timeout: 2000 })
}

/** Manette = question + réponses uniquement : aucune image de question, vidéo ni son (Décision D31) */
async function expectControllerTextOnly(page: Page, label: string) {
  await expect(page.locator('iframe, video, audio'), `Aucun média sur la manette de ${label}`).toHaveCount(0)
  await expect(
    page.locator('img[src*="/packs/"], img[src*="mzstatic.com"], img[src*="ytimg.com"]'),
    `Aucune image de question sur la manette de ${label}`
  ).toHaveCount(0)
}

const LIGHT_PACK_PREFIX = 'E2E light'

/** Tirage reproductible : au moins une manche de chaque type de révélation, le reste au hasard (D45) */
function pickLightRounds(scenario: RoundScenario[], count: number, seed: number) {
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const shuffled = scenario.map((_, i) => i)
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const picked = new Set<number>()
  for (const reveal of ['auto', 'timer', 'host'] as const) {
    const index = shuffled.find((i) => scenario[i].reveal === reveal)
    if (index !== undefined) picked.add(index)
  }
  for (const index of shuffled) {
    if (picked.size >= count) break
    picked.add(index)
  }
  return Array.from(picked).sort((a, b) => a - b)
}

/** Copie les manches tirées dans un pack temporaire : le vrai pack et ses activations ne bougent pas */
async function createLightPack(
  source: Record<string, unknown>,
  questions: Question[],
  seed: number
) {
  // Reste d'un test interrompu : jamais le pack d'un joueur, le préfixe est réservé
  await db.from('quiz_sets').delete().like('name', `${LIGHT_PACK_PREFIX}%`)

  const { data: set, error } = await db
    .from('quiz_sets')
    .insert({
      name: `${LIGHT_PACK_PREFIX} ${seed}`,
      description: `Tirage ${seed}, supprimé à la fin du test`,
      mode: source.mode,
      avatar_theme: source.avatar_theme,
    })
    .select('id, name')
    .single()
  if (error) throw new Error(error.message)

  const copies: Question[] = []
  for (let order = 0; order < questions.length; order++) {
    const { id: _id, created_at: _createdAt, choices, ...row } = questions[order] as Question & { created_at?: string }
    const { data: copy, error: qErr } = await db
      .from('quiz_questions')
      .insert({ ...row, order, quiz_set_id: set.id })
      .select()
      .single()
    if (qErr) throw new Error(qErr.message)
    const { data: copiedChoices, error: cErr } = await db
      .from('quiz_choices')
      .insert(choices.map(({ body, is_correct }) => ({ body, is_correct, question_id: copy.id })))
      .select('id, body, is_correct')
    if (cErr) throw new Error(cErr.message)
    copies.push({ ...copy, choices: copiedChoices ?? [] })
  }
  return { id: set.id as string, name: set.name as string, questions: copies }
}

/**
 * Joue une partie complète du pack (1 TV + 4 manettes) en suivant `scenario`
 * (une entrée par manche) et confronte chaque écran à la base.
 * Avec `lightCount`, ne joue qu'un tirage de ce nombre de manches (D45).
 */
export async function runFullGame(
  browser: Browser,
  baseURL: string | undefined,
  setNameFragment: string,
  fullScenario: RoundScenario[],
  { lightCount = 0 }: { lightCount?: number } = {}
) {
  expect(SUPABASE_URL, 'SUPABASE_URL manquant (.env.local)').toBeTruthy()
  expect(SUPABASE_KEY, 'Clé Supabase manquante (.env.local)').toBeTruthy()

  const { data: sets, error: setErr } = await db
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(id, body, is_correct))')
    .ilike('name', `%${setNameFragment}%`)
  expect(setErr).toBeNull()
  expect(sets?.length, `Le pack « ${setNameFragment} » doit exister en base`).toBeGreaterThan(0)
  const packSet = sets![0] as unknown as { id: string; name: string; questions: Question[] }
  const activeQuestions = packSet.questions
    .filter((q) => !(q as { is_disabled?: boolean }).is_disabled)
    .sort((a, b) => a.order - b.order)
  expect(
    activeQuestions,
    'Le scénario du test compte une entrée par manche active : à ajuster si des manches ont été activées ou désactivées'
  ).toHaveLength(fullScenario.length)

  let quizSet = packSet
  let questions = activeQuestions
  let scenario = fullScenario
  let lightPackId: string | undefined
  if (lightCount > 0) {
    const seed = Number(process.env.E2E_SEED) || Date.now()
    const rounds = pickLightRounds(fullScenario, lightCount, seed)
    log(`mode light : E2E_SEED=${seed}, manches ${rounds.map((i) => i + 1).join(', ')}`)
    const light = await createLightPack(
      packSet as unknown as Record<string, unknown>,
      rounds.map((i) => activeQuestions[i]),
      seed
    )
    lightPackId = light.id
    quizSet = light
    questions = light.questions
    scenario = rounds.map((i) => fullScenario[i])
  }

  const errors: string[] = []
  const timeline: Array<Record<string, unknown>> = []
  let gameId: string | undefined
  const contexts: BrowserContext[] = []

  try {
    // ───────────────────────── Studio Hôte → lancement ─────────────────────────
    const hostContext = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      locale: 'fr-FR',
    })
    contexts.push(hostContext)
    await hostContext.addInitScript((appOrigin: string) => {
      // Uniquement le document principal (pas l'iframe YouTube, cross-origin)
      try {
        if (window.top !== window || location.origin !== appOrigin) return
        window.sessionStorage.setItem('quiz_host_unlocked', '1')
      } catch {
        // frame sandboxée : rien à faire
      }
    }, new URL(baseURL!).origin)
    const dashboard = await hostContext.newPage()
    trackErrors(dashboard, errors, 'dashboard')

    const host = await test.step('L’hôte lance la partie depuis le Studio', async () => {
      await dashboard.goto('/host/dashboard')
      const card = dashboard
        .locator('div')
        .filter({ hasText: quizSet.name })
        .filter({ has: dashboard.getByRole('button', { name: '▶ Lancer la partie' }) })
        .last()
      const popup = hostContext.waitForEvent('page')
      // Les tests jouent en training : aucun score ne rejoint le tableau des scores (D64)
      await card.getByRole('button', { name: '🧪 Training' }).click()
      const hostPage = await popup
      trackErrors(hostPage, errors, 'hôte')
      await hostPage.waitForURL(/\/host\/game\/[0-9a-f-]+/)
      gameId = hostPage.url().match(/\/host\/game\/([0-9a-f-]+)/)![1]
      log(`partie créée ${gameId}`)
      const { data: gameRow } = await db
        .from('quiz_games')
        .select('is_training, play_mode')
        .eq('id', gameId)
        .single()
      expect(gameRow, 'Partie de test créée en training, en live').toEqual({
        is_training: true,
        play_mode: 'live',
      })
      await expect(hostPage.getByText('🧪 Training — scores non enregistrés')).toBeVisible({ timeout: 30_000 })
      await expect(hostPage.getByRole('heading', { name: quizSet.name })).toBeVisible({ timeout: 30_000 })
      await expect(hostPage.getByText('0 / 15 joueurs')).toBeVisible()
      const joinUrl = `${baseURL}/game/${gameId}`
      await expect(hostPage.getByText(joinUrl)).toBeVisible()
      return hostPage
    })

    // ───────────────────────── Arrivée des 4 joueurs ─────────────────────────
    const players: Player[] = []
    for (const def of PLAYER_DEFS) {
      const context = await newPlayerContext(browser)
      contexts.push(context)
      const page = await context.newPage()
      const player: Player = { ...def, context, page, errors }
      trackErrors(page, errors, def.displayName)
      players.push(player)
    }
    const byKey = (k: PlayerKey) => players.find((p) => p.key === k)!

    const join = async (player: Player) => {
      const { page } = player
      await page.goto(`/game/${gameId}`)
      const avatarBtn = page
        .locator('button')
        .filter({ has: page.locator(`img[alt="${player.avatarName}"]`) })
      await expect(avatarBtn).toBeEnabled({ timeout: 30_000 })
      await avatarBtn.click()
      if (player.nickname) {
        await page.getByPlaceholder(/^Ex:/).fill(player.nickname)
      }
      await page.getByRole('button', { name: /Rejoindre en tant que/ }).click()
      await expect(page.getByRole('button', { name: /Changer de personnage/ })).toBeVisible({
        timeout: 15_000,
      })
      await expect(page.getByRole('heading', { name: player.displayName, exact: true })).toBeVisible()
    }

    await test.step('Titou rejoint en Premier Ministre', async () => {
      await join(byKey('titou'))
    })

    await test.step('Chloé voit le Premier Ministre verrouillé et prend Natalie', async () => {
      const chloe = byKey('chloe')
      await chloe.page.goto(`/game/${gameId}`)
      const pmBtn = chloe.page
        .locator('button')
        .filter({ has: chloe.page.locator('img[alt="Le Premier Ministre"]') })
      await expect(pmBtn).toBeDisabled({ timeout: 15_000 })
      await expect(pmBtn).toContainText('Pris par Titou')
      await join(chloe)
    })

    await test.step('Sam et Max rejoignent en même temps', async () => {
      await Promise.all([join(byKey('sam')), join(byKey('max'))])
    })

    await test.step('Le salon affiche les 4 joueurs côté hôte et côté manettes', async () => {
      await expect(host.getByText(`${PLAYER_COUNT} / 15 joueurs`)).toBeVisible({ timeout: 10_000 })
      for (const p of players) {
        await expect(host.getByText(p.displayName, { exact: true }).first()).toBeVisible()
        await expect(p.page.getByText(`${PLAYER_COUNT} joueurs prêts`)).toBeVisible({ timeout: 10_000 })
      }
      const { data: dbParticipants } = await db
        .from('quiz_participants')
        .select('id, nickname, client_session_id')
        .eq('game_id', gameId!)
      expect(dbParticipants).toHaveLength(PLAYER_COUNT)
      const sessionIds = new Set(dbParticipants!.map((p) => p.client_session_id))
      expect(sessionIds.size, 'Chaque téléphone doit avoir sa propre session').toBe(PLAYER_COUNT)
      for (const p of players) {
        const row = dbParticipants!.find((r) => r.nickname.endsWith(`]${p.displayName}`))
        expect(row, `Participant ${p.displayName} en base`).toBeTruthy()
        p.participantId = row!.id
      }
    })

    const participantIds = players.map((p) => p.participantId!)

    // ───────────────────────── Les 5 manches ─────────────────────────
    let advance: () => Promise<void> = async () => {
      await host.getByRole('button', { name: /Démarrer la partie \(4\)/ }).click()
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      const round = scenario[i]
      const correct = q.choices.find((c) => c.is_correct)!
      const wrong = q.choices.find((c) => !c.is_correct)!
      const durationMs = (q.audio_duration_sec || 30) * 1000
      const isLast = i === questions.length - 1

      await test.step(round.label, async () => {
        // 1. Passage à la manche : tous les écrans doivent suivre en quelques secondes
        const tAdvance = Date.now()
        await advance()
        const heading = (page: Page) => page.getByRole('heading', { name: q.body, exact: true })
        const headingAt: Partial<Record<PlayerKey | 'host', number>> = {}
        await Promise.all([
          expect(heading(host))
            .toBeVisible({ timeout: 8000 })
            .then(() => (headingAt.host = Date.now())),
          ...players.map((p) =>
            expect(heading(p.page))
              .toBeVisible({ timeout: 8000 })
              .then(() => (headingAt[p.key] = Date.now()))
          ),
        ])
        // Cadencement : la nouvelle manche arrive quasi simultanément partout
        for (const p of players) {
          expect(
            headingAt[p.key]! - tAdvance,
            `Délai d'arrivée de la manche ${i + 1} sur la manette de ${p.displayName}`
          ).toBeLessThan(3500)
        }
        log(`${round.label} — tous les écrans affichent la question (${Date.now() - tAdvance} ms)`)


        // Pendant la phase de lecture : décompte visible, AUCUN choix affiché nulle part
        for (const c of q.choices) {
          for (const p of players) {
            await expect(choiceButton(p.page, c), `Choix affiché trop tôt sur ${p.displayName}`).toHaveCount(0)
          }
        }
        await expect(host.getByText('Réponses', { exact: true })).toHaveCount(0)
        await expectVideoDuringReading(host, q)
        for (const p of players) await expectControllerTextOnly(p.page, p.displayName)

        // Aucun résidu de la manche précédente (révélation, score) sur les manettes
        for (const p of players) {
          await expect(p.page.getByText(/^(Exact ! \+\d+ pts|Dommage !)$/)).toHaveCount(0)
          await expect(p.page.getByText('Réponse verrouillée')).toHaveCount(0)
        }

        // 2. Apparition synchronisée des choix (Décision D27)
        const hostCounter = host.getByText('Réponses', { exact: true }).locator('..')
        const choicesShownAt: Partial<Record<PlayerKey | 'host', number>> = {}
        await Promise.all([
          expect(hostCounter)
            .toBeVisible({ timeout: CHOICE_REVEAL_MS + 6000 })
            .then(() => (choicesShownAt.host = Date.now())),
          ...players.map((p) =>
            expect(choiceButton(p.page, q.choices[0]))
              .toBeVisible({ timeout: CHOICE_REVEAL_MS + 6000 })
              .then(() => (choicesShownAt[p.key] = Date.now()))
          ),
        ])
        const tHost = choicesShownAt.host!
        // Médias : la TV joue le bon média, les manettes restent en texte seul.
        // Vérifié en parallèle pour ne pas retarder les réponses simulées (barème à la vitesse).
        const mediaCheck = Promise.all([
          expectHostMedia(host, q),
          ...players.map((p) => expectControllerTextOnly(p.page, p.displayName)),
        ])
        for (const p of players) {
          const drift = Math.abs(choicesShownAt[p.key]! - tHost)
          expect(drift, `Décalage d'affichage des choix hôte/${p.displayName}`).toBeLessThan(2500)
        }
        // Cadencement : 5 s de lecture sur chaque écran, ni plus ni moins
        for (const key of ['host', ...players.map((p) => p.key)] as const) {
          const reading = choicesShownAt[key]! - headingAt[key]!
          expect(reading, `Durée de lecture avant les choix (${key})`).toBeGreaterThan(CHOICE_REVEAL_MS - 1200)
          expect(reading, `Durée de lecture avant les choix (${key})`).toBeLessThan(CHOICE_REVEAL_MS + 2500)
        }

        // Les manettes guettent la révélation dès maintenant pour mesurer leur retard sur la TV
        const resultLine = (page: Page) => page.getByText(/^(Exact ! \+\d+ pts|Dommage !)$/)
        const revealSeenAt: Partial<Record<PlayerKey, number>> = {}
        const revealWatchers = players.map((p) =>
          expect(resultLine(p.page))
            .toBeVisible({ timeout: durationMs + 20_000 })
            .then(() => (revealSeenAt[p.key] = Date.now()))
        )

        // 3. Les joueurs jouent, l'hôte observe
        const answeredAt: Partial<Record<PlayerKey, number>> = {}
        const blockedAnswer: Partial<Record<PlayerKey, boolean>> = {}
        const revealButton = host.getByRole('button', {
          name: isLast ? '🏆 Voir le Podium Final' : 'Manche suivante →',
        })

        const playerTasks = players.map(async (p) => {
          const action = round.actions[p.key]
          if (!action) return
          const choice = action.pick === 'correct' ? correct : wrong
          await sleepUntil(choicesShownAt[p.key]! + action.at)
          const btn = choiceButton(p.page, choice)
          if (action.expectBlocked) {
            await expect(btn, `${p.displayName} ne doit plus pouvoir répondre après la révélation`).toHaveCount(0)
            blockedAnswer[p.key] = true
            return
          }
          try {
            await btn.click({ timeout: action.lastSecond ? 1500 : 5000 })
            answeredAt[p.key] = Date.now()
          } catch (e) {
            if (!action.lastSecond) throw e
            blockedAnswer[p.key] = true
            log(`${p.displayName} a raté le buzzer (bouton déjà retiré)`)
            return
          }
          await expect(p.page.getByText('Réponse verrouillée')).toBeVisible({ timeout: 5000 })

          if (action.reloadAfter) {
            await p.page.reload()
            await expect(heading(p.page)).toBeVisible({ timeout: 15_000 })
            await expect(p.page.getByText('Réponse verrouillée')).toBeVisible({ timeout: 8000 })
            // Une fois le décompte local écoulé, la manette ne doit PAS reproposer les choix
            await sleep(CHOICE_REVEAL_MS + 1000)
            for (const c of q.choices) {
              await expect(
                choiceButton(p.page, c),
                `${p.displayName} ne doit pas pouvoir re-répondre après un rechargement`
              ).toHaveCount(0)
            }
          }
        })

        const hostTask = (async () => {
          if (round.reveal === 'host') {
            await sleepUntil(tHost + round.hostRevealAt!)
            await host.getByRole('button', { name: '⏭️ Révéler maintenant' }).click()
            log("l'hôte révèle la réponse en avance")
          }
          await expect(revealButton).toBeVisible({ timeout: durationMs + 10_000 })
          return Date.now()
        })()

        const nonFinalActions = players.filter((p) => {
          const a = round.actions[p.key]
          return a && !a.lastSecond && !a.expectBlocked
        })

        // Compteur de réponses de l'hôte pendant la manche (avant révélation)
        if (round.reveal !== 'auto') {
          const lastNormalAt = Math.max(0, ...nonFinalActions.map((p) => round.actions[p.key]!.at))
          const checkAt = tHost + lastNormalAt + 2500
          const revealDeadline = round.reveal === 'host' ? tHost + round.hostRevealAt! : tHost + durationMs
          if (checkAt < revealDeadline - 1500) {
            await sleepUntil(checkAt)
            await expect(
              hostCounter,
              `Compteur hôte pendant la manche (${nonFinalActions.length} réponses attendues)`
            ).toContainText(`${nonFinalActions.length}/${PLAYER_COUNT}`, { timeout: 3000 })
          }
        }

        const [tReveal] = await Promise.all([hostTask, Promise.all(playerTasks), mediaCheck])
        const revealAfter = tReveal - tHost
        log(`${round.label} — révélation à ${revealAfter} ms après les choix`)

        if (round.reveal === 'auto') {
          const lastAnswer = Math.max(...Object.values(answeredAt).map(Number))
          expect(
            tReveal - lastAnswer,
            'Révélation automatique attendue dès que les 4 joueurs ont répondu'
          ).toBeLessThan(6000)
        } else if (round.reveal === 'timer') {
          expect(revealAfter, 'Pas de révélation prématurée avant la fin du chrono').toBeGreaterThan(durationMs - 2000)
          expect(revealAfter, 'Révélation à la fin du chrono').toBeLessThan(durationMs + 6000)
        } else {
          expect(revealAfter).toBeGreaterThan(round.hostRevealAt! - 500)
          expect(revealAfter).toBeLessThan(round.hostRevealAt! + 4000)
        }
        // Laisser passer d'éventuelles écritures en vol (réponse au buzzer)
        await sleep(1500)

        // 4. Vérité terrain : la base
        const answers = await fetchAnswers(q.id, participantIds)
        const answerOf = (p: Player) => answers.find((a) => a.participant_id === p.participantId)
        expect(
          new Set(answers.map((a) => a.participant_id)).size,
          'Une seule réponse par joueur et par manche'
        ).toBe(answers.length)

        for (const p of players) {
          const action = round.actions[p.key]
          const row = answerOf(p)
          if (!action || action.expectBlocked || blockedAnswer[p.key]) {
            expect(row, `${p.displayName} ne doit avoir aucune réponse enregistrée`).toBeUndefined()
            continue
          }
          expect(row, `Réponse de ${p.displayName} enregistrée`).toBeTruthy()
          const expectedChoice = action.pick === 'correct' ? correct : wrong
          expect(row!.choice_id).toBe(expectedChoice.id)
          if (action.pick === 'wrong') {
            expect(row!.score).toBe(0)
          } else {
            expect(row!.score).toBeGreaterThanOrEqual(POINTS_PER_CORRECT)
            expect(row!.score).toBeLessThanOrEqual(POINTS_PER_CORRECT + MAX_SPEED_BONUS)
            // Barème D82 : 1000 + bonus de vitesse 25 → 0 sur la durée de la manche (marge pour la latence)
            const expectedScore = computeAnswerScore(true, action.at, durationMs)
            expect(
              Math.abs(row!.score - expectedScore),
              `Score de ${p.displayName} (${row!.score}) cohérent avec un temps de réponse de ${action.at} ms`
            ).toBeLessThanOrEqual(2)
          }
        }

        // 5. Affichage de la réponse sur la TV : bonne réponse ✅, autres grisées ✖, histogramme = base
        const displayed = shuffleChoicesForGame(q.choices, gameId + ':' + q.id)
        for (let idx = 0; idx < displayed.length; idx++) {
          const c = displayed[idx]
          const tile = host.getByTestId(`host-choice-tile-${idx}`)
          await expect(tile, `Tuile hôte « ${c.body} »`).toContainText(c.body)
          await expect(tile, `Tuile hôte « ${c.body} »`).toContainText(c.is_correct ? '✅' : '✖')
          if (c.is_correct) {
            await expect(tile).not.toHaveClass(/opacity-40/)
          } else {
            await expect(tile).toHaveClass(/opacity-40/)
          }
          const expectedCount = answers.filter((a) => a.choice_id === c.id).length
          await expect(
            host.getByTestId(`host-choice-count-${idx}`),
            `Histogramme hôte pour « ${c.body} »`
          ).toHaveText(String(expectedCount), { timeout: 5000 })
        }
        await expect(host.getByRole('button', { name: '⏭️ Révéler maintenant' })).toHaveCount(0)

        // 6. Affichage de la réponse sur les manettes : synchronisé avec la TV, plus aucun bouton
        await Promise.all(revealWatchers)
        for (const p of players) {
          expect(
            revealSeenAt[p.key]! - tReveal,
            `Retard de la révélation sur la manette de ${p.displayName} par rapport à la TV`
          ).toBeLessThan(2500)
          for (const c of q.choices) {
            await expect(choiceButton(p.page, c)).toHaveCount(0)
          }
          await expectControllerTextOnly(p.page, p.displayName)
        }
        if (q.question_type === 'blind_test' && q.reveal_title) {
          await expect(host.getByText(q.reveal_title, { exact: true }).first(), 'Titre du morceau révélé sur la TV').toBeVisible()
        }
        timeline.push({
          manche: i + 1,
          mode: round.reveal,
          arriveeManche_ms: Object.fromEntries(
            Object.entries(headingAt).map(([k, t]) => [k, t! - tAdvance])
          ),
          lecture_ms: Object.fromEntries(
            Object.entries(choicesShownAt).map(([k, t]) => [k, t! - headingAt[k as PlayerKey | 'host']!])
          ),
          revelationApresChoix_ms: revealAfter,
          retardRevelationManettes_ms: Object.fromEntries(
            Object.entries(revealSeenAt).map(([k, t]) => [k, t! - tReveal])
          ),
        })

        // 7. Écran de révélation de chaque manette = la base
        const standings = await fetchStandings(gameId!)
        await Promise.all(
          players.map(async (p) => {
            const row = answerOf(p)
            const isCorrect = row ? row.choice_id === correct.id : false
            await expect(resultLine(p.page), `Écran de révélation de ${p.displayName}`).toHaveText(
              isCorrect ? `Exact ! +${row!.score} pts` : 'Dommage !',
              { timeout: 8000 }
            )
            const mine = standings.find((s) => s.participant_id === p.participantId)
            const total = mine?.total_score ?? 0
            await expect(
              p.page.getByText(`${total} pts`, { exact: true }).first(),
              `Score cumulé affiché sur la manette de ${p.displayName}`
            ).toBeVisible({ timeout: 8000 })
          })
        )

        // 8. Top 9 provisoire de l'hôte = la base (D107)
        if (standings.length > 0) {
          const top9 = host.getByText('🏆 Top 9 Provisoire').locator('..')
          await expect(top9).toBeVisible({ timeout: 8000 })
          for (const s of standings.slice(0, 9)) {
            await expect(top9).toContainText(`${s.total_score} pts`)
          }
        }
        log(
          `${round.label} — scores: ${standings
            .map((s) => `${s.nickname.replace(/^\[#[^\]]+\]/, '')}=${s.total_score}`)
            .join(', ')}`
        )

        advance = async () => {
          await revealButton.click()
        }
      })
    }

    // ───────────────────────── Podium & analyse ─────────────────────────
    await test.step('Podium final et analyse sur l’hôte et les 4 manettes', async () => {
      await advance()

      const { data: allAnswers } = await db
        .from('quiz_answers')
        .select('participant_id, score')
        .in('participant_id', participantIds)
      const standings = await fetchStandings(gameId!)

      expect(
        standings.map((s) => s.participant_id).sort(),
        'Les 4 joueurs doivent figurer au classement final'
      ).toEqual([...participantIds].sort())
      for (const s of standings) {
        const sum = (allAnswers ?? [])
          .filter((a) => a.participant_id === s.participant_id)
          .reduce((acc, a) => acc + (a.score ?? 0), 0)
        expect(s.total_score, `Total de ${s.nickname}`).toBe(sum)
      }

      // Hôte : podium, classement complet, débrief
      await expect(host.getByText('📊 Classement Général Complet')).toBeVisible({ timeout: 15_000 })
      const ranking = host.getByText('📊 Classement Général Complet').locator('..')
      for (const s of standings) {
        const name = s.nickname.replace(/^\[#[^\]]+\]/, '')
        await expect(ranking).toContainText(name)
        await expect(ranking).toContainText(String(s.total_score))
      }
      const rankingText = (await ranking.innerText()).replace(/\s+/g, ' ')
      const positions = standings.map((s) => rankingText.indexOf(s.nickname.replace(/^\[#[^\]]+\]/, '')))
      expect(positions, 'Ordre du classement hôte = ordre des scores').toEqual([...positions].sort((a, b) => a - b))

      const debrief = host.getByText('🎬 Le Débrief du Réalisateur & Trophées').locator('../..')
      await expect(debrief.locator('h3')).toBeVisible({ timeout: 90_000 })
      await expect(debrief.locator('h3')).not.toBeEmpty()
      await expect(host.getByText('🏅 Cérémonie des Awards Spéciaux')).toBeVisible()
      log(`débrief hôte: ${await debrief.locator('h3').innerText()}`)

      // Manettes : rang et score final de chacun
      await Promise.all(
        players.map(async (p) => {
          const idx = standings.findIndex((s) => s.participant_id === p.participantId)
          const mine = standings[idx]
          await expect(p.page.getByText(`Bravo ${p.displayName} !`)).toBeVisible({ timeout: 15_000 })
          await expect(p.page.getByText(`#${idx + 1} / ${PLAYER_COUNT}`)).toBeVisible({ timeout: 15_000 })
          await expect(p.page.getByText(`${mine.total_score} pts`, { exact: true }).first()).toBeVisible()
          await expect(p.page.getByText('📊 Classement Général Complet')).toBeVisible()
          await expect(
            p.page.getByText('🎬 Le Débrief du Réalisateur & Trophées').locator('../..').locator('h3')
          ).toBeVisible({ timeout: 90_000 })
        })
      )
    })

    expect(errors, 'Aucune erreur JS ni alerte sur les 5 écrans').toEqual([])
  } finally {
    if (timeline.length > 0) {
      log(`cadencement:
${JSON.stringify(timeline, null, 2)}`)
      await test.info().attach('cadencement.json', {
        body: JSON.stringify(timeline, null, 2),
        contentType: 'application/json',
      })
    }
    for (const ctx of contexts) await ctx.close().catch(() => {})
    if (gameId && !process.env.E2E_KEEP_GAME) {
      await db.from('quiz_games').delete().eq('id', gameId)
      if (lightPackId) await db.from('quiz_sets').delete().eq('id', lightPackId)
    }
  }
}
