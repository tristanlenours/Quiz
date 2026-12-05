/**
 * Moteur pur du mini-jeu Party-Game TV « 🎁 L'Emballage de trop » (D100).
 *
 * Principe (Stop ou Encore / Sang-froid chez Selfridges) :
 * - 5 manches express (~10–15 s chacune, ~1 min 15 au total).
 * - À chaque manche, Rufus ajoute couche après couche au paquet cadeau (jusqu'à 10 étapes),
 *   faisant grimper exponentiellement la valeur du paquet (+100 à +3 360 pts).
 * - À tout moment (à partir de la couche 3), Karen peut surgir devant le comptoir :
 *   - Tous ceux qui ont appuyé sur « Prendre le paquet et fuir » avant son arrivée
 *     (avec grâce réseau de 220 ms) sécurisent la valeur affichée au moment de leur fuite.
 *   - Tous ceux encore devant le comptoir quand Karen débarque sont GRILLÉS (0 pt sur la manche).
 *   - Le(s) dernier(s) survivant(s) ayant fui juste avant Karen décroche(nt) le bonus
 *     « 🧊 Nerfs d'acier » (+250 pts).
 * - Des faux départs (silhouette de Karen qui passe dans l'allée puis repart) piègent
 *   les joueurs les plus nerveux.
 * - Zéro végétal mentionné dans les couches : zéro spoil de la question 14 du Grand Quiz.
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

export function formatWrapPlayerIdentity(p: {
  nickname: string
  avatarId: string | null
}): {
  name: string
  emoji: string
  imageUrl?: string
} {
  const m = p.nickname.match(/^\[#([a-z0-9_]+)\](.*)$/i)
  const avatarId = p.avatarId || (m ? m[1].toLowerCase() : null)
  const custom = (m ? m[2] : p.nickname).trim()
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
  return { name: custom || 'Client', emoji: '🎁' }
}

/** Marqueur dans `quiz_games.current_question_sequence` identifiant une session L'Emballage de trop */
export const WRAP_SEQUENCE_MARKER = -2

export const TOTAL_WRAP_ROUNDS = 5
export const WRAP_COUNTDOWN_SEC = 3
export const WRAP_GRACE_MS = 220
export const STEEL_NERVES_BONUS = 250
export const STEEL_NERVES_TIE_WINDOW_MS = 350
export const ROUND_END_PAUSE_MS = 4600

export type WrapPhase = 'lobby' | 'countdown' | 'wrapping' | 'round_end' | 'result'
/**
 * État de Karen sur la TV (D101) :
 * - `calm` : au calme (position indiquée par le radar `KarenProximity`)
 * - `feint` : fausse alerte lisible — Karen passe de profil vers les vitrines (distraite)
 * - `false_alarm` : elle repart vers un autre rayon (« Ouf ! »)
 * - `spotting` : VRAIE ALERTE — elle pivote face au comptoir et ouvre la fenêtre réflexe !
 * - `busted` : elle arrive devant le comptoir (grillé pour ceux qui n'ont pas fui)
 */
export type KarenAlertState = 'calm' | 'feint' | 'false_alarm' | 'spotting' | 'busted'
export type KarenProximity = 'far' | 'aisle' | 'near'
export type PlayerRoundStatus = 'waiting' | 'fled' | 'busted'

export const FEINT_LINES = [
  '🧣 « Oh, joli cachemire… »',
  '✨ « Tiens, de jolies bougies… »',
  '🧤 « Il me faut des gants ! »',
]

/**
 * Durée de la fenêtre réflexe (ms) quand Karen repère le comptoir (`spotting`, D101).
 * Plus le paquet est gros, plus le réflexe exigé se resserre : 950 ms → 430 ms.
 */
export function getReflexWindowMs(layer: number): number {
  const l = Math.max(1, Math.min(10, Math.round(layer)))
  if (l <= 4) return 950
  if (l === 5) return 800
  if (l === 6) return 680
  if (l === 7) return 580
  if (l === 8) return 500
  return 430
}

