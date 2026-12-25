import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import {
  resolveAvatarTheme,
  HOGWARTS_HOUSES,
  HouseId,
  getParticipantIdentity,
} from '@/avatars'
import { generateGeminiChronicle } from '@/gemini'
import { baseScore, effects, MUSHROOM_SCORE } from '@/jokers'
import { timeShareFromScore } from '@/scoring'
import { readMix } from '@/blind/mix'
import { type Generator, isQuizMix } from '@/quizMix/settings'

export const dynamic = 'force-dynamic'

export interface GameAward {
  id: string
  emoji: string
  title: string
  winnerName: string
  winnerCharacter: string | null
  winnerAvatarUrl: string | null
  description: string
}

export interface HouseCupEntry {
  house: HouseId
  label: string
  crest: string
  points: number
  members: string[]
}

export interface GameAnalysisPayload {
  themeId: string
  houseCup?: HouseCupEntry[]
  headline: string
  chronicle: string
  awards: GameAward[]
  hardestQuestionText: string | null
  hardestQuestionSuccessPct: number | null
  source: 'gemini' | 'deterministic'
}

const MAX_CACHE_ENTRIES = 200
const analysisCache = new Map<string, GameAnalysisPayload>()
const inFlightAnalysis = new Map<string, Promise<GameAnalysisPayload>>()

function setCachedAnalysis(key: string, payload: GameAnalysisPayload) {
  if (analysisCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value
    if (oldestKey) analysisCache.delete(oldestKey)
  }
  analysisCache.set(key, payload)
}

const CHARACTER_VICTORY_QUIPS: Record<string, string> = {
  david:
    'a littéralement dansé sur la concurrence dans les couloirs du 10 Downing Street',
  natalie:
    'a conquis tout le quartier de Wandsworth avec un naturel désarmant (« Oh, et puis merde ! »)',
  billy_mack:
    'décroche la place de numéro 1 de Noël devant tous les boys bands du royaume et gagne le droit de fêter ça avec son manager Joe',
  mark: 'n’a même pas eu besoin de sortir ses pancartes pour mettre tout le monde d’accord',
  juliet:
    'repart avec la cassette du mariage, son chapeau gavroche et un sourire aux dents si nombreuses que ses amies jalouses ont renoncé à les compter',
  jamie:
    'a tapé un sans-faute digne de son meilleur roman avant de plonger dans le lac pour célébrer son triomphe',
  aurelia:
    'a traversé toute la brasserie portugaise sous les applaudissements pour s’emparer de la couronne',
  karen:
    'prend une revanche éclatante, bien loin des larmes de Noël et avec la grâce d’un homard de crèche',
  harry:
    'a validé ses réponses en cachette au comptoir de la bijouterie avant même que sa femme ne revienne',
  sam: 'a sprinté à travers tout l’aéroport d’Heathrow pour arracher la victoire à la dernière seconde',
  joanna:
    'a électrisé toute la salle du spectacle de Noël avec une voix (et un score) de diva absolue',
  rufus:
    'a pris le temps d’emballer la première place avec du papier transparent et un ruban noué à la perfection',
  colin:
    'prouve qu’il n’avait même pas besoin d’aller dans le Wisconsin pour régner sans partage sur la soirée',
  mia: 'a sorti ses cornes de diable rouges de la soirée de Noël pour chiper le trophée sous le nez des favoris',
  john: 'a géré la pression avec une politesse toute britannique au milieu des embouteillages de Londres',
}

interface PlayerComputedStats {
  participantId: string
  displayName: string
  characterName: string | null
  avatarId: string | null
  avatarUrl: string | null
  house: HouseId | null
  totalScore: number
  rank: number
  midGameRank: number | null
  answeredCount: number
  timeouts: number
  correctCount: number
  accuracyPct: number
  bestSingleScore: number
  avgSpeedScore: number
  avgTimeUsedPct: number | null
  maxStreak: number
  firstHalfCorrect: number
  secondHalfCorrect: number
  lateGameScore: number
}

function buildDeterministicAnalysis(
  quizName: string,
  players: PlayerComputedStats[],
  hardestQ: { body: string; pct: number } | null,
  totalQuestions: number
): GameAnalysisPayload {
  if (players.length === 0) {
    return {
      headline: '🎬 Clap de fin sur le plateau !',
      chronicle:
        'Aucune réponse enregistrée sur cette session, mais les projecteurs de Noël restent allumés pour la prochaine manche !',
      awards: [],
      hardestQuestionText: null,
      hardestQuestionSuccessPct: null,
      source: 'deterministic',
      themeId: 'love_actually',
    }
  }

  const winner = players[0]
  const second = players[1] ?? null
  const third = players[2] ?? null

  const winnerQuip =
    (winner.avatarId && CHARACTER_VICTORY_QUIPS[winner.avatarId]) ||
    'a survolé les débats avec un sang-froid magistral du début à la fin'

  const winnerIdentityLabel = winner.characterName
    ? `${winner.displayName} (alias ${winner.characterName})`
    : winner.displayName

  const headline =
    players.length > 1 && second && winner.totalScore - second.totalScore <= 400
      ? `🎄 Photo-finish haletante : ${winner.displayName} l'emporte sur le fil !`
      : `👑 Triomphe de Noël : ${winner.displayName} règne sur « ${quizName} » !`

  const parts: string[] = []
  parts.push(
    `Quel spectacle digne d’un final à l’aéroport d’Heathrow ! Avec ${winner.totalScore} points (${winner.correctCount}/${totalQuestions} bonnes réponses), ${winnerIdentityLabel} ${winnerQuip}.`
  )

  if (second) {
    const gap = winner.totalScore - second.totalScore
    const secondLabel = second.characterName
      ? `${second.displayName} (${second.characterName})`
      : second.displayName
    if (gap === 0) {
      parts.push(
        `Égalité parfaite au sommet avec ${secondLabel} qui affiche exactement le même score : il va falloir partager la dinde de Noël !`
      )
    } else if (gap <= 450) {
      parts.push(
        `Le suspense a duré jusqu'au bout : ${secondLabel} échoue à seulement ${gap} petits points du sommet après une lutte acharnée${third ? `, tandis que ${third.displayName} complète ce podium de rêve avec ${third.totalScore} pts` : ''}.`
      )
    } else {
      parts.push(
        `Derrière cette démonstration, ${secondLabel} décroche une belle médaille d'argent (${second.totalScore} pts)${third ? ` juste devant ${third.displayName} (${third.totalScore} pts) qui s'invite sur la boîte` : ''}.`
      )
    }
  }

  if (hardestQ) {
    parts.push(
      `Le moment le plus impitoyable de la soirée ? La question « ${hardestQ.body} », qui n’a laissé passer que ${hardestQ.pct}% de bonnes réponses !`
    )
  }

  // Compute fun deterministic awards
  const awards: GameAward[] = []

  // 1. Lucky Luke du Buzzer (highest single question score or avgSpeedScore)
  const fastest = [...players]
    .filter((p) => p.correctCount > 0)
    .sort((a, b) => b.bestSingleScore - a.bestSingleScore || b.avgSpeedScore - a.avgSpeedScore)[0]
  if (fastest) {
    awards.push({
      id: 'speed',
      emoji: '⚡',
      title: 'Lucky Luke du Buzzer',
      winnerName: fastest.displayName,
      winnerCharacter: fastest.characterName,
      winnerAvatarUrl: fastest.avatarUrl,
      description: `Réflexes supersoniques avec une pointe à ${fastest.bestSingleScore} pts sur une seule question (moyenne de ${fastest.avgSpeedScore} pts/bonne réponse) !`,
    })
  }

  // 2. Sniper sans pitié (longest streak or highest accuracy)
  const sniper = [...players]
    .filter((p) => p.correctCount > 0)
    .sort((a, b) => b.maxStreak - a.maxStreak || b.accuracyPct - a.accuracyPct)[0]
  if (sniper && (sniper.maxStreak >= 2 || players.length === 1)) {
    awards.push({
      id: 'sniper',
      emoji: '🎯',
      title: 'Sniper de Downing Street',
      winnerName: sniper.displayName,
      winnerCharacter: sniper.characterName,
      winnerAvatarUrl: sniper.avatarUrl,
      description: `Une série insolente de ${sniper.maxStreak} bonnes réponses consécutives (${sniper.accuracyPct}% de réussite globale).`,
    })
  }

  // 3. Prix Rufus / Mr Bean de l'emballage (player who took the most time on correct answers)
  if (players.length >= 2) {
    const carefulCandidates = [...players].filter(
      (p) => p.correctCount > 0 && p.participantId !== fastest?.participantId
    )
    const careful = carefulCandidates.sort((a, b) => a.avgSpeedScore - b.avgSpeedScore)[0]
    if (careful) {
      awards.push({
        id: 'rufus',
        emoji: '🎁',
        title: "Prix Mr Bean de l'Emballage",
        winnerName: careful.displayName,
        winnerCharacter: careful.characterName,
        winnerAvatarUrl: careful.avatarUrl,
        description: `Peaufine son paquet cadeau avant de buzzer (${careful.avgSpeedScore} pts de moyenne par bonne réponse) : lentement mais sûrement !`,
      })
    }
  }

  // 4. Remontada de Noël (strong finish on the last 3 questions)
  const finisher = [...players]
    .filter((p) => p.lateGameScore > 0)
    .sort((a, b) => b.lateGameScore - a.lateGameScore)[0]
  if (finisher && finisher.lateGameScore >= 600) {
    awards.push({
      id: 'finisher',
      emoji: '🔥',
      title: 'Sprint Final à Heathrow',
      winnerName: finisher.displayName,
      winnerCharacter: finisher.characterName,
      winnerAvatarUrl: finisher.avatarUrl,
      description: `A tout donné dans le money-time avec ${finisher.lateGameScore} pts engrangés sur les 3 dernières manches !`,
    })
  }

  // 5. Cœur Vaillant de Karen (encouragement award for a player outside top 1)
  if (players.length >= 3) {
    const brave = players[players.length - 1]
    if (brave) {
      awards.push({
        id: 'brave',
        emoji: '💝',
        title: 'Cœur Vaillant de Noël',
        winnerName: brave.displayName,
        winnerCharacter: brave.characterName,
        winnerAvatarUrl: brave.avatarUrl,
        description: `N'a jamais lâché sa manette malgré les pièges (${brave.answeredCount} manches jouées) : la revanche sera terrible !`,
      })
    }
  }

  return {
    headline,
    chronicle: parts.join(' '),
    awards: awards.slice(0, 4),
    hardestQuestionText: hardestQ?.body ?? null,
    hardestQuestionSuccessPct: hardestQ?.pct ?? null,
    source: 'deterministic',
    themeId: 'love_actually',
  }
}

