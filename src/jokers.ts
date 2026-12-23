// UUID v8 réservé au lancement Jokers. Les parties classiques reçoivent un v4.
export function jokerGameId() {
  const id = crypto.randomUUID()
  return id.slice(0, 14) + '8' + id.slice(15)
}

export function isJokerGame(game: {
  id: string
  is_training?: boolean
  play_mode?: string
}) {
  return game.id[14] === '8' && game.is_training && game.play_mode === 'live'
}

// Même départage que lors du tirage, pour que la couronne corresponde au Top 9.
type Standing = { total_score: number | null; participant_id: string | null }
export function compareStandings(a: Standing, b: Standing) {
  return (
    (b.total_score ?? 0) - (a.total_score ?? 0) ||
    (a.participant_id ?? '').localeCompare(b.participant_id ?? '')
  )
}

export const BLOCK_MS = 3000
export const HOURGLASS_MS = 8000
export const WAVE_BONUS = 500
export const MUSHROOM_SCORE = 500

export type SpeedBonusKind = 'hourglass' | 'banana' | 'mushroom'
export const SPEED_BONUSES: readonly SpeedBonusKind[] = [
  'hourglass',
  'banana',
  'mushroom',
]

export function betScore(base: number, elapsed: number) {
  return base === 0 ? -500 : Math.round(base * (elapsed <= 2000 ? 2 : 1.5))
}

// Points avant joker. L'action est nécessaire : 1 500 à 1 525 points viennent
// d'un Pari ×1,5 ou d'une Onde de choc (+500) (D136).
export function baseScore(score: number, action?: string) {
  if (score <= 0) return score
  if (action === 'bet') return Math.round(score / (score >= 2000 ? 2 : 1.5))
  if (action === 'wave') return score - WAVE_BONUS
  return score
}

// Une ligne par joueur et par question révélée, même en cas d'abstention.
// text_answer contient son action POUR LA MANCHE SUIVANTE.
export type Play = {
  id: string
  created_at: string
  participant_id: string
  score: number
  text_answer: string | null
}
export type Round = Play[]

// Le choix du bouclier précède l’action principale, qui seule rend le joueur prêt.
export function needsShieldChoice(playerCount: number, shield: boolean, play?: Play) {
  return playerCount > 1 && shield && !play?.text_answer
}

export function move(p?: Play) {
  return p?.text_answer?.split('+')[0]
}
function protectedByShield(p?: Play) {
  return p?.text_answer?.split('+').includes('shield') ?? false
}

// Détermine de façon reproductible qui a été le plus rapide parmi les bonnes
// réponses de la manche et quel bonus aléatoire (Sablier, Banane, Champi) il gagne.
export function fastestBonus(
  round: Round,
): { participantId: string; bonus: SpeedBonusKind } | null {
  const winners = round.filter((p) => p.score > 0)
  if (!winners.length) return null
  // PostgREST renvoie les dates en UTC. Garder les microsecondes de Postgres
  // que perdrait Date.parse, même si deux joueurs ont le même score.
  const fastest = winners.sort((a, b) => {
    if (a.created_at === b.created_at) return a.id.localeCompare(b.id)
    return a.created_at < b.created_at ? -1 : 1
  })[0]
  const seed = fastest.id || fastest.participant_id
  let hash = 2166136261
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const bonus = SPEED_BONUSES[(hash >>> 0) % SPEED_BONUSES.length]
  return { participantId: fastest.participant_id, bonus }
}

// Les places sont recalculées à la date du tirage, jamais à partir du
// classement actuel. Chaque id de réponse est un UUID aléatoire de Postgres.
export function race(history: Round[], total: number) {
  const scores = new Map<string, number>()
  let recipient: string | undefined
  let leader: string | undefined
  let used = false
  const drawAt = Math.floor((total * 2) / 3)
  history.forEach((round, index) => {
    for (const p of round) {
      scores.set(
        p.participant_id,
        (scores.get(p.participant_id) ?? 0) + p.score,
      )
      if (move(p) === 'wave') used = true
    }
    const points = (p: Play) => scores.get(p.participant_id)!
    const ranking = [...round].sort(
      (a, b) =>
        points(b) - points(a) ||
        a.participant_id.localeCompare(b.participant_id),
    )
    leader = ranking[0]?.participant_id
    if (index + 1 === drawAt && total > 1) {
      const pool = ranking.slice(Math.ceil(ranking.length / 2))
      recipient = pool.sort((a, b) => a.id.localeCompare(b.id))[0]
        ?.participant_id
    }
  })
  return {
    leader,
    recipient,
    available: used ? undefined : recipient,
    drop: history.length === drawAt ? recipient : undefined,
  }
}

export type AttackKind = 'block' | 'wave' | 'hourglass' | 'banana'

function attackKindOn(source: Play, target: string): AttackKind | null {
  if (source.participant_id === target) return null
  const m = move(source)
  if (m === 'wave') return 'wave'
  if (m === 'attack:' + target) return 'block'
  if (m === 'hourglass:' + target) return 'hourglass'
  if (m === 'banana:' + target) return 'banana'
  return null
}