/**
 * Calcule la proximité visible de Karen dans l'allée Selfridges (radar TV, D101) :
 * le joueur la voit progresser du rayon écharpes -> allée -> derrière l'arbre.
 */
export function getKarenProximityForLayer(
  layer: number,
  bustAtLayer: number | null,
  karenAlert: KarenAlertState = 'calm',
): KarenProximity {
  if (
    karenAlert === 'feint' ||
    karenAlert === 'spotting' ||
    karenAlert === 'busted'
  ) {
    return 'near'
  }
  if (bustAtLayer !== null) {
    const remaining = bustAtLayer - layer
    if (remaining <= 2) return 'near'
    if (remaining <= 4) return 'aisle'
    return 'far'
  }
  // Manche jackpot (Karen ne surgit pas) : elle s'approche quand même pour la tension !
  if (layer >= 6) return 'near'
  if (layer >= 3) return 'aisle'
  return 'far'
}

export interface WrapLayer {
  level: number
  label: string
  emoji: string
  rufusLine: string
  deltaPoints: number
  totalPoints: number
  /** Niveau de tension visuel 0..1 */
  tension: number
}

/**
 * 10 couches d'emballage de plus en plus extravagantes (100 % sans végétaux : zéro spoil Q14).
 */
export const WRAP_LAYERS: WrapLayer[] = [
  {
    level: 1,
    label: 'Écrin velours',
    emoji: '💍',
    rufusLine: '« Un écrin de velours pour commencer… »',
    deltaPoints: 100,
    totalPoints: 100,
    tension: 0.1,
  },
  {
    level: 2,
    label: 'Papier de soie doré',
    emoji: '✨',
    rufusLine: '« Attendez, du papier de soie ! Ce ne sera pas long… »',
    deltaPoints: 120,
    totalPoints: 220,
    tension: 0.2,
  },
  {
    level: 3,
    label: 'Boîte cadeau luxe',
    emoji: '📦',
    rufusLine: '« Il faut une boîte pour protéger la boîte ! »',
    deltaPoints: 150,
    totalPoints: 370,
    tension: 0.32,
  },
  {
    level: 4,
    label: 'Ruban satiné',
    emoji: '🎗️',
    rufusLine: '« Juste un petit ruban bien tendu… »',
    deltaPoints: 190,
    totalPoints: 560,
    tension: 0.45,
  },
  {
    level: 5,
    label: 'Double nœud baroque',
    emoji: '🎀',
    rufusLine: '« Un nœud royal, ne bougez surtout pas ! »',
    deltaPoints: 240,
    totalPoints: 800,
    tension: 0.58,
  },
  {
    level: 6,
    label: 'Pluie de paillettes',
    emoji: '🌟',
    rufusLine: '« Une pincée de poussière d’étoiles… »',
    deltaPoints: 300,
    totalPoints: 1100,
    tension: 0.7,
  },
  {
    level: 7,
    label: 'Sac doré Selfridges',
    emoji: '🛍️',
    rufusLine: '« Et son sac assorti, bien évidemment ! »',
    deltaPoints: 380,
    totalPoints: 1480,
    tension: 0.8,
  },
  {
    level: 8,
    label: 'Clochette en argent',
    emoji: '🔔',
    rufusLine: '« Pour que ça tinte joliment le 25 décembre ! »',
    deltaPoints: 480,
    totalPoints: 1960,
    tension: 0.88,
  },
  {
    level: 9,
    label: 'Sceau de cire royal',
    emoji: '👑',
    rufusLine: '« Presque fini, je vous le promets ! »',
    deltaPoints: 600,
    totalPoints: 2560,
    tension: 0.95,
  },
  {
    level: 10,
    label: 'Chef-d’œuvre Absolu',
    emoji: '🎁',
    rufusLine: '« LA PERFECTION ! Emballé avec amour ! »',
    deltaPoints: 800,
    totalPoints: 3360,
    tension: 1.0,
  },
]

export const MAX_WRAP_LAYER = WRAP_LAYERS.length