// ==============================================================================
// Thème Harry Potter (D29) : banquet de fin d'année, discours de Dumbledore
// et Coupe des Quatre Maisons
// ==============================================================================

const WIZARD_VICTORY_QUIPS: Record<string, string> = {
  hp_harry:
    'a gagné, comme d’habitude dans les films, il me semble, sans que personne ne comprenne vraiment comment',
  hp_hermione:
    'levait la main tout le temps, et il paraît que c’est un personnage qui fait ça, donc c’est cohérent',
  hp_ron:
    'était là du début à la fin, comme dans les films, et cette fois il a même servi à quelque chose',
  hp_neville:
    'était nul au début et bien à la fin, ou l’inverse, on ne regardait pas à ce moment-là',
  hp_twins:
    'a gagné à deux, ou tout seul, personne n’a su dire lequel c’était',
  hp_hagrid:
    'a tout raflé, ce qui est bien pour quelqu’un de cette taille, peu importe laquelle',
  hp_dumbledore:
    'l’emporte, ce qui est gênant vu que c’est moi qui parle, enfin je crois que c’est moi',
  hp_mcgonagall:
    'a dominé la soirée avec le chapeau, et il paraît qu’elle est sympa, on attend toujours',
  hp_draco:
    'triomphe, et son père est au courant, il y a un truc avec son père',
  hp_snape:
    'a gagné en faisant la tête, et à la fin on apprendra un truc, je n’ai pas suivi',
  hp_bellatrix:
    'a beaucoup crié, et on lui souhaite de se reposer un peu maintenant',
  hp_voldemort:
    'a conquis la première place sans nez, ce qui force le respect, je crois que c’est expliqué dans le 2',
  hp_luna:
    'a trouvé les bonnes réponses par hasard, ou pas, avec elle on n’a jamais su',
  hp_cedric:
    'a gagné avec sa belle tête, et je maintiens que c’est lui dans Twilight',
  hp_dobby:
    'gagne, et je n’ai toujours pas compris ce que c’était comme animal',
}

function computeHouseCup(players: PlayerComputedStats[]): HouseCupEntry[] {
  const byHouse = new Map<HouseId, PlayerComputedStats[]>()
  for (const p of players) {
    if (!p.house || p.house === 'aucune') continue
    byHouse.set(p.house, [...(byHouse.get(p.house) ?? []), p])
  }
  // Moyenne par membre présent : une maison nombreuse n'est pas avantagée
  return Array.from(byHouse.entries())
    .map(([house, members]) => ({
      house,
      label: HOGWARTS_HOUSES[house].label,
      crest: HOGWARTS_HOUSES[house].crest,
      points: Math.round(
        members.reduce((sum, m) => sum + m.totalScore, 0) / members.length
      ),
      members: members.map((m) => m.displayName),
    }))
    .sort((a, b) => b.points - a.points)
}

function buildHarryPotterAnalysis(
  quizName: string,
  players: PlayerComputedStats[],
  hardestQ: { body: string; pct: number } | null,
  totalQuestions: number
): GameAnalysisPayload {
  if (players.length === 0) {
    return {
      headline: '🦉 Pigeon perdu : personne n’a répondu, à la cantine non plus',
      chronicle:
        'Aucun sorcier n’a répondu. C’est dommage, ou c’est normal, je ne sais pas trop comment ça marche. On retentera à la rentrée, si elle a lieu.',
      awards: [],
      hardestQuestionText: null,
      hardestQuestionSuccessPct: null,
      source: 'deterministic',
      themeId: 'harry_potter',
      houseCup: [],
    }
  }

  const houseCup = computeHouseCup(players)
  const winner = players[0]
  const second = players[1] ?? null
  const third = players[2] ?? null
  const labelOf = (p: PlayerComputedStats) =>
    p.characterName ? `${p.displayName} (alias ${p.characterName})` : p.displayName

  const headline =
    second && winner.totalScore - second.totalScore <= 400
      ? `🦉 Le journal qui bouge : ${winner.displayName} gagne « ${quizName} » de peu, avec la petite balle dorée, je crois !`
      : `🦉 Le journal qui bouge : ${winner.displayName} écrase « ${quizName} », la cantine applaudit !`

  const parts: string[] = [
    'Bon. C’est fini, je crois. Avant le dessert, je dois lire un truc, on m’a dit que c’était la tradition, à moins que ce soit dans un autre film.',
  ]

  if (houseCup.length >= 2) {
    const ascending = [...houseCup].reverse()
    const leader = houseCup[0]
    const standings = ascending
      .slice(0, -1)
      .map(
        (h, i) =>
          `${i === 0 ? 'en dernière place' : 'puis'} ${h.label} avec ${h.points} points`
      )
      .join(', ')
    parts.push(
      `La Coupe des Maisons, là : ${standings}… et devant, avec ${leader.points} points, ${leader.label} ${leader.crest} ! J’ai bien aimé, enfin, j’ai essayé.`
    )
  } else if (houseCup.length === 1) {
    parts.push(
      `${houseCup[0].label} ${houseCup[0].crest} gagne la Coupe des Maisons tout seul. Je ne sais pas si c’est autorisé.`
    )
  }

  const quip =
    (winner.avatarId && WIZARD_VICTORY_QUIPS[winner.avatarId]) ||
    'a gagné, et je ne saurais pas expliquer pourquoi, mais bravo'
  parts.push(
    `Le gagnant, c’est ${labelOf(winner)}, qui ${quip} : ${winner.totalScore} points et ${winner.correctCount}/${totalQuestions} bonnes réponses.`
  )

  if (second) {
    const gap = winner.totalScore - second.totalScore
    parts.push(
      gap === 0
        ? `${labelOf(second)} termine à égalité : qu’ils se battent avec les bâtons, là, mais gentiment.`
        : gap <= 450
        ? `${labelOf(second)} rate le coche de ${gap} points, ce qui est peu, ou beaucoup, je ne connais pas le barème${third ? `, devant ${third.displayName} qui complète le podium avec ${third.totalScore} points` : ''}.`
        : `${labelOf(second)} est deuxième (${second.totalScore} points)${third ? `, et ${third.displayName} est troisième avec ${third.totalScore} points, comme quoi` : ''}.`
    )
  }

  if (hardestQ) {
    parts.push(
      `Quant à la question « ${hardestQ.body} », seuls ${hardestQ.pct}% d’entre vous ont trouvé. Moi non plus, je ne savais pas.`
    )
  }
  parts.push(
    'Voilà. Bonne nuit, et faites attention aux escaliers, il y a un truc avec les escaliers.'
  )

  const awards: GameAward[] = []
  const giveAward = (
    id: string,
    emoji: string,
    title: string,
    p: PlayerComputedStats,
    description: string
  ) =>
    awards.push({
      id,
      emoji,
      title,
      winnerName: p.displayName,
      winnerCharacter: p.characterName,
      winnerAvatarUrl: p.avatarUrl,
      description,
    })

  const scorers = players.filter((p) => p.correctCount > 0)
  const fastest = [...scorers].sort(
    (a, b) => b.bestSingleScore - a.bestSingleScore || b.avgSpeedScore - a.avgSpeedScore
  )[0]
  if (fastest) {
    giveAward(
      'speed',
      '🧹',
      'Le Balai Rapide, là',
      fastest,
      `Très rapide, comme le balai, celui qui est bien : une pointe à ${fastest.bestSingleScore} pts sur une seule question !`
    )
  }

  const sniper = [...scorers].sort(
    (a, b) => b.maxStreak - a.maxStreak || b.accuracyPct - a.accuracyPct
  )[0]
  if (sniper && (sniper.maxStreak >= 2 || players.length === 1)) {
    giveAward(
      'sniper',
      '⏳',
      'Le Collier du Temps d’Hermione',
      sniper,
      `${sniper.maxStreak} bonnes réponses d’affilée (${sniper.accuracyPct}% de réussite) : il y a un film où ça s’explique, je crois.`
    )
  }

  if (players.length >= 2) {
    const careful = scorers
      .filter((p) => p.participantId !== fastest?.participantId)
      .sort((a, b) => a.avgSpeedScore - b.avgSpeedScore)[0]
    if (careful) {
      giveAward(
        'careful',
        '👻',
        'Prix du Prof Fantôme',
        careful,
        `Prend son temps, comme un fantôme, à supposer qu’ils en aient un (${careful.avgSpeedScore} pts de moyenne par bonne réponse).`
      )
    }
  }

  const finisher = players
    .filter((p) => p.lateGameScore > 0)
    .sort((a, b) => b.lateGameScore - a.lateGameScore)[0]
  if (finisher && finisher.lateGameScore >= 600) {
    giveAward(
      'finisher',
      '🦁',
      'Dix points pour Neville, je crois',
      finisher,
      `Nul au début, bien à la fin : ${finisher.lateGameScore} pts sur les 3 dernières manches.`
    )
  }

  if (players.length >= 3) {
    const brave = players[players.length - 1]
    giveAward(
      'brave',
      '🧦',
      'Chaussette de Dobby',
      brave,
      `${brave.answeredCount} manches jouées sans lâcher son bâton : personne ne sait pourquoi, mais il a une chaussette.`
    )
  }

  return {
    headline,
    chronicle: parts.join(' '),
    awards: awards.slice(0, 4),
    hardestQuestionText: hardestQ?.body ?? null,
    hardestQuestionSuccessPct: hardestQ?.pct ?? null,
    source: 'deterministic',
    themeId: 'harry_potter',
    houseCup,
  }
}

// ==============================================================================
// Thème Rétro 2026 (D46) : revue de presse de la soirée, sans Love Actually
// ==============================================================================