function blockDuration(kind: AttackKind | null) {
  return kind === 'block' || kind === 'wave' ? BLOCK_MS : 0
}

export function attackKindLabel(kind: AttackKind) {
  if (kind === 'wave') return '⚡ Onde de choc (blocage 3 s)'
  if (kind === 'hourglass') return '⏱️ Sablier (8 s max)'
  if (kind === 'banana') return '🍌 Peau de banane (boutons inversés)'
  return '🚀 Fusée (blocage 3 s)'
}

export function effects(round: Round, id: string) {
  const me = round.find((p) => p.participant_id === id)
  const action = move(me)
  const shielded = protectedByShield(me)
  const incomingHits = round
    .map((p) => ({ source: p, kind: attackKindOn(p, id) }))
    .filter((h): h is { source: Play; kind: AttackKind } => h.kind !== null)
  const attackers = incomingHits.map((h) => h.source)
  const incomingMs = Math.max(0, ...incomingHits.map((h) => blockDuration(h.kind)))
  const incomingHourglass = incomingHits.some((h) => h.kind === 'hourglass')
  const incomingBanana = incomingHits.some((h) => h.kind === 'banana')

  // Un renvoi ne se renvoie pas à son tour. Seul le plus long retard compte.
  const reflectedHits = me
    ? round
        .filter((p) => protectedByShield(p))
        .map((p) => ({ target: p, kind: attackKindOn(me, p.participant_id) }))
        .filter((h): h is { target: Play; kind: AttackKind } => h.kind !== null)
    : []
  const reboundKinds = reflectedHits.map((h) => h.kind)
  const reboundMs = Math.max(0, ...reboundKinds.map((k) => blockDuration(k)))
  const reboundHourglass = reboundKinds.includes('hourglass')
  const reboundBanana = reboundKinds.includes('banana')

  const blockMs = Math.max(reboundMs, shielded ? 0 : incomingMs)
  const hourglass = reboundHourglass || (!shielded && incomingHourglass)
  const banana = reboundBanana || (!shielded && incomingBanana)
  const reflected = reboundKinds.length > 0

  return {
    action,
    attackers,
    incomingHits,
    reflectedHits,
    shielded,
    incomingMs,
    blockMs,
    reboundMs,
    hourglass,
    reboundHourglass,
    banana,
    reboundBanana,
    waveBoost: action === 'wave',
    mushroom: action === 'mushroom',
    reflected,
    blocked: blockMs > 0,
  }
}

export function inventory(history: Round[], id: string, first = false) {
  let half = 1,
    attack = true,
    shield = true,
    bet = true,
    earned = false,
    hourglass = 0,
    banana = 0,
    mushroom = 0
  let earnedSpeedBonus: SpeedBonusKind | null = null
  for (const round of history) {
    // Le bonus « plus rapide » est à jouer tout de suite : jamais conservé sur la manche suivante (D133).
    hourglass = 0
    banana = 0
    mushroom = 0

    const correct = round.filter((p) => p.score > 0)
    earned =
      !first &&
      round.length > 1 &&
      correct.length === 1 &&
      correct[0].participant_id === id &&
      half < 2
    if (earned) half++

    const fast = fastestBonus(round)
    earnedSpeedBonus = fast?.participantId === id ? fast.bonus : null
    if (earnedSpeedBonus === 'hourglass') hourglass = 1
    if (earnedSpeedBonus === 'banana') banana = 1
    if (earnedSpeedBonus === 'mushroom') mushroom = 1

    const me = round.find((p) => p.participant_id === id)
    const action = move(me)
    if (action === 'half') half--
    if (action === 'bet') bet = false
    if (protectedByShield(me)) shield = false
    if (action?.startsWith('attack:')) attack = false
    // Dès qu'une action principale est choisie (ou passée), le bonus immédiat est consommé ou abandonné.
    // Un '+shield' ou '+keep' seul laisse action vide ('') : le joueur peut encore jouer son bonus immédiat.
    if (action) {
      hourglass = 0
      banana = 0
      mushroom = 0
    }
  }
  return {
    half,
    attack,
    shield,
    bet,
    earned,
    hourglass,
    banana,
    mushroom,
    earnedSpeedBonus,
  }
}

export function hasAnyJokerAvailable(
  history: Round[],
  playerIds: string[],
  total: number,
  first = false,
) {
  const { available } = race(history, total)
  return playerIds.some((id) => {
    const s = inventory(history, id, first)
    return (
      s.bet ||
      s.half > 0 ||
      (s.attack && playerIds.length > 1) ||
      (s.hourglass > 0 && playerIds.length > 1) ||
      (s.banana > 0 && playerIds.length > 1) ||
      s.mushroom > 0 ||
      available === id
    )
  })
}

export function speedBonusLabel(kind: SpeedBonusKind) {
  if (kind === 'hourglass') return '⏱️ Sablier (8 s)'
  if (kind === 'banana') return '🍌 Peau de banane'
  return '🍄 Champi 2e chance'
}