export function getLayerInfo(level: number): WrapLayer {
  const clamped = Math.max(1, Math.min(MAX_WRAP_LAYER, Math.round(level)))
  return WRAP_LAYERS[clamped - 1]
}

export interface WrapPlayerState {
  participantId: string
  nickname: string
  avatarId: string | null
  totalScore: number
  roundStatus: PlayerRoundStatus
  /** Score encaissé sur la manche en cours (sans le bonus Nerfs d'acier avant résolution) */
  roundScore: number
  /** Bonus Nerfs d'acier reçu sur la manche en cours */
  roundBonus: number
  /** Couche à laquelle le joueur a fui sur la manche en cours */
  fledAtLayer: number | null
  /** Horodatage de la fuite dans la manche en cours */
  fledAtMs: number | null
  /** Historique des scores par manche (0 si grillé) */
  roundHistory: number[]
  bustedCount: number
  fledCount: number
  steelNervesCount: number
  bestSingleHaul: number
  /** Somme des couches de fuite (pour repérer le plus prudent) */
  totalFledLayerSum: number
}

export interface WrapRoundPlan {
  roundNumber: number
  /**
   * Couche à laquelle Karen surgit (3..10), ou `null` si elle n'arrive jamais
   * (jackpot complet jusqu'à la couche 10).
   */
  bustAtLayer: number | null
  /** Couches sur lesquelles Karen fait une fausse approche derrière l'étalage */
  feintLayers: number[]
  /** Durée d'une couche en ms (légèrement plus nerveuse dans les dernières manches) */
  layerIntervalMs: number
}

export interface WrapTrophy {
  id: string
  icon: string
  title: string
  winnerName: string
  avatarEmoji: string
  avatarImageUrl?: string
  description: string
}

export function createInitialWrapPlayer(participant: {
  id: string
  nickname: string
  avatar_id?: string | null
}): WrapPlayerState {
  return {
    participantId: participant.id,
    nickname: participant.nickname,
    avatarId: participant.avatar_id ?? null,
    totalScore: 0,
    roundStatus: 'waiting',
    roundScore: 0,
    roundBonus: 0,
    fledAtLayer: null,
    fledAtMs: null,
    roundHistory: [],
    bustedCount: 0,
    fledCount: 0,
    steelNervesCount: 0,
    bestSingleHaul: 0,
    totalFledLayerSum: 0,
  }
}

/** Prépare les joueurs pour le début d'une nouvelle manche (sans effacer le cumul) */
export function resetPlayersForNextRound(
  players: WrapPlayerState[],
): WrapPlayerState[] {
  return players.map((p) => ({
    ...p,
    roundStatus: 'waiting',
    roundScore: 0,
    roundBonus: 0,
    fledAtLayer: null,
    fledAtMs: null,
  }))
}

/**
 * Génère le scénario des 5 manches d'une partie avec un mélange garanti de tension :
 * une manche très courte qui surprend, des manches moyennes, et au moins une manche haute.
 */