const RETRO_VICTORY_QUIPS: Record<string, string> = {
  r26_shakira: 'a fait bouger tout le classement, et les hanches n’ont toujours pas menti',
  r26_mbappe: 'a pris la profondeur dès la première question et n’a plus jamais été rattrapé',
  r26_wemby: 'a dominé tout le monde de très haut, sans même lever les bras',
  r26_taylor: 'a gagné, et un album sur cette soirée est déjà prévu',
  r26_lahaye: 'a gagné comme un tube des années 80 : on ne l’attendait plus, il est revenu',
  r26_alysa: 'a survolé la soirée sans une seule chute',
  r26_leon: 'l’emporte, et on n’ose pas contester',
  r26_cuillandre: 'prend sa revanche, rentré d’Ouessant pour l’occasion',
  r26_roudaut: 'confirme la tendance : décidément, on ne l’arrête plus à Brest',
  r26_ophelie: 'gagne, et le podium devient une zone interdite',
  r26_orelien: 'a écrit la fin de la partie avant tout le monde',
  r26_celine: 'a gagné sur une note que personne d’autre n’atteint',
  r26_bruel: 'gagne avec un carré d’as, sans jamais montrer ses cartes',
  r26_lula: 'revient au sommet, on commence à avoir l’habitude',
  r26_altman: 'a gagné, et ChatGPT l’avait évidemment prédit',
}

function buildRetroAnalysis(
  quizName: string,
  players: PlayerComputedStats[],
  hardestQ: { body: string; pct: number } | null,
  totalQuestions: number
): GameAnalysisPayload {
  if (players.length === 0) {
    return {
      headline: '🗓️ Année blanche : personne n’a répondu',
      chronicle: 'Aucune réponse enregistrée. On retentera en 2027, si tout le monde survit à l’année.',
      awards: [],
      hardestQuestionText: null,
      hardestQuestionSuccessPct: null,
      source: 'deterministic',
      themeId: 'retro_2026',
    }
  }

  const winner = players[0]
  const second = players[1] ?? null
  const third = players[2] ?? null
  const labelOf = (p: PlayerComputedStats) =>
    p.characterName ? `${p.displayName} (alias ${p.characterName})` : p.displayName

  const headline =
    second && winner.totalScore - second.totalScore <= 400
      ? `🗓️ Coup de théâtre : ${winner.displayName} arrache « ${quizName} » sur le fil !`
      : `📰 Fait marquant de l’année : ${winner.displayName} écrase « ${quizName} » !`

  const quip =
    (winner.avatarId && RETRO_VICTORY_QUIPS[winner.avatarId]) ||
    'a survolé l’année avec une mémoire d’éléphant'
  const parts: string[] = [
    `Personnalité de l’année : ${labelOf(winner)}, qui ${quip}, avec ${winner.totalScore} points et ${winner.correctCount}/${totalQuestions} bonnes réponses.`,
  ]

  if (second) {
    const gap = winner.totalScore - second.totalScore
    parts.push(
      gap === 0
        ? `${labelOf(second)} finit à égalité parfaite : il faudra un recomptage.`
        : `${labelOf(second)} termine à ${gap} points${third ? `, devant ${third.displayName} (${third.totalScore} points)` : ''}.`
    )
  }
  if (hardestQ) {
    parts.push(
      `Le sujet qui a le plus divisé : « ${hardestQ.body} », avec ${hardestQ.pct}% de bonnes réponses.`
    )
  }

  const awards: GameAward[] = []
  const giveAward = (
    id: string,
    emoji: string,
    title: string,
    p: PlayerComputedStats,
    description: string
  ) =>
    awards.push({
      id,
      emoji,
      title,
      winnerName: p.displayName,
      winnerCharacter: p.characterName,
      winnerAvatarUrl: p.avatarUrl,
      description,
    })

  const scorers = players.filter((p) => p.correctCount > 0)
  const fastest = [...scorers].sort(
    (a, b) => b.bestSingleScore - a.bestSingleScore || b.avgSpeedScore - a.avgSpeedScore
  )[0]
  if (fastest) {
    giveAward('speed', '⚡', 'Alerte Info', fastest, `Le plus rapide sur l’actu : une pointe à ${fastest.bestSingleScore} pts.`)
  }
  const sniper = [...scorers].sort(
    (a, b) => b.maxStreak - a.maxStreak || b.accuracyPct - a.accuracyPct
  )[0]
  if (sniper && (sniper.maxStreak >= 2 || players.length === 1)) {
    giveAward('sniper', '📰', 'Abonné au Journal de 20 h', sniper, `${sniper.maxStreak} bonnes réponses d’affilée (${sniper.accuracyPct}% de réussite).`)
  }
  const finisher = players
    .filter((p) => p.lateGameScore > 0)
    .sort((a, b) => b.lateGameScore - a.lateGameScore)[0]
  if (finisher && finisher.lateGameScore >= 600) {
    giveAward('finisher', '🔥', 'Sprint de fin d’année', finisher, `${finisher.lateGameScore} pts sur les 3 dernières manches.`)
  }
  if (players.length >= 3) {
    const brave = players[players.length - 1]
    giveAward('brave', '🏝️', 'Exil à Ouessant', brave, `${brave.answeredCount} manches jouées : une retraite bien méritée.`)
  }

  return {
    headline,
    chronicle: parts.join(' '),
    awards: awards.slice(0, 4),
    hardestQuestionText: hardestQ?.body ?? null,
    hardestQuestionSuccessPct: hardestQ?.pct ?? null,
    source: 'deterministic',
    themeId: 'retro_2026',
  }
}

// ==============================================================================
// Univers Lives et Scènes musicales de films (D88) : chronique de critique, sans spoil
// ==============================================================================

interface StageVoice {
  themeId: string
  emptyHeadline: string
  emptyChronicle: string
  closeHeadline: (winner: string, quiz: string) => string
  bigHeadline: (winner: string, quiz: string) => string
  winnerTitle: string
  defaultQuip: string
  quips: Record<string, string>
  tieLine: string
  awards: { speed: string; sniper: string; finisher: string; brave: [string, string] }
  hardestLabel: string
}

function quizVoice(themeId: Generator): StageVoice {
  const logic = themeId === 'logic_mix'
  const observe = themeId === 'observe_mix'
  return {
    themeId, quips: {},
    emptyHeadline: 'Tout le monde sèche !',
    emptyChronicle: 'Le chrono a eu le dernier mot. Une revanche ?',
    closeHeadline: w => w + ' gagne sur le fil !',
    bigHeadline: w => w + ' prend le large !',
    winnerTitle: observe ? 'Œil de lynx officiel' : logic ? 'As de la déduction' : 'Tête du classement',
    defaultQuip: observe ? 'a tout vu, même ce qu’il ne fallait pas' : logic ? 'a su déjouer les pièges' : 'a fait parler sa mémoire',
    tieLine: 'partage le même total de points.',
    awards: {
      speed: 'Réflexe éclair', sniper: 'Sans faute en série',
      finisher: 'Sprint final', brave: ['Jusqu’au bout', 'réponses tentées.'],
    },
    hardestLabel: observe ? 'Le détail que personne n’a vu' : logic ? 'Le casse-tête de la soirée' : 'La colle de la soirée',
  }
}

const LIVES_VOICE: StageVoice = {
  themeId: 'lives',
  emptyHeadline: '🎤 Salle vide : personne n’a répondu',
  emptyChronicle: 'Aucune réponse enregistrée. Le concert est reporté, les billets restent valables.',
  closeHeadline: (w, q) => `🎤 Rappel sur le fil : ${w} arrache « ${q} » !`,
  bigHeadline: (w, q) => `🔥 Standing ovation : ${w} met le feu à « ${q} » !`,
  winnerTitle: 'Tête d’affiche de la soirée',
  defaultQuip: 'a tenu la scène du premier au dernier morceau',
  quips: {
    lv_freddie: 'a fait chanter toute la salle d’un seul « Ay-oh »',
    lv_beyonce: 'a livré un show si parfait qu’on va renommer la soirée',
    lv_prince: 'a joué le solo final sous une pluie violette',
    lv_springsteen: 'a tenu trois heures et réclame encore un rappel',
    lv_jagger: 'n’a pas tenu en place une seule seconde, et ça a payé',
    lv_tina: 'a tout emporté, simplement la meilleure',
    lv_bowie: 'a changé de personnage à chaque manche et gagné avec tous',
    lv_hendrix: 'a mis le feu au classement, guitare comprise',
    lv_joplin: 'a tout arraché d’une seule voix',
    lv_amy: 'a gagné sans jamais défaire son chignon',
    lv_johnny: 'a allumé le feu, et le classement avec',
    lv_stromae: 'a fait lever les bras de toute la salle',
    lv_gaga: 'a sauté du toit du classement pour atterrir en tête',
    lv_bono: 'a gagné sans enlever ses lunettes',
    lv_billie: 'a gagné en chuchotant, et tout le monde a entendu',
  },
  tieLine: 'termine à égalité parfaite : on rejouera ça en duo.',
  awards: {
    speed: 'Premier rang',
    sniper: 'Fan qui connaît toutes les paroles',
    finisher: 'Rappel d’anthologie',
    brave: ['Parti avant le rappel', 'manches jouées avant de filer au vestiaire.'],
  },
  hardestLabel: 'Le morceau qui a coupé le son',
}

const SCENES_FILMS_VOICE: StageVoice = {
  themeId: 'scenes_films',
  emptyHeadline: '🎬 Plateau désert : personne n’a répondu',
  emptyChronicle: 'Aucune réponse enregistrée. Le tournage est reporté, on garde le décor.',
  closeHeadline: (w, q) => `🎬 Coupez ! ${w} remporte « ${q} » à la dernière prise !`,
  bigHeadline: (w, q) => `🏆 Palme de la soirée : ${w} écrase « ${q} » !`,
  winnerTitle: 'Premier rôle de la soirée',
  defaultQuip: 'a tenu le premier rôle de la première à la dernière scène',
  quips: {
    sf_swayze: 'a sorti tout le monde du coin, et le classement avec',
    sf_gosling: 'a joué juste à chaque scène, piano ou pas',
    sf_stone: 'a fait des claquettes jusqu’en haut du classement',
    sf_murray: 'a gagné l’air de rien, comme au karaoké',
    sf_phoenix: 'a descendu les marches du classement en dansant',
    sf_isaac: 'a dansé impeccablement jusqu’à la victoire',
    sf_hemsworth: 'a écrasé la concurrence d’un coup de marteau',
    sf_clooney: 'a réussi le casse de la soirée sans un bruit',
    sf_elgort: 'a enchaîné les bonnes réponses sans enlever ses écouteurs',
    sf_dicaprio: 'a enfin décroché la statuette',
    sf_robbie: 'a transformé la soirée en grande fête dansante',
    sf_reynolds: 'a gagné en brisant le quatrième mur',
    sf_smith: 'a effacé la mémoire de ses adversaires, d’un éclair',
    sf_tatum: 'a fait se lever toute la salle',
    sf_walken: 'a gagné avec un pas de danse que personne n’a vu venir',
  },
  tieLine: 'termine à égalité parfaite : il faudra départager au montage.',
  awards: {
    speed: 'Premier sur le plateau',
    sniper: 'Cinéphile incollable',
    finisher: 'Scène finale culte',
    brave: ['Coupé au montage', 'scènes tournées avant le clap de fin.'],
  },
  hardestLabel: 'La scène qui a fait le plus de victimes',
}

