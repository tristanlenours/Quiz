/**
 * Moteur pur du mini-jeu Party-Game TV « 🕺 Downing Street Groove » (D71, D89).
 *
 * Principe (esprit Lapins Crétins / 1, 2, 3 Soleil) :
 * - Course de 100 m dans le couloir du 10 Downing Street jusqu'au bas de l'escalier (max 60 s).
 * - Deux variantes au choix avant de démarrer (D89) :
 *   1. « Aux pouces » (`thumbs`) : alterner GAUCHE (L) et DROITE (R) sur l'écran.
 *   2. « Téléphone en poche » (`pocket`) : glisser le téléphone écran allumé dans sa poche
 *      (ou contre sa hanche) et se déhancher de droite à gauche (accéléromètre 3D).
 * - La musique baisse (`warning`), puis la secrétaire apparaît dans l'encadrement de la porte
 *   (`watching`) : tout pas au-delà de la grâce (250 ms aux pouces, 650 ms en poche) est
 *   sanctionné par un flagrant délit (-8 m + gel de honte de 2,5 s).
 * - Une fois sur deux, la musique repart alors qu'elle est toujours là à juger (`lingering`, D75) :
 *   repartir danser avant qu'elle ne s'en aille est sanctionné de la même façon, sans grâce.
 */

const CHARACTER_META: Record<string, { name: string; emoji: string }> = {
  david: { name: 'Le Premier Ministre', emoji: '🕺' },
  natalie: { name: 'Natalie', emoji: '☕' },
  billy_mack: { name: 'Billy Mack', emoji: '🎸' },
  mark: { name: 'Mark', emoji: '🪧' },
  juliet: { name: 'Juliet', emoji: '😁' },
  jamie: { name: 'Jamie', emoji: '📖' },
  aurelia: { name: 'Aurélia', emoji: '🇵🇹' },
  karen: { name: 'Karen', emoji: '💿' },
  harry: { name: 'Harry', emoji: '📿' },
  sam: { name: 'Sam', emoji: '🥁' },
  joanna: { name: 'Joanna', emoji: '🎤' },
  rufus: { name: 'Rufus', emoji: '🎁' },
  colin: { name: 'Colin', emoji: '🍕' },
  mia: { name: 'Mia', emoji: '😈' },
  john: { name: 'John', emoji: '🎬' },
}