export function createMatchRoundPlans(
  rng: () => number = Math.random,
): WrapRoundPlan[] {
  // Profils mélangés pour éviter 5 manches identiques (toujours >= 4 pour laisser lire l'approche, D101)
  const bustPool: Array<number | null> = [
    4 + Math.floor(rng() * 2), // manche rapide : couche 4 ou 5
    5 + Math.floor(rng() * 2), // manche tendue : couche 5 ou 6
    6 + Math.floor(rng() * 2), // manche haute : couche 6 ou 7
    8 + Math.floor(rng() * 2), // manche bluff extrême : couche 8 ou 9
    rng() < 0.25 ? null : 5 + Math.floor(rng() * 5), // finale imprévisible (parfois jackpot 10 !)
  ]

  // Mélange de Fisher-Yates sur les 4 premières manches ; on garde la 5e en finale imprévisible
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = bustPool[i]
    bustPool[i] = bustPool[j]
    bustPool[j] = tmp
  }

  return bustPool.map((bustAtLayer, idx) => {
    const roundNumber = idx + 1
    const maxFeintLayer = bustAtLayer !== null ? bustAtLayer - 1 : 9
    const feintCandidates: number[] = []
    for (let l = 2; l <= maxFeintLayer; l++) {
      feintCandidates.push(l)
    }
    const feintLayers: number[] = []
    if (feintCandidates.length > 0) {
      const firstIdx = Math.floor(rng() * feintCandidates.length)
      feintLayers.push(feintCandidates[firstIdx])
      // Une 2e fausse alerte possible sur les manches longues
      if (feintCandidates.length >= 4 && rng() < 0.6) {
        const remaining = feintCandidates.filter(
          (l) => Math.abs(l - feintLayers[0]) >= 2,
        )
        if (remaining.length > 0) {
          feintLayers.push(
            remaining[Math.floor(rng() * remaining.length)],
          )
        }
      }
    }
    feintLayers.sort((a, b) => a - b)

    // Rythme qui accélère légèrement au fil des 5 manches (1 450 ms -> 1 250 ms)
    const layerIntervalMs = Math.max(1200, 1450 - idx * 50)

    return {
      roundNumber,
      bustAtLayer,
      feintLayers,
      layerIntervalMs,
    }
  })
}

export type FleeOutcome = 'fled' | 'already_resolved' | 'too_late'

/**
 * Traite l'appui d'un joueur sur « Prendre le paquet et fuir ! ».
 * Autorise une grâce réseau (`WRAP_GRACE_MS`) si Karen vient tout juste de surgir.
 */
export function applyPlayerFlee(
  player: WrapPlayerState,
  currentLayer: number,
  nowMs: number,
  karenArrivedAtMs: number | null,
): { player: WrapPlayerState; outcome: FleeOutcome } {
  if (player.roundStatus !== 'waiting') {
    return { player, outcome: 'already_resolved' }
  }

  if (
    karenArrivedAtMs !== null &&
    nowMs - karenArrivedAtMs > WRAP_GRACE_MS
  ) {
    return { player, outcome: 'too_late' }
  }

  const layer = getLayerInfo(currentLayer)
  const points = layer.totalPoints

  const updated: WrapPlayerState = {
    ...player,
    totalScore: player.totalScore + points,
    roundStatus: 'fled',
    roundScore: points,
    roundBonus: 0,
    fledAtLayer: layer.level,
    fledAtMs: nowMs,
    fledCount: player.fledCount + 1,
    bestSingleHaul: Math.max(player.bestSingleHaul, points),
    totalFledLayerSum: player.totalFledLayerSum + layer.level,
  }

  return { player: updated, outcome: 'fled' }
}

export interface RoundResolutionResult {
  players: WrapPlayerState[]
  bustedIds: string[]
  steelNervesIds: string[]
  allFledEarly: boolean
  jackpotIds: string[]
}

/**
 * Clôture une manche :
 * - `reason === 'busted'` : Karen arrive, tous les joueurs encore en `waiting` sont grillés (0 pt),
 *   et le(s) dernier(s) ayant fui juste avant elle gagne(nt) le bonus « Nerfs d'acier » (+250 pts).
 * - `reason === 'all_fled'` : tout le monde a fui avant Karen (aucun grillé, pas de bonus Nerfs d'acier).
 * - `reason === 'jackpot'` : la couche 10 est atteinte sans que Karen arrive ; les survivants en
 *   `waiting` empochent automatiquement le Jackpot de la couche 10 (+3 360 pts) + Nerfs d'acier !
 */