// Univers La Noëlle (D105) : chronique surannée et festive, sans aucun élément Love Actually ni spoil
const LA_NOELLE_VOICE: StageVoice = {
  themeId: 'la_noelle',
  emptyHeadline: '🎄 Veillée bien calme : personne n’a pris le buzzer',
  emptyChronicle:
    'Aucune réponse enregistrée pour cette veillée de la Noëlle. Les bûches restent au chaud pour la prochaine séance !',
  closeHeadline: (w, q) => `🎄 Quel final de la Noëlle ! ${w} arrache « ${q} » sous le sapin !`,
  bigHeadline: (w, q) => `👑 Étoile du Sapin : ${w} triomphe sur « ${q} » !`,
  winnerTitle: 'Grand lauréat de la Veillée de la Noëlle',
  defaultQuip: 'a illuminé toute la veillée comme une guirlande toute neuve',
  quips: {
    ln_kevin: 'a piégé toute la concurrence sans même quitter le salon',
    ln_harry: 'a raflé le butin de la soirée sans se brûler les doigts',
    ln_mcclane: 'a sauvé la veillée de la Noëlle en débardeur et avec panache',
    ln_therese: 'a tricoté une victoire de haute volée, maille après maille',
    ln_pierre: 'a répondu au standard de la victoire avec une courtoisie imperturbable',
    ln_felix: 'a mis tout le monde au pas avant même le réveillon',
    ln_zezette: 'a rempli sa poussette de points jusqu’au dernier tour',
    ln_grinch: 'a finalement volé la première place à toute la tablée',
    ln_buddy: 'a bondi de joie sur le podium avec l’enthousiasme d’un grand lutin',
    ln_edward: 'a taillé une victoire sur mesure avec une délicatesse rare',
    ln_billy: 'a géré la soirée sans jamais enfreindre la moindre consigne',
    ln_scrooge: 'a gardé tous les points pour lui, sans un seul fantôme à l’horizon',
    ln_bailey: 'a fait tinter la clochette de la victoire dans tout le salon',
    ln_griswold: 'a enfin réussi à allumer les 25 000 ampoules du podium',
    ln_howard: 'a décroché la figurine suprême du 24 décembre avant tout le monde',
  },
  tieLine: 'termine à égalité parfaite : il faudra partager la bûche en deux.',
  awards: {
    speed: 'Éclair du Traîneau',
    sniper: 'Étoile du Sapin',
    finisher: 'Bûche de la Dernière Heure',
    brave: ['Chaussette sur la Cheminée', 'manches jouées pour la beauté de la veillée.'],
  },
  hardestLabel: 'La manche qui a fait fondre les bonshommes de neige',
}

// Univers Pop Culture Intemporelle (D109) : chronique fun et bienveillante, zéro spoil
const POP_CULTURE_VOICE: StageVoice = {
  themeId: 'pop_culture',
  emptyHeadline: '🕹️ Salle d’arcade déserte : personne n’a appuyé sur Start',
  emptyChronicle:
    'Aucune réponse enregistrée pour cette partie Pop Culture. Rechargez les manettes pour la prochaine !',
  closeHeadline: (w, q) => `🎮 Photo-finish ! ${w} arrache « ${q} » au buzzer !`,
  bigHeadline: (w, q) => `🏆 Score légendaire : ${w} domine « ${q} » !`,
  winnerTitle: 'Champion de la soirée Pop Culture',
  defaultQuip: 'a enchaîné les classiques avec une belle assurance',
  quips: {
    pc_keanu: 'a esquivé tous les pièges au ralenti',
    pc_arnold: 'avait prévenu qu’il reviendrait en tête',
    pc_sigourney: 'a gardé son sang-froid jusqu’au générique',
    pc_leonardo: 'a enfin décroché sa statuette dès le premier tour',
    pc_scarlett: 'a mené la partie à un rythme d’enfer',
    pc_tom_hanks: 'a couru vers la victoire sans s’arrêter',
    pc_bruce: 'a géré chaque piège avec un calme olympien',
    pc_meryl: 'a impressionné toute la salle d’un seul regard',
    pc_beyonce: 'a enflammé le classement du début à la fin',
    pc_rihanna: 'a aligné les tubes et les bonnes réponses',
    pc_eminem: 'a répondu plus vite que la lumière',
    pc_michael: 'a glissé vers le podium en moonwalk',
    pc_madonna: 's’est réinventée à chaque manche',
    pc_elton: 'a signé un récital impeccable jusqu’au final',
    pc_miyamoto: 'a maîtrisé le parcours comme un créateur de niveaux',
  },
  tieLine: 'termine à égalité parfaite : revanche immédiate demandée !',
  awards: {
    speed: 'Réflexe Éclair',
    sniper: 'Score Parfait',
    finisher: 'Remontée du Générique',
    brave: ['Fair-Play en Or', 'manches jouées jusqu’au bout avec le sourire.'],
  },
  hardestLabel: 'La manche qui a donné du fil à retordre',
}

// Univers Années 90 — Made in France (D110) : ambiance plateau TV 90s, zéro spoil
const ANNEES_90_VOICE: StageVoice = {
  themeId: 'annees_90',
  emptyHeadline: '📼 Silence antenne : personne n’a appuyé sur Play',
  emptyChronicle:
    'Aucune réponse enregistrée pour cette soirée Années 90. On rembobine la cassette pour la prochaine manche !',
  closeHeadline: (w, q) => `🏆 Quel final digne d’un été 98 ! ${w} arrache « ${q} » !`,
  bigHeadline: (w, q) => `💿 Disque de diamant : ${w} survole « ${q} » !`,
  winnerTitle: 'Grand champion des Années 90',
  defaultQuip: 'a fait vibrer tout le plateau comme un tube de l’été',
  quips: {
    a90_zidane: 'a plié le match avec une maîtrise insolente',
    a90_barthez: 'a tout arrêté jusqu’au coup de sifflet final',
    a90_deschamps: 'a mené l’équipe vers le trophée sans trembler',
    a90_cantona: 'a joué le col relevé et la victoire dans la poche',
    a90_dorothee: 'a mis une ambiance de mercredi après-midi sur le podium',
    a90_gildas: 'a animé la tête du classement avec classe',
    a90_dechavanne: 'a survolté toute la salle jusqu’à la dernière seconde',
    a90_nagui: 'a enchaîné les bons réflexes micro en main',
    a90_clavier: 'a déclenché les fous rires et empilé les points',
    a90_reno: 'a gardé son calme olympien jusqu’au générique',
    a90_gad: 'a mis tout le monde d’accord avec un timing impeccable',
    a90_dion: 'a tenu la note jusqu’au sommet du classement',
    a90_goldman: 'a signé un classique instantané du début à la fin',
    a90_mylene: 'a assuré un show magistral sur toute la partie',
    a90_depp: 'a traversé la décennie avec style jusqu’à la première place',
  },
  tieLine: 'termine à égalité parfaite : séance de tirs au but demandée !',
  awards: {
    speed: 'Buzzer Express',
    sniper: 'Disque de Diamant',
    finisher: 'Remontada de l’Été',
    brave: ['VHS d’Or', 'manches jouées jusqu’au générique de fin.'],
  },
  hardestLabel: 'La manche qui a fait grésiller la cassette',
}

// Univers Années 2000 — Made in France (D112) : nostalgie joyeuse, zéro spoil
const ANNEES_2000_VOICE: StageVoice = {
  themeId: 'annees_2000',
  emptyHeadline: '💿 Connexion perdue : personne n’a appuyé sur Play',
  emptyChronicle:
    'Aucune réponse enregistrée pour cette soirée Années 2000. On recharge la batterie pour la prochaine manche !',
  closeHeadline: (w, q) => `🏆 Quel final ! ${w} arrache « ${q} » sur le fil !`,
  bigHeadline: (w, q) => `💿 Numéro 1 des ventes : ${w} survole « ${q} » !`,
  winnerTitle: 'Grand champion des Années 2000',
  defaultQuip: 'a enchaîné les hits et les bonnes réponses toute la soirée',
  quips: {
    a00_henry: 'a filé vers la victoire en un éclair',
    a00_tony_parker: 'a mené le jeu avec un sang-froid de champion',
    a00_mauresmo: 'a claqué des coups gagnants sur chaque manche',
    a00_dujardin: 'a gardé le sourire du premier au dernier tour',
    a00_cotillard: 'a livré une performance de tout premier plan',
    a00_tautou: 'a mis toute la salle dans sa poche avec malice',
    a00_canet: 'a orchestré la soirée comme un grand classique',
    a00_omar_sy: 'a fait monter l’ambiance jusqu’au podium',
    a00_boon: 'a explosé tous les compteurs du classement',
    a00_foresti: 'a mis le feu au plateau du début à la fin',
    a00_sirkis: 'a tenu le public en haleine jusqu’au rappel',
    a00_zazie: 'a visé juste à chaque refrain',
    a00_calogero: 'a gardé le rythme parfait sur toute la partie',
    a00_britney: 'a dominé la scène sans jamais lâcher le micro',
    a00_timberlake: 'a déroulé la chorégraphie parfaite jusqu’en tête',
  },
  tieLine: 'termine à égalité parfaite : il faudra une prolongation !',
  awards: {
    speed: 'Réponse Express',
    sniper: 'Disque de Platine',
    finisher: 'Sprint de la Dernière Heure',
    brave: ['Batterie Pleine', 'manches jouées jusqu’au bout avec panache.'],
  },
  hardestLabel: 'La manche qui a fait planter la connexion',
}