function formatRacerIdentity(r: RacerState): {
  name: string
  emoji: string
  imageUrl?: string
} {
  const m = r.nickname.match(/^\[#([a-z0-9_]+)\](.*)$/i)
  const avatarId = r.avatarId || (m ? m[1].toLowerCase() : null)
  const custom = (m ? m[2] : r.nickname).trim()
  const meta = avatarId ? CHARACTER_META[avatarId] : undefined
  if (meta) {
    const label =
      custom && custom.toLowerCase() !== meta.name.toLowerCase()
        ? `${custom} (${meta.name})`
        : meta.name
    return {
      name: label,
      emoji: meta.emoji,
      imageUrl: `https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/love-actually/${avatarId}.png`,
    }
  }
  return { name: custom || 'Danseur', emoji: '🕺' }
}

/** Marqueur dans `quiz_games.current_question_sequence` identifiant une session Downing Street Groove */
export const GROOVE_SEQUENCE_MARKER = -1

export const FINISH_DISTANCE = 100
export const RACE_DURATION_SEC = 60
export const COUNTDOWN_DURATION_SEC = 3
export const POCKET_COUNTDOWN_DURATION_SEC = 5
export const FINAL_SPRINT_SEC = 5

export const WARNING_DURATION_MS = 1100
export const GRACE_PERIOD_MS = 250
export const POCKET_GRACE_PERIOD_MS = 650
export const MIN_THUMB_STEP_INTERVAL_MS = 100
export const MIN_POCKET_STEP_INTERVAL_MS = 220
export const STUN_DURATION_MS = 2500
export const PENALTY_METERS = 8
export const COMPOSURE_BONUS_METERS = 2
/** Bonus multiplicatif maximal lié à l'amplitude du déhanché en poche (+65 %, D93) */
export const POCKET_AMPLITUDE_MAX_BONUS = 0.65

export type GrooveControlMode = 'thumbs' | 'pocket'

export function getCountdownDurationSec(mode: GrooveControlMode): number {
  return mode === 'pocket'
    ? POCKET_COUNTDOWN_DURATION_SEC
    : COUNTDOWN_DURATION_SEC
}

export function getGracePeriodMs(mode: GrooveControlMode): number {
  return mode === 'pocket' ? POCKET_GRACE_PERIOD_MS : GRACE_PERIOD_MS
}

export function getMinStepIntervalMs(mode: GrooveControlMode): number {
  return mode === 'pocket'
    ? MIN_POCKET_STEP_INTERVAL_MS
    : MIN_THUMB_STEP_INTERVAL_MS
}

export type DoorState = 'dancing' | 'warning' | 'watching' | 'lingering'

/** Probabilité que la secrétaire s'attarde alors que la musique repart (D75) */
export const LINGER_CHANCE = 0.5
export const LINGER_MIN_MS = 900
export const LINGER_MAX_MS = 1700

/** La secrétaire est dans l'encadrement de la porte : il faut rester figé */
export function isLadyPresent(state: DoorState): boolean {
  return state === 'watching' || state === 'lingering'
}
export type GroovePhase = 'lobby' | 'countdown' | 'racing' | 'result'
export type StepSide = 'L' | 'R'

export interface RacerState {
  participantId: string
  nickname: string
  avatarId: string | null
  distance: number
  lastSide: StepSide | null
  lastStepAtMs: number
  combo: number
  maxCombo: number
  totalSteps: number
  caughtCount: number
  composureCount: number
  dancedInCurrentPhase: boolean
  caughtInCurrentPhase: boolean
  stunnedUntilMs: number
  finishedAtMs: number | null
  lastPose: string
}

export type StepOutcome =
  | 'grooved'
  | 'stumbled'
  | 'throttled'
  | 'caught'
  | 'stunned'
  | 'finished'

export interface GrooveTrophy {
  id: string
  icon: string
  title: string
  winnerName: string
  avatarEmoji: string
  avatarImageUrl?: string
  description: string
}

const DANCE_POSES = ['🕺', '💃', '🪩', '✨', '🎷', '🔥']

export function createInitialRacer(participant: {
  id: string
  nickname: string
  avatar_id?: string | null
}): RacerState {
  return {
    participantId: participant.id,
    nickname: participant.nickname,
    avatarId: participant.avatar_id ?? null,
    distance: 0,
    lastSide: null,
    lastStepAtMs: -Infinity,
    combo: 0,
    maxCombo: 0,
    totalSteps: 0,
    caughtCount: 0,
    composureCount: 0,
    dancedInCurrentPhase: false,
    caughtInCurrentPhase: false,
    stunnedUntilMs: 0,
    finishedAtMs: null,
    lastPose: '🕺',
  }
}

/** Gain en mètres d'un pas selon l'alternance G/D, le combo, le mode et l'amplitude poche (D93) */
export function computeStepGain(
  combo: number,
  alternated: boolean,
  mode: GrooveControlMode = 'thumbs',
  amplitude = 0.5
): number {
  // Même côté deux fois : on compte un, pas deux (0 m, sans sanction, D93)
  if (!alternated) return 0
  if (mode === 'pocket') {
    // Visée ~15 s de course (~25–30 déhanchés), modulée par l'amplitude (×1,00 à ×1,65, D93)
    const base = combo >= 14 ? 3.0 : combo >= 6 ? 2.7 : 2.4
    const amp = Number.isFinite(amplitude)
      ? Math.max(0, Math.min(1, amplitude))
      : 0.5
    return Number((base * (1 + POCKET_AMPLITUDE_MAX_BONUS * amp)).toFixed(2))
  }
  // Visée ~15 s de course (~50–55 pas alternés, plafonnés par MIN_THUMB_STEP_INTERVAL_MS, D93)
  if (combo >= 14) return 1.95
  if (combo >= 6) return 1.75
  return 1.55
}

/** Applique un pas (L ou R) d'un joueur selon l'état actuel de la porte de la secrétaire */
export function applyRacerStep(
  racer: RacerState,
  side: StepSide,
  nowMs: number,
  raceStartMs: number,
  doorState: DoorState,
  doorOpenedAtMs: number,
  controlMode: GrooveControlMode = 'thumbs',
  amplitude = 0.5
): { racer: RacerState; outcome: StepOutcome } {
  if (racer.finishedAtMs !== null) {
    return { racer, outcome: 'finished' }
  }

  if (nowMs < racer.stunnedUntilMs) {
    return { racer, outcome: 'stunned' }
  }

  const graceMs = getGracePeriodMs(controlMode)

  // Porte ouverte au-delà de la fenêtre de grâce, ou reparti trop tôt alors qu'elle
  // est toujours là : PRIS EN FLAGRANT DÉLIT ! (vérifié avant le plafond de cadence)
  if (
    (doorState === 'watching' && nowMs - doorOpenedAtMs > graceMs) ||
    doorState === 'lingering'
  ) {
    const updated: RacerState = {
      ...racer,
      distance: Math.max(
        0,
        Number((racer.distance - PENALTY_METERS).toFixed(2))
      ),
      lastSide: null,
      lastStepAtMs: nowMs,
      combo: 0,
      caughtCount: racer.caughtCount + 1,
      caughtInCurrentPhase: true,
      stunnedUntilMs: nowMs + STUN_DURATION_MS,
      lastPose: '😱',
    }
    return { racer: updated, outcome: 'caught' }
  }

  // Même côté deux fois de suite : on compte un, pas deux — ignoré sans casser le combo
  // ni consommer le délai anti-spam (D93).
  if (racer.lastSide !== null && racer.lastSide === side) {
    return { racer, outcome: 'stumbled' }
  }

  // Anti-bourrinage (D90, assoupli D93) : plafonne la cadence pour empêcher de finir avant la secrétaire
  const minInterval = getMinStepIntervalMs(controlMode)
  if (nowMs - racer.lastStepAtMs < minInterval) {
    return { racer, outcome: 'throttled' }
  }

  const nextCombo = racer.combo + 1
  const gain = computeStepGain(nextCombo, true, controlMode, amplitude)
  const nextDistance = Math.min(
    FINISH_DISTANCE,
    Number((racer.distance + gain).toFixed(2))
  )
  const reachedFinish = nextDistance >= FINISH_DISTANCE
  const elapsedMs = Math.max(100, nowMs - raceStartMs)

  const pose = reachedFinish
    ? '🏆'
    : DANCE_POSES[nextCombo % DANCE_POSES.length]

  const updated: RacerState = {
    ...racer,
    distance: nextDistance,
    lastSide: side,
    lastStepAtMs: nowMs,
    combo: nextCombo,
    maxCombo: Math.max(racer.maxCombo, nextCombo),
    totalSteps: racer.totalSteps + 1,
    dancedInCurrentPhase: true,
    finishedAtMs: reachedFinish ? elapsedMs : null,
    lastPose: pose,
  }

  return {
    racer: updated,
    outcome: reachedFinish ? 'finished' : 'grooved',
  }
}

/**
 * Quand la secrétaire referme la porte (`watching` -> `dancing`), récompense les joueurs
 * qui ont dansé puis gardé un sang-froid exemplaire sans se faire griller (+2 m).
 * Réinitialise `lastSide` pour pouvoir repartir indifféremment à gauche ou à droite (D93).
 */
export function applyDoorCloseComposureBonus(
  racers: RacerState[],
  nowMs: number
): RacerState[] {
  return racers.map((r) => {
    if (r.finishedAtMs !== null) return r
    const earnedBonus =
      r.dancedInCurrentPhase &&
      !r.caughtInCurrentPhase &&
      nowMs >= r.stunnedUntilMs
    const nextDistance = earnedBonus
      ? Math.min(
          FINISH_DISTANCE - 0.5,
          Number((r.distance + COMPOSURE_BONUS_METERS).toFixed(2))
        )
      : r.distance
    return {
      ...r,
      distance: Math.max(r.distance, nextDistance),
      lastSide: null,
      composureCount: earnedBonus ? r.composureCount + 1 : r.composureCount,
      dancedInCurrentPhase: false,
      caughtInCurrentPhase: false,
      lastPose: earnedBonus ? '🧐' : r.lastPose,
    }
  })
}

/** Classe les coureurs : arrivés d'abord (par temps), puis par distance, puis moins de flags */
export function rankRacers(racers: RacerState[]): RacerState[] {
  return [...racers].sort((a, b) => {
    if (a.finishedAtMs !== null && b.finishedAtMs !== null) {
      return a.finishedAtMs - b.finishedAtMs
    }
    if (a.finishedAtMs !== null) return -1
    if (b.finishedAtMs !== null) return 1
    if (b.distance !== a.distance) return b.distance - a.distance
    if (a.caughtCount !== b.caughtCount) return a.caughtCount - b.caughtCount
    return b.maxCombo - a.maxCombo
  })
}

/** Calcule les 4 trophées spéciaux de fin de course Downing Street Groove */
export function computeGrooveTrophies(
  racers: RacerState[],
  controlMode: GrooveControlMode = 'thumbs'
): GrooveTrophy[] {
  if (racers.length === 0) return []
  const trophies: GrooveTrophy[] = []

  const labelOf = (r: RacerState) => formatRacerIdentity(r)

  // 1. Roi / Reine du Déhanché (meilleur combo)
  const bestCombo = [...racers].sort((a, b) => b.maxCombo - a.maxCombo)[0]
  if (bestCombo && bestCombo.maxCombo > 0) {
    const info = labelOf(bestCombo)
    trophies.push({
      id: 'groove_king',
      icon: '🪩',
      title: 'Roi du Déhanché Ministériel',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description: `Un enchaînement hypnotique de ${bestCombo.maxCombo} pas alternés sans trébucher dans le couloir !`,
    })
  }

  // 2. Grillé par la Secrétaire (le plus de flags)
  const mostCaught = [...racers].sort(
    (a, b) => b.caughtCount - a.caughtCount
  )[0]
  if (mostCaught && mostCaught.caughtCount > 0) {
    const info = labelOf(mostCaught)
    trophies.push({
      id: 'caught_red_handed',
      icon: '🚨',
      title: 'Pris la Main dans le Dossier',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description: `Surpris ${mostCaught.caughtCount} fois en plein déhanché alors que la porte du bureau était grande ouverte !`,
    })
  }

  // 3. Sang-Froid Britannique (le plus de bonus de sang-froid ou 0 flag avec distance > 20 m)
  const coolest = [...racers]
    .filter((r) => r.distance > 10 || r.totalSteps > 5)
    .sort((a, b) => {
      if (a.caughtCount !== b.caughtCount) return a.caughtCount - b.caughtCount
      if (b.composureCount !== a.composureCount)
        return b.composureCount - a.composureCount
      return b.distance - a.distance
    })[0]
  if (coolest) {
    const info = labelOf(coolest)
    trophies.push({
      id: 'british_composure',
      icon: '🧐',
      title: 'Flegme de Downing Street',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description:
        coolest.caughtCount === 0
          ? `Zéro flagrant délit sur toute la course (${coolest.composureCount} poses sérieuses impeccables) !`
          : `A su reprendre un air ministériel ${coolest.composureCount} fois pile au moment où la porte s'ouvrait.`,
    })
  }

  // 4. Turbo des Pouces / Hanches Supersoniques (le plus grand nombre de pas envoyés)
  const mostSteps = [...racers].sort((a, b) => b.totalSteps - a.totalSteps)[0]
  if (mostSteps && mostSteps.totalSteps > 0) {
    const info = labelOf(mostSteps)
    trophies.push({
      id: 'thumb_turbo',
      icon: '⚡',
      title:
        controlMode === 'pocket'
          ? 'Hanches Supersoniques'
          : 'Turbo des Pouces en Feu',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description:
        controlMode === 'pocket'
          ? `${mostSteps.totalSteps} déhanchés endiablés détectés en poche sur le tapis rouge de la résidence officielle !`
          : `${mostSteps.totalSteps} pas frénétiques envoyés sur le tapis rouge de la résidence officielle !`,
    })
  }

  return trophies
}

/** Génère la chronique humoristique déterministe de fin de course (100 % sans spoil des quiz) */
export function buildGrooveChronicle(racers: RacerState[]): string {
  const ranked = rankRacers(racers)
  if (ranked.length === 0) {
    return 'Le couloir officiel est resté étrangement calme ce soir.'
  }

  const winner = ranked[0]
  const winnerIdentity = formatRacerIdentity(winner)
  const timeLabel =
    winner.finishedAtMs !== null
      ? `en ${(winner.finishedAtMs / 1000).toFixed(1)} s`
      : `avec ${Math.round(winner.distance)} m parcourus`

  const totalCaught = racers.reduce((acc, r) => acc + r.caughtCount, 0)
  const runnerUp = ranked[1]
  const runnerUpText = runnerUp
    ? ` Juste derrière, ${formatRacerIdentity(runnerUp).name} termine à ${Math.round(runnerUp.distance)} m.`
    : ''

  const caughtText =
    totalCaught === 0
      ? 'Miracle diplomatique : personne ne s’est fait surprendre par l’ouverture de la porte !'
      : `Au total, le secrétariat a surpris ${totalCaught} déhanché${totalCaught > 1 ? 's' : ''} illicite${totalCaught > 1 ? 's' : ''} entre deux réunions d’État.`

  return `Quel spectacle dans les couloirs officiels ! ${winnerIdentity.name} décroche la victoire ${timeLabel} grâce à un combo maximal de ${winner.maxCombo} pas.${runnerUpText} ${caughtText}`
}

// =============================================================================
// DÉTECTEUR DE DÉHANCHÉ EN POCHE (D89) — Pur, sans DOM, invariant à l'orientation
// =============================================================================

export interface MotionVec3 {
  x: number | null
  y: number | null
  z: number | null
}

export interface HipMotionSample {
  acceleration?: MotionVec3 | null
  accelerationIncludingGravity?: MotionVec3 | null
  timestampMs: number
}

export interface HipSwayResult {
  step: StepSide | null
  /** Amplitude normalisée du pas émis (0 = juste au seuil, 1 = grand déhanché ample, D93) */
  amplitude: number
  /** Intensité horizontale normalisée (0..1) pour la jauge visuelle */
  intensity: number
  /** Direction signée normalisée (-1..1) : négatif = gauche, positif = droite */
  signedLevel: number
}

export interface HipSwayDetector {
  push: (sample: HipMotionSample) => HipSwayResult
  reset: () => void
}

/** Seuil d'accélération horizontale lissée (m/s²) pour valider un déhanché (repos < 0,8 m/s²) */
export const HIP_SWAY_THRESHOLD = 2.6
/** Accélération horizontale lissée (m/s²) correspondant à l'amplitude maximale (1,0, D93) */
export const HIP_SWAY_MAX_AMPLITUDE_ACCEL = 7.5
/** Seuil de retour au centre (hystérésis) avant de réarmer le même côté */
export const HIP_SWAY_RESET_THRESHOLD = 1.0
/** Seuil omnidirectionnel si le joueur change brutalement d'axe ou bouge pendant un freeze */
export const HIP_SWAY_OMNI_THRESHOLD = 3.8
/** Délai minimal entre deux déhanchés détectés (anti-rebond de poche et anti-bourrinage, D90/D93) */
export const HIP_SWAY_MIN_INTERVAL_MS = MIN_POCKET_STEP_INTERVAL_MS
/** Fenêtre maximale (ms) pour capturer le pic d'amplitude d'un déhanché (D93) */
const HIP_SWAY_PEAK_WINDOW_MS = 75

function normalizeSwayAmplitude(peakAccel: number): number {
  const span = HIP_SWAY_MAX_AMPLITUDE_ACCEL - HIP_SWAY_THRESHOLD
  if (span <= 0) return 0.5
  return Number(
    Math.max(0, Math.min(1, (peakAccel - HIP_SWAY_THRESHOLD) / span)).toFixed(2)
  )
}

interface Vec3 {
  x: number
  y: number
  z: number
}

function readVec3(v?: MotionVec3 | null): Vec3 | null {
  if (!v) return null
  const { x, y, z } = v
  if (
    typeof x !== 'number' &&
    typeof y !== 'number' &&
    typeof z !== 'number'
  ) {
    return null
  }
  const nx = typeof x === 'number' && Number.isFinite(x) ? x : 0
  const ny = typeof y === 'number' && Number.isFinite(y) ? y : 0
  const nz = typeof z === 'number' && Number.isFinite(z) ? z : 0
  return { x: nx, y: ny, z: nz }
}

function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

function vecNorm(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z)
}

function vecNormalize(v: Vec3): Vec3 | null {
  const n = vecNorm(v)
  if (n < 1e-4) return null
  return { x: v.x / n, y: v.y / n, z: v.z / n }
}

/**
 * Détecte les déhanchés gauche / droite avec un téléphone en poche (ou tenu contre la hanche),
 * quelle que soit son orientation (vertical, à l'envers, écran vers la cuisse ou incliné).
 *
 * Principe :
 * 1. Estime le vecteur gravité par filtre passe-bas pour isoler le plan horizontal.
 * 2. Projette l'accélération linéaire dans ce plan horizontal et suit dynamiquement l'axe
 *    principal de balancement des hanches.
 * 3. Applique un lissage EMA + hystérésis + délai anti-rebond pour ignorer la respiration
 *    ou les micro-tremblements tout en déclenchant L / R à chaque vrai coup de hanche.
 */
export function createHipSwayDetector(): HipSwayDetector {
  let gravity: Vec3 | null = null
  let swayAxis: Vec3 | null = null
  let smoothSigned = 0
  let smoothMag = 0
  let latchedSide: StepSide | null = null
  let lastEmittedSide: StepSide | null = null
  let lastStepMs = -Infinity
  let lastSampleMs = -Infinity
  let pendingPeak: {
    side: StepSide
    peak: number
    startedAtMs: number
  } | null = null

  const reset = () => {
    swayAxis = null
    smoothSigned = 0
    smoothMag = 0
    latchedSide = null
    lastEmittedSide = null
    lastStepMs = -Infinity
    lastSampleMs = -Infinity
    pendingPeak = null
  }

  const push = (sample: HipMotionSample): HipSwayResult => {
    const rawWithG = readVec3(sample.accelerationIncludingGravity)
    const rawLinear = readVec3(sample.acceleration)

    const sampleDt =
      Number.isFinite(lastSampleMs) && sample.timestampMs > lastSampleMs
        ? Math.min(200, sample.timestampMs - lastSampleMs)
        : 35
    lastSampleMs = sample.timestampMs

    if (rawWithG) {
      if (!gravity) {
        gravity = { ...rawWithG }
      } else {
        // Constante de temps 280 ms indépendante de la fréquence (20–60 Hz selon iOS/Android)
        const gKeep = Math.exp(-sampleDt / 280)
        const gNew = 1 - gKeep
        gravity = {
          x: gKeep * gravity.x + gNew * rawWithG.x,
          y: gKeep * gravity.y + gNew * rawWithG.y,
          z: gKeep * gravity.z + gNew * rawWithG.z,
        }
      }
    }

    let linear: Vec3 | null = rawLinear
    if (!linear && rawWithG && gravity) {
      linear = {
        x: rawWithG.x - gravity.x,
        y: rawWithG.y - gravity.y,
        z: rawWithG.z - gravity.z,
      }
    }

    if (!linear) {
      return { step: null, amplitude: 0, intensity: 0, signedLevel: 0 }
    }

    // Projection dans le plan horizontal (perpendiculaire à la gravité)
    let horiz = linear
    if (gravity && vecNorm(gravity) > 2) {
      const gHat = vecNormalize(gravity)!
      const verticalComp = vecDot(linear, gHat)
      horiz = {
        x: linear.x - verticalComp * gHat.x,
        y: linear.y - verticalComp * gHat.y,
        z: linear.z - verticalComp * gHat.z,
      }
    }

    const mag = vecNorm(horiz)
    if (mag >= 1.5) {
      const dir = vecNormalize(horiz)
      if (dir) {
        if (!swayAxis) {
          swayAxis = dir
        } else {
          const proj = vecDot(horiz, swayAxis)
          if (Math.abs(proj) < 0.45 * mag) {
            // Le joueur s'est tourné : réaligner l'axe plus vite
            const blended = vecNormalize({
              x: 0.65 * swayAxis.x + 0.35 * dir.x,
              y: 0.65 * swayAxis.y + 0.35 * dir.y,
              z: 0.65 * swayAxis.z + 0.35 * dir.z,
            })
            if (blended) swayAxis = blended
          } else {
            const sign = proj >= 0 ? 1 : -1
            const blended = vecNormalize({
              x: 0.92 * swayAxis.x + 0.08 * sign * dir.x,
              y: 0.92 * swayAxis.y + 0.08 * sign * dir.y,
              z: 0.92 * swayAxis.z + 0.08 * sign * dir.z,
            })
            if (blended) swayAxis = blended
          }
        }
      }
    }

    const signed = swayAxis ? vecDot(horiz, swayAxis) : 0
    // Lissage temporel (tau = 35 ms) : rejette les pics isolés à 60 Hz sans ralentir les vrais coups de hanche
    const sigKeep = Math.exp(-sampleDt / 35)
    const sigNew = 1 - sigKeep
    smoothSigned = sigKeep * smoothSigned + sigNew * signed
    smoothMag = sigKeep * smoothMag + sigNew * mag

    // Hystérésis : réarmer une fois revenu près du centre
    if (latchedSide === 'R' && smoothSigned < HIP_SWAY_RESET_THRESHOLD) {
      latchedSide = null
    } else if (latchedSide === 'L' && smoothSigned > -HIP_SWAY_RESET_THRESHOLD) {
      latchedSide = null
    }

    const dt = sample.timestampMs - lastStepMs
    let step: StepSide | null = null
    let amplitude = 0

    // Si un déhanché est en cours de mesure de crête (D93), suivre son pic puis l'émettre
    if (pendingPeak) {
      const currentMag =
        pendingPeak.side === 'R' ? Math.max(0, smoothSigned) : Math.max(0, -smoothSigned)
      if (currentMag > pendingPeak.peak) {
        pendingPeak.peak = currentMag
      }
      const peakElapsed = sample.timestampMs - pendingPeak.startedAtMs
      if (currentMag < pendingPeak.peak * 0.92 || peakElapsed >= HIP_SWAY_PEAK_WINDOW_MS) {
        step = pendingPeak.side
        amplitude = normalizeSwayAmplitude(pendingPeak.peak)
        latchedSide = pendingPeak.side
        lastEmittedSide = pendingPeak.side
        lastStepMs = sample.timestampMs
        pendingPeak = null
      }
    } else if (
      smoothSigned >= HIP_SWAY_THRESHOLD &&
      latchedSide !== 'R' &&
      dt >= HIP_SWAY_MIN_INTERVAL_MS
    ) {
      pendingPeak = {
        side: 'R',
        peak: smoothSigned,
        startedAtMs: sample.timestampMs,
      }
    } else if (
      smoothSigned <= -HIP_SWAY_THRESHOLD &&
      latchedSide !== 'L' &&
      dt >= HIP_SWAY_MIN_INTERVAL_MS
    ) {
      pendingPeak = {
        side: 'L',
        peak: -smoothSigned,
        startedAtMs: sample.timestampMs,
      }
    } else if (
      smoothMag >= HIP_SWAY_OMNI_THRESHOLD &&
      dt >= HIP_SWAY_MIN_INTERVAL_MS * 1.4
    ) {
      const nextSide: StepSide = lastEmittedSide === 'L' ? 'R' : 'L'
      step = nextSide
      amplitude = normalizeSwayAmplitude(smoothMag)
      latchedSide = nextSide
      lastEmittedSide = nextSide
      lastStepMs = sample.timestampMs
      const dir = vecNormalize(horiz)
      if (dir) swayAxis = dir
    }

    const scale = HIP_SWAY_THRESHOLD * 1.5
    return {
      step,
      amplitude,
      intensity: Math.min(1, Math.max(0, smoothMag / scale)),
      signedLevel: Math.max(-1, Math.min(1, smoothSigned / scale)),
    }
  }

  return { push, reset }
}