export function resolveWrapRound(
  players: WrapPlayerState[],
  reason: 'busted' | 'all_fled' | 'jackpot',
  nowMs: number,
): RoundResolutionResult {
  const bustedIds: string[] = []
  const jackpotIds: string[] = []
  let steelNervesIds: string[] = []

  const jackpotPoints = WRAP_LAYERS[WRAP_LAYERS.length - 1].totalPoints

  // 1. Appliquer le sort des joueurs encore devant le comptoir
  let updated = players.map((p) => {
    if (p.roundStatus === 'waiting') {
      if (reason === 'jackpot') {
        jackpotIds.push(p.participantId)
        return {
          ...p,
          totalScore: p.totalScore + jackpotPoints,
          roundStatus: 'fled' as PlayerRoundStatus,
          roundScore: jackpotPoints,
          fledAtLayer: MAX_WRAP_LAYER,
          fledAtMs: nowMs,
          fledCount: p.fledCount + 1,
          bestSingleHaul: Math.max(p.bestSingleHaul, jackpotPoints),
          totalFledLayerSum: p.totalFledLayerSum + MAX_WRAP_LAYER,
        }
      }
      bustedIds.push(p.participantId)
      return {
        ...p,
        roundStatus: 'busted' as PlayerRoundStatus,
        roundScore: 0,
        roundBonus: 0,
        bustedCount: p.bustedCount + 1,
      }
    }
    return p
  })

  // 2. Bonus « Nerfs d'acier » : dernier(s) joueur(s) à avoir fui juste avant Karen (ou jackpot)
  if (reason === 'busted' || reason === 'jackpot') {
    const fledPlayers = updated.filter(
      (p) => p.roundStatus === 'fled' && p.fledAtMs !== null,
    )
    if (fledPlayers.length > 0) {
      const latestMs = Math.max(...fledPlayers.map((p) => p.fledAtMs!))
      steelNervesIds = fledPlayers
        .filter((p) => latestMs - p.fledAtMs! <= STEEL_NERVES_TIE_WINDOW_MS)
        .map((p) => p.participantId)

      const steelSet = new Set(steelNervesIds)
      updated = updated.map((p) => {
        if (!steelSet.has(p.participantId)) return p
        return {
          ...p,
          totalScore: p.totalScore + STEEL_NERVES_BONUS,
          roundBonus: STEEL_NERVES_BONUS,
          steelNervesCount: p.steelNervesCount + 1,
        }
      })
    }
  }

  // 3. Archiver le résultat de la manche dans l'historique
  updated = updated.map((p) => ({
    ...p,
    roundHistory: [...p.roundHistory, p.roundScore + p.roundBonus],
  }))

  return {
    players: updated,
    bustedIds,
    steelNervesIds,
    allFledEarly: reason === 'all_fled',
    jackpotIds,
  }
}

/** Classe les joueurs : score total décroissant, puis meilleur paquet, puis moins de grillades */
export function rankWrapPlayers(players: WrapPlayerState[]): WrapPlayerState[] {
  return [...players].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
    if (b.bestSingleHaul !== a.bestSingleHaul)
      return b.bestSingleHaul - a.bestSingleHaul
    if (a.bustedCount !== b.bustedCount) return a.bustedCount - b.bustedCount
    return b.steelNervesCount - a.steelNervesCount
  })
}