const MARQUES_VOICE: StageVoice = {
  themeId: 'marques',
  emptyHeadline: '📺 Écran noir : aucune réponse enregistrée',
  emptyChronicle: 'Personne n’a buzzé avant la fin de la coupure pub. On relance la réclame !',
  closeHeadline: (w, q) => `📺 Coup de pub décisif : ${w} arrache « ${q} » !`,
  bigHeadline: (w, q) => `🏆 Palme de la Réclame : ${w} écrase « ${q} » !`,
  winnerTitle: 'Grand gagnant de la soirée pub',
  defaultQuip: 'a reconnu les logos et les jingles avant tout le monde',
  quips: {},
  tieLine: 'termine à égalité parfaite : à vous la séance de départage !',
  awards: {
    speed: 'Spot de 8 Secondes',
    sniper: 'Œil de Lynx',
    finisher: 'Sprint de Fin de Grille',
    brave: ['Zappeur du Dimanche', 'manches jouées jusqu’au bout avec panache.'],
  },
  hardestLabel: 'La réclame qui a piégé tout le salon',
}

const DISNEY_VOICE: StageVoice = {
  themeId: 'disney',
  emptyHeadline: '🏰 Le château attend ses joueurs',
  emptyChronicle: 'Aucune réponse enregistrée pour cette partie. On rallume la poussière d’étoiles !',
  closeHeadline: (w, q) => `✨ Finale magique : ${w} remporte « ${q} » sur le fil !`,
  bigHeadline: (w, q) => `🏰 Victoire royale : ${w} triomphe dans « ${q} » !`,
  winnerTitle: 'Champion du royaume',
  defaultQuip: 'connaît les chansons et les histoires sur le bout des doigts',
  quips: {},
  tieLine: 'termine à égalité parfaite : double couronne pour ce soir !',
  awards: {
    speed: 'Étoile Filante',
    sniper: 'Mémoire du Château',
    finisher: 'Final Enchanté',
    brave: ['Apprenti Rêveur', 'manches jouées avec le sourire jusqu’à la fin.'],
  },
  hardestLabel: 'La question qui a mis les grands en difficulté',
}

// Univers Jeux vidéo (D147) : ambiance salle d'arcade, zéro spoil
const JEUX_VIDEO_VOICE: StageVoice = {
  themeId: 'jeux_video',
  emptyHeadline: '🕹️ Game over avant l’heure : personne n’a pris la manette',
  emptyChronicle: 'Aucune réponse enregistrée pour cette partie. Insérez une pièce pour continuer !',
  closeHeadline: (w, q) => `🎮 Victoire au dernier point de vie : ${w} arrache « ${q} » !`,
  bigHeadline: (w, q) => `🏆 Boss final terrassé : ${w} termine « ${q} » en tête !`,
  winnerTitle: 'Meilleur score de la borne',
  defaultQuip: 'a terminé le niveau sans perdre une vie',
  quips: {
    jv_mario: 'a sauté sur tous les pièges sans abîmer sa salopette',
    jv_peach: 'n’a eu besoin de personne pour se sauver',
    jv_yoshi: 'a gobé les points un par un',
    jv_bowser: 'gagne enfin quelque chose',
    jv_dk: 'a tapé du poing sur le classement',
    jv_kirby: 'a aspiré toute la concurrence',
    jv_sonic: 'est passé trop vite pour être rattrapé',
    jv_lara: 'est repartie avec le trésor',
    jv_samus: 'a encaissé la prime sans retirer son casque',
    jv_ellie: 'a survécu à toutes les manches',
    jv_snake: 'est arrivé premier sans que personne le voie venir',
    jv_cloud: 'a tranché chaque question d’un seul coup',
    jv_geralt: 'a rempli son contrat et réclame son dû',
    jv_kratos: 'a gagné sans esquisser un sourire',
    jv_chief: 'a terminé la mission comme prévu',
  },
  tieLine: 'termine à égalité parfaite : deuxième manette branchée, revanche !',
  awards: {
    speed: 'Speedrunner',
    sniper: 'Combo Parfait',
    finisher: 'Remontée du Dernier Niveau',
    brave: ['Continue Infini', 'manches jouées sans jamais éteindre la console.'],
  },
  hardestLabel: 'Le boss de la soirée',
}

// Univers San Antonio Spurs : ambiance parquet Silver & Black, zéro spoil
const SPURS_VOICE: StageVoice = {
  themeId: 'spurs',
  emptyHeadline: '🏀 Buzzer final sans panier : personne n’est entré sur le parquet',
  emptyChronicle: 'Aucune réponse enregistrée pour ce match. Revenez après l’échauffement !',
  closeHeadline: (w, q) => `🚨 Buzzer beater ! ${w} arrache « ${q} » sur le fil !`,
  bigHeadline: (w, q) => `🏆 Victoire en patron : ${w} domine « ${q} » de bout en bout !`,
  winnerTitle: 'MVP de la rencontre',
  defaultQuip: 'a appliqué les systèmes à la perfection',
  quips: {
    sp_wemby: 'a contré toutes les tentatives de la concurrence',
    sp_duncan: 'a posé un match d’une propreté chirurgicale',
    sp_parker: 'a filé dans la raquette sans que personne ne l’arrête',
    sp_ginobili: 'a régalé la salle avec des actions improbables',
    sp_popovich: 'a gagné sans jamais décrocher un sourire',
    sp_robinson: 'a tenu le cap comme un vrai capitaine',
    sp_gervin: 'a fait monter la température tout en sang-froid',
    sp_leonard: 'a tout verrouillé en silence',
    sp_horry: 'a surgi pile au bon moment dans le money time',
    sp_bowen: 'n’a laissé aucun espace libre en défense',
    sp_avery: 'a parfaitement dicté le tempo de l’équipe',
    sp_elliott: 'a claqué la bonne réponse pile sur la ligne',
    sp_diaw: 'a joué avec élégance, tranquille autour d’un expresso',
    sp_mills: 'a dynamité le banc avec un rythme d’enfer',
    sp_fox: 'a pris tout le monde de vitesse en contre-attaque',
  },
  tieLine: 'termine à égalité parfaite : prolongation immédiate !',
  awards: {
    speed: 'Contre-Attaque Éclair',
    sniper: 'Main Bouillante',
    finisher: 'Patron du Money Time',
    brave: ['Sixième Homme Courageux', 'possessions jouées sans jamais demander à sortir.'],
  },
  hardestLabel: 'La défense la plus coriace du soir',
}

// Univers Bretagne : ambiance Armor & Argoat, zéro spoil
const BRETAGNE_VOICE: StageVoice = {
  themeId: 'bretagne',
  emptyHeadline: '⚓ Calme plat : personne n’a largué les amarres',
  emptyChronicle: 'Aucune réponse enregistrée pour cette traversée. On attend la prochaine marée !',
  closeHeadline: (w, q) => `⚓ Arrivée au coude-à-coude au port : ${w} arrache « ${q} » !`,
  bigHeadline: (w, q) => `🏆 Pavillon haut : ${w} survole « ${q} » toutes voiles dehors !`,
  winnerTitle: 'Capitaine de la soirée',
  defaultQuip: 'a gardé le cap du premier phare au dernier',
  quips: {
    br_surcouf: 'a abordé chaque manche sans laisser un point derrière lui',
    br_cartier: 'a exploré tout le classement jusqu’à la première place',
    br_stivell: 'a fait vibrer toute la salle d’un bout à l’autre',
    br_tabarly: 'a mené la course au large avec une maîtrise magistrale',
    br_chateaubriand: 'a signé une victoire romantique face aux embruns',
    br_gauguin: 'a mis des couleurs éclatantes sur le podium',
    br_verne: 'a pris vingt mille lieues d’avance sur ses poursuivants',
    br_hinault: 'a attaqué dès le départ et n’a jamais lâché le maillot jaune',
    br_nolwenn: 'a charmé tout le classement avec assurance',
    br_duguesclin: 'a remporté chaque manche avec panache',
    br_tiersen: 'a gardé un rythme impeccable jusqu’à la dernière note',
    br_danarbraz: 'a électrisé le salon jusqu’au dernier tour',
    br_desjoyeaux: 'a parfaitement négocié chaque virage de la traversée',
    br_servat: 'a porté haut les couleurs de la veillée',
    br_kersauson: 'a franchi la ligne avec un sourire salé',
  },
  tieLine: 'termine à égalité parfaite : il faudra partager la bolée !',
  awards: {
    speed: 'Coup de Vent',
    sniper: 'Phare dans la Brume',
    finisher: 'Marée Montante',
    brave: ['Ciré Jaune d’Or', 'manches jouées sans jamais quitter le pont.'],
  },
  hardestLabel: 'Le récif qui a piégé l’équipage',
}

// Univers HBO (D160) : prestige TV du dimanche soir, zéro spoil
const HBO_VOICE: StageVoice = {
  themeId: 'hbo',
  emptyHeadline: '📺 Neige cathodique : personne n’a pris la télécommande',
  emptyChronicle: 'Aucune réponse enregistrée pour cette soirée HBO. On remet le logo en route pour le prochain épisode !',
  closeHeadline: (w, q) => `🏆 Quel cliffhanger ! ${w} arrache « ${q} » dans les dernières secondes !`,
  bigHeadline: (w, q) => `👑 Showrunner suprême : ${w} rafle tous les Emmy sur « ${q} » !`,
  winnerTitle: 'Grand showrunner de la soirée',
  defaultQuip: 'a dominé la grille du dimanche soir du pilote au final',
  quips: {
    hbo_tyrion: 'a bu son verre et réglé le classement avec un esprit imparable',
    hbo_daenerys: 'a survolé toute la compétition du haut de ses ailes',
    hbo_jon: 'en savait finalement beaucoup plus que tout le monde ce soir',
    hbo_tony: 'a tenu toute la table d’une main de fer sans jamais lâcher la tête',
    hbo_omar: 'a fait taire tout le quartier dès qu’il est entré en jeu',
    hbo_stringer: 'a géré ses points avec une rigueur d’école de commerce',
    hbo_joel: 'a traversé tous les pièges sans jamais perdre son sang-froid',
    hbo_logan: 'a pris le contrôle du conseil d’administration dès la première manche',
    hbo_kendall: 'a enfin décroché la première place sous les applaudissements',
    hbo_carrie: 'a signé la chronique gagnante de toute la soirée avec style',
    hbo_rust: 'a résolu chaque enquête avec un calme fascinant',
    hbo_tanya: 'a transformé la soirée en triomphe absolument inoubliable',
    hbo_ford: 'avait manifestement écrit le scénario de cette victoire à l’avance',
    hbo_legasov: 'a démonté chaque piège avec une précision scientifique',
    hbo_selina: 'a remporté l’élection haut la main, sans la moindre gaffe',
  },
  tieLine: 'termine à égalité parfaite : il va falloir une saison supplémentaire !',
  awards: {
    speed: 'Buzzer avant le Générique',
    sniper: 'Emmy du Sans-Faute',
    finisher: 'Meilleur Final de Saison',
    brave: ['Pilote Courageux', 'épisodes joués jusqu’au générique de fin.'],
  },
  hardestLabel: 'Le twist qui a piégé toute la salle',
}

function buildStageAnalysis(
  voice: StageVoice,
  quizName: string,
  players: PlayerComputedStats[],
  hardestQ: { body: string; pct: number } | null,
  totalQuestions: number,
  first = false
): GameAnalysisPayload {
  if (players.length === 0) {
    return {
      headline: voice.emptyHeadline,
      chronicle: voice.emptyChronicle,
      awards: [],
      hardestQuestionText: null,
      hardestQuestionSuccessPct: null,
      source: 'deterministic',
      themeId: voice.themeId,
    }
  }

  const winner = players[0]
  const second = players[1] ?? null
  const third = players[2] ?? null
  const labelOf = (p: PlayerComputedStats) =>
    p.characterName ? `${p.displayName} (alias ${p.characterName})` : p.displayName

  const headline =
    second && winner.totalScore - second.totalScore <= 400
      ? voice.closeHeadline(winner.displayName, quizName)
      : voice.bigHeadline(winner.displayName, quizName)

  const quip = (winner.avatarId && voice.quips[winner.avatarId]) || voice.defaultQuip
  const parts: string[] = [
    `${voice.winnerTitle} : ${labelOf(winner)}, qui ${quip}, avec ${winner.totalScore} points et ${winner.correctCount}/${totalQuestions} bonnes réponses.`,
  ]
  if (second) {
    const gap = winner.totalScore - second.totalScore
    parts.push(
      gap === 0
        ? `${labelOf(second)} ${voice.tieLine}`
        : `${labelOf(second)} termine à ${gap} points${third ? `, devant ${third.displayName} (${third.totalScore} points)` : ''}.`
    )
  }
  if (hardestQ) {
    parts.push(`${voice.hardestLabel} : « ${hardestQ.body} », avec ${hardestQ.pct}% de bonnes réponses.`)
  }

  const awards: GameAward[] = []
  const giveAward = (id: string, emoji: string, title: string, p: PlayerComputedStats, description: string) =>
    awards.push({
      id,
      emoji,
      title,
      winnerName: p.displayName,
      winnerCharacter: p.characterName,
      winnerAvatarUrl: p.avatarUrl,
      description,
    })

  const scorers = players.filter((p) => p.correctCount > 0)
  const fastest = [...scorers].sort(
    (a, b) => b.bestSingleScore - a.bestSingleScore || b.avgSpeedScore - a.avgSpeedScore
  )[0]
  if (fastest && !first) {
    giveAward('speed', '⚡', voice.awards.speed, fastest, `Le plus rapide : une pointe à ${fastest.bestSingleScore} pts.`)
  }
  const sniper = [...scorers].sort(
    (a, b) => b.maxStreak - a.maxStreak || b.accuracyPct - a.accuracyPct
  )[0]
  if (sniper && (sniper.maxStreak >= 2 || players.length === 1)) {
    giveAward('sniper', '🎯', voice.awards.sniper, sniper, `${sniper.maxStreak} bonnes réponses d’affilée (${sniper.accuracyPct}% de réussite).`)
  }
  const finisher = players
    .filter((p) => p.lateGameScore > 0)
    .sort((a, b) => b.lateGameScore - a.lateGameScore)[0]
  if (finisher && finisher.lateGameScore >= 600) {
    giveAward('finisher', '🔥', voice.awards.finisher, finisher, `${finisher.lateGameScore} pts sur les 3 dernières manches.`)
  }
  if (players.length >= 3) {
    const brave = players[players.length - 1]
    giveAward('brave', '🚪', voice.awards.brave[0], brave, `${brave.answeredCount} ${voice.awards.brave[1]}`)
  }

  return {
    headline,
    chronicle: parts.join(' '),
    awards: awards.slice(0, 4),
    hardestQuestionText: hardestQ?.body ?? null,
    hardestQuestionSuccessPct: hardestQ?.pct ?? null,
    source: 'deterministic',
    themeId: voice.themeId,
  }
}

interface ChronicleContext {
  quizName: string
  players: PlayerComputedStats[]
  awards: GameAward[]
  hardestQ: { body: string; pct: number } | null
  totalQuestions: number
  firstHalfCount: number
  secondHalfCount: number
  houseCup?: HouseCupEntry[]
}

interface PromptPair {
  systemInstruction: string
  prompt: string
  maxOutputTokens: number
}

function formatPlayerStatsLine(
  p: PlayerComputedStats,
  { totalQuestions, firstHalfCount, secondHalfCount }: ChronicleContext,
  opts: { includeHouse?: boolean } = {}
): string {
  const rolePart = p.characterName
    ? opts.includeHouse
      ? `${p.characterName}, ${p.house ? HOGWARTS_HOUSES[p.house].label : 'sans maison'}`
      : p.characterName
    : opts.includeHouse
    ? 'Moldu sans avatar'
    : 'sans avatar'
  const speedPart =
    p.avgTimeUsedPct === null
      ? ''
      : p.avgTimeUsedPct <= 25
      ? `, ${p.avgTimeUsedPct}% du chrono (éclair)`
      : p.avgTimeUsedPct >= 70
      ? `, ${p.avgTimeUsedPct}% du chrono (posé)`
      : `, ${p.avgTimeUsedPct}% du chrono`
  const timeoutPart =
    p.timeouts > 0 ? `, ${p.timeouts} chrono${p.timeouts > 1 ? 's' : ''} expiré${p.timeouts > 1 ? 's' : ''}` : ''
  const streakPart = p.maxStreak >= 3 ? `, série ${p.maxStreak}` : ''
  const splitPart =
    totalQuestions >= 4 && firstHalfCount > 0 && secondHalfCount > 0
      ? `, ${p.firstHalfCorrect}/${firstHalfCount} → ${p.secondHalfCorrect}/${secondHalfCount}`
      : ''
  return `- #${p.rank} ${p.displayName} (${rolePart}) : ${p.totalScore} pts, ${p.correctCount}/${totalQuestions}${speedPart}${timeoutPart}${streakPart}${splitPart}`
}

function buildGameHighlights({
  players,
  hardestQ,
  totalQuestions,
}: ChronicleContext): string[] {
  const highlights: string[] = []
  if (players.length >= 2) {
    const gap = players[0].totalScore - players[1].totalScore
    if (gap === 0) {
      highlights.push(`Égalité parfaite en tête entre #1 ${players[0].displayName} et #2 ${players[1].displayName}`)
    } else if (gap <= 150) {
      highlights.push(`Photo-finish : ${gap} pts seulement entre #1 ${players[0].displayName} et #2 ${players[1].displayName}`)
    } else if (gap >= 2000) {
      highlights.push(`Domination nette : ${players[0].displayName} s'impose avec ${gap} pts d'avance`)
    }
  }
  const perfectPlayers = players.filter((p) => p.correctCount === totalQuestions && totalQuestions >= 3)
  if (perfectPlayers.length > 0) {
    highlights.push(`Sans-faute (${totalQuestions}/${totalQuestions}) : ${perfectPlayers.map((p) => p.displayName).join(', ')}`)
  }
  if (players.length >= 3 && totalQuestions >= 4) {
    const climber = [...players]
      .filter((p) => p.midGameRank !== null && p.midGameRank - p.rank >= 2)
      .sort((a, b) => (b.midGameRank! - b.rank) - (a.midGameRank! - a.rank))[0]
    if (climber) {
      highlights.push(`Remontada : ${climber.displayName} était #${climber.midGameRank} à mi-parcours et termine #${climber.rank}`)
    }
    const fader = players.find((p) => p.midGameRank === 1 && p.rank >= 2)
    if (fader) {
      highlights.push(`Panne sèche : ${fader.displayName} menait à mi-parcours avant de finir #${fader.rank}`)
    }
  }
  if (hardestQ) {
    highlights.push(`Manche piège : « ${hardestQ.body} » (${hardestQ.pct}% de réussite)`)
  }
  return highlights
}

function buildHarryPotterPrompt(ctx: ChronicleContext): PromptPair {
  const { quizName, players, awards, totalQuestions, houseCup } = ctx
  const summaryLines = players.map((p) => formatPlayerStatsLine(p, ctx, { includeHouse: true }))
  const houseLines = (houseCup ?? []).map(
    (h, i) => `${i + 1}. ${h.label} ${h.points} pts (${h.members.join(', ')})`
  )
  const awardsLines = awards.map((a) => `${a.emoji} ${a.title} (${a.winnerName})`)
  const highlights = buildGameHighlights(ctx)

  return {
    systemInstruction: `Tu es Albus Dumbledore prononçant le discours du banquet de fin d'année à Poudlard après un quiz Harry Potter entre amis.
Ton : quelqu'un qui n'a vu les films que de très loin, très sûr de lui et délicieusement approximatif (« je crois », « ou l'inverse », « c'est dans le 2 »). Reprends tels quels les surnoms décalés des personnages incarnés par les joueurs (Rouquin malin, Gandalf, Le nain géant, Le Poufsouf, Gollum…), descriptions toutes de travers, vannes bienveillantes, zéro cliché plat d'animateur TV, aucun chiffre inventé.`,
    prompt: `Pack : "${quizName}" (${totalQuestions} manches)
Coupe des Maisons : ${houseLines.length > 0 ? houseLines.join(' | ') : 'Aucune maison'}
${highlights.length > 0 ? `Temps forts :\n${highlights.map((h) => `- ${h}`).join('\n')}\n` : ''}Classement :
${summaryLines.join('\n')}
${awardsLines.length > 0 ? `Points spéciaux : ${awardsLines.join(', ')}\n` : ''}
JSON en français : "headline" (manchette du « journal qui bouge », 1 emoji, ≤100 car.) et "chronicle" (discours à la 1re personne en 5 à 6 phrases : Coupe des Maisons de la dernière à la 1re avec faux suspense, derniers points douteux au vainqueur via son personnage, chambre 2-3 joueurs sur leurs vrais chiffres et personnages, mot sur la manche piège, fin hésitante qui perd le fil).`,
    maxOutputTokens: 2600,
  }
}