/** Calcule les 4 trophées spéciaux de fin de partie chez Selfridges (100 % sans spoil) */
export function computeWrapTrophies(players: WrapPlayerState[]): WrapTrophy[] {
  if (players.length === 0) return []
  const trophies: WrapTrophy[] = []

  // 1. Nerfs d'Acier de Selfridges (plus de bonus Nerfs d'acier, ou meilleur score)
  const iceCold = [...players].sort((a, b) => {
    if (b.steelNervesCount !== a.steelNervesCount)
      return b.steelNervesCount - a.steelNervesCount
    return b.bestSingleHaul - a.bestSingleHaul
  })[0]
  if (iceCold && (iceCold.steelNervesCount > 0 || iceCold.bestSingleHaul > 0)) {
    const info = formatWrapPlayerIdentity(iceCold)
    trophies.push({
      id: 'steel_nerves',
      icon: '🧊',
      title: 'Nerfs d’Acier de Selfridges',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description:
        iceCold.steelNervesCount > 0
          ? `A fui à la toute dernière seconde ${iceCold.steelNervesCount} fois juste sous le nez de Karen !`
          : `Un sang-froid exemplaire devant le comptoir le plus lent de Londres.`,
    })
  }

  // 2. Pris la Main dans le Ruban (le plus de fois grillé par Karen)
  const mostBusted = [...players].sort((a, b) => {
    if (b.bustedCount !== a.bustedCount) return b.bustedCount - a.bustedCount
    return a.totalScore - b.totalScore
  })[0]
  if (mostBusted && mostBusted.bustedCount > 0) {
    const info = formatWrapPlayerIdentity(mostBusted)
    trophies.push({
      id: 'busted_by_karen',
      icon: '🚨',
      title: 'Pris la Main dans le Ruban',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description: `Surpris ${mostBusted.bustedCount} fois devant le comptoir en attendant « juste un dernier nœud » !`,
    })
  }

  // 3. Maître du Paquet d'Or (plus gros paquet encaissé en une seule manche)
  const biggestHaul = [...players].sort(
    (a, b) => b.bestSingleHaul - a.bestSingleHaul,
  )[0]
  if (biggestHaul && biggestHaul.bestSingleHaul > 0) {
    const info = formatWrapPlayerIdentity(biggestHaul)
    trophies.push({
      id: 'golden_package',
      icon: '🎁',
      title: 'Maître du Paquet d’Or',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description: `A osé attendre jusqu’à décrocher un paquet record de ${biggestHaul.bestSingleHaul.toLocaleString('fr-FR')} pts en une seule manche !`,
    })
  }

  // 4. Prudence de Gazelle (0 grillé et plus petite moyenne de couche de fuite)
  const cautious = [...players]
    .filter((p) => p.fledCount > 0)
    .sort((a, b) => {
      if (a.bustedCount !== b.bustedCount) return a.bustedCount - b.bustedCount
      const avgA = a.totalFledLayerSum / Math.max(1, a.fledCount)
      const avgB = b.totalFledLayerSum / Math.max(1, b.fledCount)
      return avgA - avgB
    })[0]
  if (cautious) {
    const info = formatWrapPlayerIdentity(cautious)
    const avgLayer = (
      cautious.totalFledLayerSum / Math.max(1, cautious.fledCount)
    ).toFixed(1)
    trophies.push({
      id: 'cautious_shopper',
      icon: '🐇',
      title: 'Client le Plus Prudent',
      winnerName: info.name,
      avatarEmoji: info.emoji,
      avatarImageUrl: info.imageUrl,
      description:
        cautious.bustedCount === 0
          ? `Jamais surpris par Karen ! Fuit en moyenne dès l’étape ${avgLayer} avec un calme olympien.`
          : `Décampe prudemment dès l’étape ${avgLayer} en moyenne avant que Rufus ne sorte les paillettes.`,
    })
  }

  return trophies
}

/** Génère la chronique humoristique déterministe de fin de partie (100 % sans spoil) */
export function buildWrapChronicle(players: WrapPlayerState[]): string {
  const ranked = rankWrapPlayers(players)
  if (ranked.length === 0) {
    return 'Le comptoir d’emballage de Selfridges est resté impeccablement rangé ce soir.'
  }

  const winner = ranked[0]
  const winnerInfo = formatWrapPlayerIdentity(winner)
  const runnerUp = ranked[1]
  const runnerUpText = runnerUp
    ? ` Juste derrière, ${formatWrapPlayerIdentity(runnerUp).name} repart avec ${runnerUp.totalScore.toLocaleString('fr-FR')} pts.`
    : ''

  const totalBusted = players.reduce((acc, p) => acc + p.bustedCount, 0)
  const bustedText =
    totalBusted === 0
      ? 'Exploit historique chez Selfridges : personne ne s’est fait surprendre au comptoir !'
      : `Au total, Karen a grillé ${totalBusted} imprudent${totalBusted > 1 ? 's' : ''} qui n’ont pas su dire stop à Rufus.`

  return `Quelle sueur froide au rayon bijouterie ! ${winnerInfo.name} remporte la partie avec ${winner.totalScore.toLocaleString('fr-FR')} pts (record de ${winner.bestSingleHaul.toLocaleString('fr-FR')} pts sur un seul paquet).${runnerUpText} ${bustedText}`
}