function buildRetroPrompt(ctx: ChronicleContext): PromptPair {
  const { quizName, players, awards, totalQuestions } = ctx
  const summaryLines = players.map((p) => formatPlayerStatsLine(p, ctx))
  const awardsLines = awards.map((a) => `${a.emoji} ${a.title} (${a.winnerName})`)
  const highlights = buildGameHighlights(ctx)

  return {
    systemInstruction: `Chroniqueur de revue de presse satirique, vif et bienveillant, qui conclut une soirée quiz « Rétro 2026 » entre amis.
Style : oral, punchy, vannes précises accrochées aux vrais chiffres, zéro cliché plat d'animateur TV, aucun chiffre inventé.
Règle absolue : on chambre les joueurs, jamais les personnalités réelles incarnées (aucune accusation, affirmation, maladie ni décès).`,
    prompt: `Pack : "${quizName}" (${totalQuestions} manches)
${highlights.length > 0 ? `Temps forts :\n${highlights.map((h) => `- ${h}`).join('\n')}\n` : ''}Classement :
${summaryLines.join('\n')}
${awardsLines.length > 0 ? `Trophées : ${awardsLines.join(', ')}\n` : ''}
JSON en français : "headline" (gros titre de presse drôle avec 1 emoji, ≤100 car.) et "chronicle" (4 phrases ciselées qui sacrent le vainqueur et chambrent 2 autres joueurs sur leurs stats réelles).`,
    maxOutputTokens: 2048,
  }
}

function buildStagePrompt(persona: string, ctx: ChronicleContext): PromptPair {
  const { quizName, players, awards, totalQuestions } = ctx
  const summaryLines = players.map((p) => formatPlayerStatsLine(p, ctx))
  const awardsLines = awards.map((a) => `${a.emoji} ${a.title} (${a.winnerName})`)
  const highlights = buildGameHighlights(ctx)

  return {
    systemInstruction: `${persona}.
Style : oral, punchy, vannes précises accrochées aux vrais chiffres et aux rôles incarnés, zéro cliché plat d'animateur TV, bienveillant, aucun chiffre inventé.
Règles strictes : on chambre les joueurs, pas les personnes réelles incarnées (aucune affirmation, accusation, maladie, addiction ni décès). Zéro spoil : ne cite aucune chanson, artiste, film, lieu ni date hors des rôles choisis.`,
    prompt: `Pack : "${quizName}" (${totalQuestions} manches)
${highlights.length > 0 ? `Temps forts :\n${highlights.map((h) => `- ${h}`).join('\n')}\n` : ''}Classement :
${summaryLines.join('\n')}
${awardsLines.length > 0 ? `Trophées : ${awardsLines.join(', ')}\n` : ''}
JSON en français : "headline" (titre percutant avec 1 emoji, ≤100 car.) et "chronicle" (4 phrases rythmées qui sacrent le vainqueur et chambrent 2 autres joueurs via leurs rôles et leurs chiffres).`,
    maxOutputTokens: 2048,
  }
}

const STAGE_PERSONAS: Record<string, string> = {
  jeux_video:
    "Tu es un commentateur d'e-sport survolté, drôle et bienveillant qui débriefe une soirée quiz entre amis sur les jeux vidéo. Ne cite aucun titre de jeu, studio, console, créateur, ville, pays ni année",
  spurs:
    "Tu es un commentateur NBA passionné, drôle et bienveillant qui débriefe une soirée quiz sur les San Antonio Spurs entre amis. Ne cite aucune année, score, adversaire, trophée, club français ni joueur non incarné par les participants",
  bretagne:
    "Tu es un conteur breton chaleureux, drôle et bienveillant qui conclut une soirée quiz sur la Bretagne entre amis (ambiance phare, marée, embruns et convivialité). Ne cite aucune ville, île, pointe, sommet, bataille, langue, journal, monument, pâtisserie, instrument ni année du quiz",
  hbo:
    "Tu es un critique de séries TV vif, drôle et bienveillant qui débriefe une soirée quiz HBO entre amis (ambiance dimanche soir, générique mythique, Emmy Awards, showrunner et cliffhanger). Ne cite aucun titre de série, acteur, compositeur, chanson, ville, cocktail, champignon, entreprise ni chiffre précis du quiz",
  culture_mix: "Anime le débrief d’un quiz entre amis. Taquine les joueurs sur leurs statistiques, sans reprendre les questions ni les réponses.",
  observe_mix: "Raconte la partie d’observation comme une enquête loufoque entre témoins plus ou moins fiables. Des enfants jouent : reste bienveillant. Appuie-toi sur les statistiques, sans citer de scène, de question ni de réponse.",
  logic_mix: "Commente le défi de logique en maître des énigmes bienveillant. Célèbre les déclics et les remontées, sans donner de solution.",
  blind_mix: "Tu es le DJ d’un blind test entre amis. Raconte leurs exploits avec humour, sans citer de titre ni d’artiste.",
  lives:
    "Tu es un critique rock gouailleur, drôle et bienveillant qui signe le compte rendu d'une soirée Quiz « Lives » entre amis",
  scenes_films:
    "Tu es un critique de cinéma facétieux, drôle et bienveillant qui écrit la critique d'une soirée Quiz « Scènes musicales de films » entre amis",
  la_noelle:
    "Tu es le maître de cérémonie chaleureux, facétieux et délicieusement suranné d'une « Veillée cinématographique de la Noëlle » entre amis (tu emploies volontiers l'expression « la Noëlle »). N'évoque jamais Love Actually",
  pop_culture:
    "Tu es un animateur pop culture vif, drôle et bienveillant qui conclut une soirée quiz entre amis sur les grands classiques (musique pop, cinéma, séries, jeux vidéo). Ne cite aucun titre, artiste, film, série ou jeu vidéo précis du quiz",
  annees_90:
    "Tu es un animateur télé français joyeux, nostalgique et bienveillant des années 90 (ambiance VHS, plateaux du samedi soir et tubes d'été). Ne cite aucun titre, artiste, score, émission, film ni objet précis du quiz",
  annees_2000:
    "Tu es un animateur pop français joyeux, nostalgique et bienveillant des années 2000 (ambiance CD gravés, prime-times TV et messageries instantanées). Ne cite aucun titre, artiste, joueur, émission, film ni application précise du quiz",
  marques:
    "Tu es un animateur télé français complice et pince-sans-rire façon Culture Pub qui conclut une soirée quiz entre amis sur les logos, les vieilles pubs cultes et les musiques de pub. Ne cite aucune marque, aucun slogan, aucune pub, aucun titre ni aucun artiste précis du quiz",
  disney:
    "Tu es un conteur chaleureux, joyeux et bienveillant (tout public, esprit soirée en famille) qui conclut un quiz Disney entre enfants et adultes. Ne cite aucun film, aucune chanson, aucun personnage ni aucun animal précis du quiz",
}

function buildLoveActuallyPrompt(ctx: ChronicleContext): PromptPair {
  const { quizName, players, awards, totalQuestions } = ctx
  const summaryLines = players.map((p) => formatPlayerStatsLine(p, ctx))
  const awardsLines = awards.map((a) => `${a.emoji} ${a.title} (${a.winnerName})`)
  const highlights = buildGameHighlights(ctx)

  return {
    systemInstruction: `Maître de cérémonie vif, pince-sans-rire et chaleureux d'une soirée quiz « Love Actually » entre amis.
Style : oral, punchy, vannes précises sur les vrais chiffres et les personnages incarnés, zéro cliché plat d'animateur TV, bienveillant, aucun chiffre inventé.
Anti-spoil absolu (ce débrief peut précéder le Grand Quiz) : n'évoque aucun détail précis du film (chanson, artiste, CD, cadeau, bijou, végétal, dessert, texte des pancartes, groupe rival, rue, ville ou pays) hors des personnages choisis comme avatars.`,
    prompt: `Pack : "${quizName}" (${totalQuestions} manches)
${highlights.length > 0 ? `Temps forts :\n${highlights.map((h) => `- ${h}`).join('\n')}\n` : ''}Classement :
${summaryLines.join('\n')}
${awardsLines.length > 0 ? `Trophées : ${awardsLines.join(', ')}\n` : ''}
JSON en français : "headline" (titre drôle et accrocheur avec 1 emoji, ≤90 car.) et "chronicle" (3 à 4 phrases ciselées qui commentent le podium, chambrent les joueurs via leurs avatars et leurs stats réelles, et placent un mot sur la manche piège).`,
    maxOutputTokens: 2048,
  }
}

// Clé serveur lue via GEMINI_API_KEY dans src/gemini.ts (modèle principal : gemini-4-hydrogen)

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const gameId: string | undefined = body?.gameId
    if (!gameId) {
      return NextResponse.json({ error: 'Missing gameId' }, { status: 400 })
    }

    const env = process.env
    const supabaseUrl = (
      env['SUPABASE_URL'] ||
      env['NEXT_PUBLIC_SUPABASE_URL'] ||
      ''
    ).trim()
    const supabaseKey = (
      env['SUPABASE_SERVICE_ROLE_KEY'] ||
      env['SUPABASE_ANON_KEY'] ||
      env['NEXT_PUBLIC_SUPABASE_ANON_KEY'] ||
      ''
    ).trim()

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Supabase credentials missing' },
        { status: 500 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseKey)

    const [gameRes, participantsRes, resultsRes] = await Promise.all([
      supabase.from('quiz_games').select('*, quiz_sets(*)').eq('id', gameId).single(),
      supabase.from('quiz_participants').select('*').eq('game_id', gameId),
      supabase
        .from('quiz_game_results')
        .select('*')
        .eq('game_id', gameId)
        .order('total_score', { ascending: false }),
    ])

    const quizSetId = gameRes.data?.quiz_set_id
    const quizSetRow = (gameRes.data as any)?.quiz_sets
    const { first } = readMix(quizSetRow)
    const themeId = resolveAvatarTheme(quizSetRow)
    const isHarryPotter = themeId === 'harry_potter'
    const quizName =
      quizSetRow?.name || (isHarryPotter ? 'Quiz Harry Potter' : 'Quiz Love Actually')

    const participants = participantsRes.data ?? []
    const participantMap = new Map(participants.map((p: any) => [p.id, p]))
    const results = resultsRes.data ?? []

    const cacheKey = `${gameId}_${results.length}_${results.reduce((s: number, r: any) => s + (r.total_score || 0), 0)}`
    const cached = analysisCache.get(cacheKey)
    if (cached) {
      return NextResponse.json(cached)
    }

    // Déduplication en vol (D102) : TV + manettes partagent un seul appel Gemini et reçoivent la même chronique
    const existingFlight = inFlightAnalysis.get(cacheKey)
    if (existingFlight) {
      return NextResponse.json(await existingFlight)
    }

    const computePromise = (async (): Promise<GameAnalysisPayload> => {
      const participantIdsList = participants.map((p: any) => p.id)
      const [qRes, ansRes] = await Promise.all([
        quizSetId
          ? supabase
              .from('quiz_questions')
              .select('id, body, order, is_disabled')
              .eq('quiz_set_id', quizSetId)
              .order('order', { ascending: true })
          : Promise.resolve({ data: [] as any[] }),
        participantIdsList.length > 0
          ? supabase
              .from('quiz_answers')
              .select('id, created_at, participant_id, question_id, score, choice_id, text_answer')
              .in('participant_id', participantIdsList)
          : Promise.resolve({ data: [] as any[] }),
      ])

      const questions: { id: string; body: string; order: number }[] = (qRes.data ?? []).filter(
        (q: any) => !q.is_disabled
      )
      const gameAnswers: any[] = (ansRes.data ?? []).filter(a => a.choice_id)
      // Le joker joué sur une manche est rangé dans la réponse de la manche précédente, abstention comprise
      const actionFor = (questionId: string, participantId: string) => {
        const previous = questions[questions.findIndex((q) => q.id === questionId) - 1]
        if (!previous) return undefined
        return effects((ansRes.data ?? []).filter((a) => a.question_id === previous.id), participantId).action
      }

      const totalQuestions = Math.max(questions.length, 1)
      const firstHalfCount = Math.ceil(questions.length / 2)
      const secondHalfCount = Math.max(0, questions.length - firstHalfCount)
      const firstHalfIds = new Set(questions.slice(0, firstHalfCount).map((q) => q.id))
      const lastThreeQuestionIds = new Set(questions.slice(-3).map((q) => q.id))

      // Classement intermédiaire à mi-parcours pour repérer remontadas et pannes sèches
      const midGameRankByParticipant = new Map<string, number>()
      if (questions.length >= 4 && results.length >= 2) {
        const halfScores = results
          .map((r: any) => {
            const halfTotal = gameAnswers
              .filter((a: any) => a.participant_id === r.participant_id && firstHalfIds.has(a.question_id))
              .reduce((s: number, a: any) => s + (a.score ?? 0), 0)
            return { participantId: r.participant_id as string, halfTotal }
          })
          .sort((a, b) => b.halfTotal - a.halfTotal)
        halfScores.forEach((entry, i) => {
          midGameRankByParticipant.set(entry.participantId, i + 1)
        })
      }

      const playerStats: PlayerComputedStats[] = results.map((r: any, idx: number) => {
        const pRow = participantMap.get(r.participant_id)
        const identity = getParticipantIdentity({
          nickname: r.nickname ?? pRow?.nickname,
          avatar_id: r.avatar_id ?? pRow?.avatar_id,
        })

        const myAnswers = gameAnswers.filter(
          (a: any) => a.participant_id === r.participant_id
        )
        const correctAnswers = myAnswers.filter((a: any) => (a.score ?? 0) > 0)
          .map(a => ({...a, score: baseScore(a.score, actionFor(a.question_id, a.participant_id))}))
        // Un second essai au Champi vaut 500 points fixes : il ne dit rien de la vitesse (D136)
        const timedAnswers = correctAnswers.filter((a: any) => a.score !== MUSHROOM_SCORE)
        const speedAnswers = timedAnswers.length > 0 ? timedAnswers : correctAnswers
        const bestSingleScore = correctAnswers.reduce(
          (max: number, a: any) => Math.max(max, a.score ?? 0),
          0
        )
        const avgSpeedScore =
          correctAnswers.length > 0
            ? Math.round(
                speedAnswers.reduce((s: number, a: any) => s + (a.score ?? 0), 0) /
                  speedAnswers.length
              )
            : 0
        const avgTimeUsedPct =
          !first && timedAnswers.length > 0
            ? Math.round(
                (timedAnswers.reduce(
                  (s: number, a: any) => s + timeShareFromScore(a.score ?? 0),
                  0
                ) /
                  timedAnswers.length) *
                  100
              )
            : null

        // Compute max streak & first/second half splits across ordered questions
        const answerByQ = new Map(myAnswers.map((a: any) => [a.question_id, a]))
        let currentStreak = 0
        let maxStreak = 0
        let firstHalfCorrect = 0
        let secondHalfCorrect = 0
        questions.forEach((q, qIdx) => {
          const ans = answerByQ.get(q.id)
          if (ans && (ans.score ?? 0) > 0) {
            currentStreak += 1
            if (currentStreak > maxStreak) maxStreak = currentStreak
            if (qIdx < firstHalfCount) firstHalfCorrect += 1
            else secondHalfCorrect += 1
          } else {
            currentStreak = 0
          }
        })

        const lateGameScore = myAnswers
          .filter((a: any) => lastThreeQuestionIds.has(a.question_id))
          .reduce((s: number, a: any) => s + (a.score ?? 0), 0)

        return {
          participantId: r.participant_id,
          displayName: identity.displayName,
          characterName: identity.characterName,
          avatarId: identity.avatarId,
          avatarUrl: identity.avatar?.imageUrl ?? null,
          house: identity.avatar?.house ?? null,
          totalScore: r.total_score ?? 0,
          rank: idx + 1,
          midGameRank: midGameRankByParticipant.get(r.participant_id) ?? null,
          answeredCount: myAnswers.length,
          timeouts: first ? 0 : Math.max(0, questions.length - myAnswers.length),
          correctCount: correctAnswers.length,
          accuracyPct: Math.round((correctAnswers.length / totalQuestions) * 100),
          bestSingleScore,
          avgSpeedScore,
          avgTimeUsedPct,
          maxStreak,
          firstHalfCorrect,
          secondHalfCorrect,
          lateGameScore,
        }
      })

      // Find hardest question
      let hardestQ: { body: string; pct: number } | null = null
      if (!first && questions.length > 0 && participants.length > 0) {
        let minPct = 101
        for (const q of questions) {
          const qAnswers = gameAnswers.filter((a: any) => a.question_id === q.id)
          if (qAnswers.length === 0) continue
          const qCorrect = qAnswers.filter((a: any) => (a.score ?? 0) > 0).length
          const pct = Math.round((qCorrect / Math.max(participants.length, 1)) * 100)
          if (pct < minPct) {
            minPct = pct
            hardestQ = { body: q.body, pct }
          }
        }
      }

      const isRetro = themeId === 'retro_2026'
      // Univers Lives, Scènes musicales de films (D88) et La Noëlle (D105)
      const stageVoice =
        isQuizMix(themeId)
          ? quizVoice(themeId)
          : themeId === 'blind_mix'
          ? { ...LIVES_VOICE, themeId, quips: {} }
          : themeId === 'lives'
          ? LIVES_VOICE
          : themeId === 'scenes_films'
          ? SCENES_FILMS_VOICE
          : themeId === 'la_noelle'
          ? LA_NOELLE_VOICE
          : themeId === 'pop_culture'
          ? POP_CULTURE_VOICE
          : themeId === 'annees_90'
          ? ANNEES_90_VOICE
          : themeId === 'annees_2000'
          ? ANNEES_2000_VOICE
          : themeId === 'marques'
          ? MARQUES_VOICE
          : themeId === 'disney'
          ? DISNEY_VOICE
          : themeId === 'jeux_video'
          ? JEUX_VIDEO_VOICE
          : themeId === 'spurs'
          ? SPURS_VOICE
          : themeId === 'bretagne'
          ? BRETAGNE_VOICE
          : themeId === 'hbo'
          ? HBO_VOICE
          : null
      const baseAnalysis = stageVoice
        ? buildStageAnalysis(stageVoice, quizName, playerStats, hardestQ, totalQuestions, first)
        : (isHarryPotter
            ? buildHarryPotterAnalysis
            : isRetro
            ? buildRetroAnalysis
            : buildDeterministicAnalysis)(quizName, playerStats, hardestQ, totalQuestions)

      const promptContext: ChronicleContext = {
        quizName,
        players: playerStats,
        awards: baseAnalysis.awards,
        hardestQ,
        totalQuestions,
        firstHalfCount,
        secondHalfCount,
        houseCup: baseAnalysis.houseCup,
      }

      const promptPair = stageVoice
        ? buildStagePrompt(STAGE_PERSONAS[stageVoice.themeId], promptContext)
        : isHarryPotter
        ? buildHarryPotterPrompt(promptContext)
        : isRetro
        ? buildRetroPrompt(promptContext)
        : buildLoveActuallyPrompt(promptContext)

      const geminiOut = await generateGeminiChronicle({
        systemInstruction: promptPair.systemInstruction,
        prompt: promptPair.prompt,
        maxOutputTokens: promptPair.maxOutputTokens,
      })

      const finalPayload: GameAnalysisPayload = geminiOut
        ? {
            ...baseAnalysis,
            headline: geminiOut.headline,
            chronicle: geminiOut.chronicle,
            source: 'gemini',
          }
        : baseAnalysis

      setCachedAnalysis(cacheKey, finalPayload)
      return finalPayload
    })()

    inFlightAnalysis.set(cacheKey, computePromise)
    try {
      const finalPayload = await computePromise
      return NextResponse.json(finalPayload)
    } finally {
      inFlightAnalysis.delete(cacheKey)
    }
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Internal error' },
      { status: 500 }
    )
  }
}
