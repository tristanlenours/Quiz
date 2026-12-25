/**
 * Commentaire humoristique de fin de partie solo (D66) : statistiques individuelles,
 * voix de chaque univers, prompt Gemini. Zéro spoil : aucune question ni réponse n'est lue ici.
 */

export interface SoloStats {
  displayName: string
  characterName: string | null
  questionCount: number
  correct: number
  wrong: number
  timeouts: number
  totalScore: number
  maxStreak: number
  /** Part moyenne du chrono utilisée sur les bonnes réponses (0 à 100), null sans bonne réponse */
  avgTimeUsedPct: number | null
  bestRound: { round: number; score: number } | null
  firstHalfCorrect: number
  secondHalfCorrect: number
}

type Tier = 'perfect' | 'great' | 'ok' | 'meh' | 'disaster'
type Trait = 'speedster' | 'slowpoke' | 'finisher' | 'fader' | 'ghost' | 'streak'


export function computeSoloStats(
  identity: { displayName: string; characterName: string | null },
  roundScores: Array<number | null>
): SoloStats {
  const n = roundScores.length
  let correct = 0
  let wrong = 0
  let timeouts = 0
  let streak = 0
  let maxStreak = 0
  const timeUsed: number[] = []
  let bestRound: SoloStats['bestRound'] = null
  const half = Math.ceil(n / 2)
  let firstHalfCorrect = 0
  let secondHalfCorrect = 0

  roundScores.forEach((score, i) => {
    if (score === null) {
      timeouts++
      streak = 0
      return
    }
    if (score > 0) {
      correct++
      streak++
      maxStreak = Math.max(maxStreak, streak)
      // Barème D82 : 1025 instantané → 1000 au bout du chrono (timeShareFromScore de src/scoring.ts,
      // recopié ici car ce module est importé tel quel par Node dans `npm test`, sans alias `@/`)
      timeUsed.push(Math.min(1, Math.max(0, (1025 - score) / 25)))
      if (!bestRound || score > bestRound.score) bestRound = { round: i + 1, score }
      if (i < half) firstHalfCorrect++
      else secondHalfCorrect++
    } else {
      wrong++
      streak = 0
    }
  })

  return {
    ...identity,
    questionCount: n,
    correct,
    wrong,
    timeouts,
    totalScore: roundScores.reduce<number>((s, v) => s + (v ?? 0), 0),
    maxStreak,
    avgTimeUsedPct:
      timeUsed.length > 0
        ? Math.round((timeUsed.reduce((s, v) => s + v, 0) / timeUsed.length) * 100)
        : null,
    bestRound,
    firstHalfCorrect,
    secondHalfCorrect,
  }
}

function tierOf(s: SoloStats): Tier {
  const ratio = s.questionCount ? s.correct / s.questionCount : 0
  if (ratio === 1) return 'perfect'
  if (ratio >= 0.75) return 'great'
  if (ratio >= 0.5) return 'ok'
  if (ratio >= 0.25) return 'meh'
  return 'disaster'
}

function traitsOf(s: SoloStats): Trait[] {
  const traits: Trait[] = []
  if (s.timeouts >= Math.max(2, Math.ceil(s.questionCount / 4))) traits.push('ghost')
  if (s.avgTimeUsedPct !== null && s.correct >= 2 && s.avgTimeUsedPct <= 25) traits.push('speedster')
  if (s.avgTimeUsedPct !== null && s.correct >= 2 && s.avgTimeUsedPct >= 70) traits.push('slowpoke')
  if (s.secondHalfCorrect >= s.firstHalfCorrect + 2) traits.push('finisher')
  if (s.firstHalfCorrect >= s.secondHalfCorrect + 2) traits.push('fader')
  if (s.maxStreak >= 4 && s.correct < s.questionCount) traits.push('streak')
  return traits
}

type Voice = {
  headline: Record<Tier, (s: SoloStats) => string>
  opener: Record<Tier, (s: SoloStats, who: string) => string>
  trait: Record<Trait, (s: SoloStats) => string>
  closer: Record<Tier, string>
}

const score = (s: SoloStats) => `${s.correct}/${s.questionCount}`

const LOVE_ACTUALLY_VOICE: Voice = {
  headline: {
    perfect: (s) => `💘 ${s.displayName} : un sans-faute, digne d'une déclaration en bonne et due forme`,
    great: (s) => `🎬 ${s.displayName} a presque tout bon, le réalisateur applaudit`,
    ok: (s) => `☕ ${s.displayName}, une moyenne honnête et une tasse de thé`,
    meh: (s) => `🌧️ ${s.displayName} a passé une soirée un peu pluvieuse`,
    disaster: (s) => `🫖 ${s.displayName} : le thé a refroidi avant la fin du quiz`,
  },
  opener: {
    perfect: (s, who) => `${who} boucle le quiz en ${score(s)} et ${s.totalScore} points : un sans-faute qui mériterait son propre film choral.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, une prestation de premier rôle.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : ni le coup de foudre, ni la rupture.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points, avec la mine de quelqu'un qui attendait un autre cadeau.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : à ce stade, ce n'est plus un quiz, c'est une histoire d'amour compliquée.`,
  },
  trait: {
    speedster: (s) => `Les doigts ont été plus rapides que la pensée : ${s.avgTimeUsedPct} % du chrono en moyenne sur les bonnes réponses.`,
    slowpoke: (s) => `Chaque réponse a été mûrie comme une déclaration qu'on n'ose pas faire : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Démarrage timide, final en fanfare : la deuxième moitié a tout rattrapé.`,
    fader: () => `Un début de comédie romantique, puis le générique est arrivé un peu tôt.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : la tête était visiblement ailleurs, sans doute amoureuse.`,
    streak: (s) => `Une série de ${s.maxStreak} bonnes réponses d'affilée, de quoi faire rougir un tube des fêtes.`,
  },
  closer: {
    perfect: 'Le générique peut défiler, il n’y a rien à couper au montage.',
    great: 'Encore un effort et c’est la fin heureuse.',
    ok: 'Un honnête second rôle, celui qu’on finit toujours par aimer.',
    meh: 'Pas de panique : dans ce genre de film, tout le monde finit par trouver quelqu’un.',
    disaster: 'Il reste l’essentiel : l’amour est partout, paraît-il.',
  },
}

const HARRY_POTTER_VOICE: Voice = {
  headline: {
    perfect: (s) => `⚡ ${s.displayName} a tout bon, je crois que ça fait des points pour une maison`,
    great: (s) => `🦉 ${s.displayName} presque parfait, le choixpeau est content, ou l'inverse`,
    ok: (s) => `🧹 ${s.displayName} fait une moyenne, comme au sport avec les balais`,
    meh: (s) => `🕯️ ${s.displayName} n'a pas tout compris, comme moi dans le 4`,
    disaster: (s) => `🧙 ${s.displayName} a fini aux cuisines, ou à l'infirmerie, enfin en bas`,
  },
  opener: {
    perfect: (s, who) => `${who} fait ${score(s)} et ${s.totalScore} points, c'est le score d'un sorcier, ou d'un très bon Moldu, je ne sais plus lequel est le meilleur.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : on dirait la fille avec les cheveux, celle qui sait tout.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points, ce qui est très bien pour quelqu'un qui n'a pas lu les livres, comme moi.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points, il y a eu un sort mal lancé, peut-être le truc qui fait léviter.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : c'est expliqué dans un des films, je crois, celui où il pleut.`,
  },
  trait: {
    speedster: (s) => `Réponses lancées plus vite qu'une petite balle dorée avec des ailes : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque réponse a pris le temps d'un chaudron qui mijote : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `La deuxième moitié a tout sauvé, comme quelqu'un à la fin d'un des films, je ne sais plus qui.`,
    fader: () => `Un début brillant, puis un détraqueur est passé, ces trucs qui aspirent la bonne humeur.`,
    ghost: (s) => `${s.timeouts} manches sans réponse : le téléphone a dû transplaner, ou un mot comme ça.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, c'est presque une prophétie.`,
  },
  closer: {
    perfect: 'Dix points pour, euh, la maison concernée.',
    great: 'Le château est fier, enfin les tableaux qui bougent.',
    ok: 'On se revoit à la gare, quai neuf et quelque chose.',
    meh: 'Retour à la bibliothèque pour réviser, le rayon interdit est par là, je crois.',
    disaster: 'Ce n’est pas grave, le grand barbu aussi a raté des examens, je crois.',
  },
}

const RETRO_2026_VOICE: Voice = {
  headline: {
    perfect: (s) => `🗞️ ${s.displayName} : un sans-faute, l'année 2026 n'a plus de secret`,
    great: (s) => `📈 ${s.displayName} a très bien suivi l'actualité, à la une ce soir`,
    ok: (s) => `📰 ${s.displayName} a lu les gros titres, pas toujours les articles`,
    meh: (s) => `📵 ${s.displayName} a passé une partie de 2026 en mode avion`,
    disaster: (s) => `🛰️ ${s.displayName} rentre d'une année entière hors réseau`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une revue de presse sans une seule coquille.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, un niveau d'abonné premium.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, le niveau de quelqu'un qui scrolle les titres au réveil.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : l'actualité de 2026 a été suivie de très loin.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points, à croire que 2026 a eu lieu sans prévenir.`,
  },
  trait: {
    speedster: (s) => `Réponses au réflexe de breaking news : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque réponse a été vérifiée comme une dépêche sensible : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Le joueur s'est réveillé en deuxième partie de journal.`,
    fader: () => `Excellent à la une, nettement moins dans les pages suivantes.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : le direct a coupé plusieurs fois.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, digne d'un fil d'info en continu.`,
  },
  closer: {
    perfect: 'Rendez-vous l’an prochain pour la rétro 2027.',
    great: 'Encore un peu de veille et c’est la une assurée.',
    ok: 'Un abonnement aux notifications ne ferait pas de mal.',
    meh: 'Le récap de l’année est disponible en replay.',
    disaster: 'Bonne nouvelle : 2027 commence bientôt, tout le monde repart de zéro.',
  },
}

// Univers Lives (D88) : critique rock, sans citer aucun morceau ni artiste
const LIVES_VOICE: Voice = {
  headline: {
    perfect: (s) => `🎤 ${s.displayName} : un concert sans une fausse note`,
    great: (s) => `🔥 ${s.displayName} a mis le feu à la salle`,
    ok: (s) => `🎸 ${s.displayName} a tenu la scène, rappel compris`,
    meh: (s) => `🔇 ${s.displayName} a joué avec un ampli débranché`,
    disaster: (s) => `🚪 ${s.displayName} a écouté le concert depuis le parking`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : un live à graver directement en vinyle.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, une oreille de premier rang.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, le niveau d'un habitué des festivals.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : les bouchons d'oreille étaient peut-être de trop.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points, à croire que la sono était coupée.`,
  },
  trait: {
    speedster: (s) => `Réponses lancées comme un premier accord : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque morceau a été écouté jusqu'à la dernière note : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `La deuxième partie du concert a tout emporté, comme un bon rappel.`,
    fader: () => `Une première partie éclatante, puis la voix a un peu fatigué.`,
    ghost: (s) => `${s.timeouts} manches sans réponse : quelqu'un est parti chercher à boire pendant le solo.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, digne d'un medley sans pause.`,
  },
  closer: {
    perfect: 'Rappel ! Rappel !',
    great: 'La salle en redemande.',
    ok: 'Un bon concert, on reviendra à la prochaine tournée.',
    meh: 'Un peu de répétition avant la prochaine date.',
    disaster: 'Bonne nouvelle : la tournée continue, il reste des places.',
  },
}

// Univers Scènes musicales de films (D88) : critique cinéma, sans citer aucun film ni chanson
const SCENES_FILMS_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : une palme d'or, sans discussion`,
    great: (s) => `🎬 ${s.displayName} tient le premier rôle ce soir`,
    ok: (s) => `🍿 ${s.displayName} a vu les films, pas toujours jusqu'au générique`,
    meh: (s) => `📼 ${s.displayName} a regardé en accéléré`,
    disaster: (s) => `😴 ${s.displayName} s'est endormi avant la première scène`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une mémoire de cinémathèque.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, un vrai cinéphile du dimanche soir.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, le niveau d'un abonné au ciné-club.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : quelques scènes coupées au montage.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points, à croire que la bobine a brûlé.`,
  },
  trait: {
    speedster: (s) => `Réponses dégainées avant le clap : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque scène a été savourée jusqu'au dernier plan : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Le dernier acte a tout sauvé, comme dans les meilleurs films.`,
    fader: () => `Un premier acte brillant, puis un ventre mou.`,
    ghost: (s) => `${s.timeouts} scènes sans réponse : quelqu'un est parti chercher du pop-corn.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, un plan-séquence parfait.`,
  },
  closer: {
    perfect: 'Coupez ! Elle est dans la boîte.',
    great: 'Une nomination assurée.',
    ok: 'On en refait une, pour la sécurité.',
    meh: 'Rendez-vous au prochain ciné-club.',
    disaster: 'Pas grave, le director’s cut sera meilleur.',
  },
}

const NEUTRAL_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : sans-faute`,
    great: (s) => `🎯 ${s.displayName} frôle la perfection`,
    ok: (s) => `👍 ${s.displayName} tient la moyenne`,
    meh: (s) => `😅 ${s.displayName} a connu des jours meilleurs`,
    disaster: (s) => `🫠 ${s.displayName} a joué pour le plaisir`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise un ${score(s)} pour ${s.totalScore} points, rien à redire.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, très belle partie.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points, une partie honnête.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points, le quiz a résisté.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : le quiz a gagné cette manche.`,
  },
  trait: {
    speedster: (s) => `Des réflexes de buzzer : ${s.avgTimeUsedPct} % du chrono en moyenne sur les bonnes réponses.`,
    slowpoke: (s) => `Beaucoup de réflexion : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Une deuxième moitié bien meilleure que la première.`,
    fader: () => `Un départ canon, une fin plus laborieuse.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée.`,
  },
  closer: {
    perfect: 'Chapeau.',
    great: 'Presque parfait.',
    ok: 'Pas mal du tout.',
    meh: 'La prochaine sera la bonne.',
    disaster: 'L’important, c’est de participer.',
  },
}

// Univers La Noëlle (D105) : chroniqueur de veillée de Noël surannée, sans citer aucune réponse du quiz
const LA_NOELLE_VOICE: Voice = {
  headline: {
    perfect: (s) => `🎄 ${s.displayName} : un sans-faute digne de l’étoile au sommet du sapin`,
    great: (s) => `✨ ${s.displayName} brille comme une guirlande toute neuve`,
    ok: (s) => `🧣 ${s.displayName} tient bon au chaud près de la cheminée`,
    meh: (s) => `🛷 ${s.displayName} a pris quelques congères en chemin`,
    disaster: (s) => `🧦 ${s.displayName} repart avec une clémentine et un morceau de charbon`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une veillée de la Noëlle sans l’ombre d’un faux pas, la salle réclame une seconde part de bûche.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points, un très beau réveillon cinématographique.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, de quoi s’asseoir dignement autour du sapin.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : quelques classiques des fêtes ont visiblement pris la poussière.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : on dirait quelqu’un qui s’est endormi devant le bêtisier avant minuit.`,
  },
  trait: {
    speedster: (s) => `Réponses déballées plus vite que les cadeaux du 25 au matin : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque manche a été savourée comme un marron glacé : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `La deuxième partie de la veillée a tout rallumé, comme une belle flambée dans l’âtre.`,
    fader: () => `Départ plein d’entrain au vin chaud, puis une petite sieste digestive sur la fin.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : les yeux ont sans doute admiré les guirlandes un peu trop longtemps.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, un vrai chapelet de boules dorées.`,
  },
  closer: {
    perfect: 'Joyeuse Noëlle, et chapeau bas devant tant de panache !',
    great: 'Un dernier verre de lait de poule et la couronne est à portée.',
    ok: 'Une bien honnête veillée, on remettra une bûche l’an prochain.',
    meh: 'Un petit marathon de films d’hiver sous le plaid s’impose.',
    disaster: 'Qu’à cela ne tienne : l’essentiel à la Noëlle, c’est de ne pas rester seul au coin du feu.',
  },
}

// Univers Pop Culture Intemporelle (D109) : présentateur fun et bienveillant, sans aucune réponse du quiz
const POP_CULTURE_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : un sans-faute légendaire !`,
    great: (s) => `✨ ${s.displayName} maîtrise les classiques sur le bout des doigts`,
    ok: (s) => `🎮 ${s.displayName} garde une belle culture générale`,
    meh: (s) => `📺 ${s.displayName} a raté quelques rediffusions`,
    disaster: (s) => `🕹️ ${s.displayName} mérite une petite séance de rattrapage`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : niveau boss final validé sans perdre une seule vie.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : très solide du début au générique de fin.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, un score honorable sur des classiques bien variés.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : quelques tubes ou scènes cultes ont glissé entre les doigts.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : il reste encore pas mal de classiques à découvrir.`,
  },
  trait: {
    speedster: (s) => `Réflexes éclairs : ${s.avgTimeUsedPct} % du chrono en moyenne, aussi rapide qu'un combo gagnant.`,
    slowpoke: (s) => `Lecture calme et posée : ${s.avgTimeUsedPct} % du chrono en moyenne avant de valider.`,
    finisher: () => `Grosse montée en puissance sur la seconde moitié du parcours.`,
    fader: () => `Départ canon, puis un petit coup de fatigue avant le générique.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : un petit moment d'hésitation devant l'écran.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, une série de très belle facture.`,
  },
  closer: {
    perfect: 'Chapeau bas, la salle se lève pour l’ovation !',
    great: 'Encore un petit effort et le trophée suprême est à portée.',
    ok: 'De bonnes bases : une deuxième partie et le score s’envole.',
    meh: 'Un week-end canapé-playlists-films s’impose !',
    disaster: 'Pas de panique, même les grands classiques se découvrent un jour.',
  },
}

// Univers Années 90 — Made in France (D110) : nostalgie joyeuse, sans citer aucune réponse du quiz
const ANNEES_90_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : médaille d’or du millésime 90s !`,
    great: (s) => `💿 ${s.displayName} assure comme un CD 2 titres en boucle`,
    ok: (s) => `📼 ${s.displayName} garde de beaux réflexes cathodiques`,
    meh: (s) => `📻 ${s.displayName} a un peu perdu la fréquence FM`,
    disaster: (s) => `🕹️ ${s.displayName} doit souffler dans la cartouche`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : parcours sans faute, la cassette reste au sommet du hit-parade.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : un très beau retour dans les années 90.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, de jolis souvenirs encore bien frais.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : quelques tubes d’été et émissions cultes se sont fait la malle.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : un petit voyage en VHS de rattrapage s’impose.`,
  },
  trait: {
    speedster: (s) => `Déclenchement aussi rapide qu’un appel en direct : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Réflexion tranquille devant l’écran : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Magnifique remontée en seconde mi-temps, digne d’un match d’été.`,
    fader: () => `Gros démarrage à l’intro, puis petit ralentissement avant le générique.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : un petit moment de nostalgie devant le jingle.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, un vrai hit de l’été.`,
  },
  closer: {
    perfect: 'Ovation du public et confettis sur le plateau !',
    great: 'Encore un refrain et c’est le disque de diamant.',
    ok: 'De bons souvenirs, la revanche va être serrée.',
    meh: 'On rembobine la cassette et on remet ça !',
    disaster: 'L’essentiel, c’est de garder la bonne humeur des 90s.',
  },
}

// Univers Années 2000 — Made in France (D112) : nostalgie joyeuse, zéro spoil
const ANNEES_2000_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : un sans-faute en statut « En ligne » !`,
    great: (s) => `💿 ${s.displayName} cartonne comme un album gravé en 2004`,
    ok: (s) => `📱 ${s.displayName} garde de très bons réflexes des années 2000`,
    meh: (s) => `💻 ${s.displayName} a reçu quelques wizz en plein milieu`,
    disaster: (s) => `🔋 ${s.displayName} est passé en mode « Hors ligne » un peu tôt`,
  },
  opener: {
    perfect: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : score maximal, tout le blog est en ébullition.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : très belle traversée des années 2000.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points, de solides souvenirs encore intacts.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : quelques tubes et soirées télé se sont échappés.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : un petit rappel de playlist s’impose.`,
  },
  trait: {
    speedster: (s) => `Réponse envoyée plus vite qu’un message instantané : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Lecture calme et réfléchie : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Très belle accélération sur la fin du parcours.`,
    fader: () => `Gros démarrage, puis petit temps de chargement avant la ligne d’arrivée.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : un petit passage en mode « Absent ».`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, une série de champion.`,
  },
  closer: {
    perfect: 'Ovation générale et pluie de confettis numériques !',
    great: 'Encore un refrain et c’est le numéro un des ventes.',
    ok: 'De bons réflexes, la revanche va être serrée.',
    meh: 'On relance la playlist 2000s et on remet ça !',
    disaster: 'L’essentiel, c’est la bonne humeur.',
  },
}

const MARQUES_VOICE: Voice = {
  headline: {
    perfect: (s) => `📺 ${s.displayName} : un sans-faute, prêt pour le prime-time`,
    great: (s) => `✨ ${s.displayName} connaît ses classiques sur le bout des doigts`,
    ok: (s) => `🛍️ ${s.displayName} a bien suivi les coupures pub`,
    meh: (s) => `🔄 ${s.displayName} a zappé juste avant la réclame`,
    disaster: (s) => `📴 ${s.displayName} a laissé la télé éteinte toute la soirée`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : un œil de lynx sur les logos et l'oreille absolue sur les jingles.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : une belle maîtrise de la culture pub.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : de solides réflexes devant le petit écran.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : il va falloir revoir quelques classiques de la réclame.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : clairement immunisé contre la publicité.`,
  },
  trait: {
    speedster: (s) => `Réponse envoyée plus vite qu'un spot de 8 secondes : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Observation soigneuse de chaque détail : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Gros retour sur la deuxième moitié de la soirée.`,
    fader: () => `Départ éclair, puis petit coup de fatigue en fin de grille.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : un petit aller-retour à la cuisine pendant la pub.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, une vraie campagne gagnante.`,
  },
  closer: {
    perfect: 'Slogan validé, rendez-vous au sommet du box-office !',
    great: 'Encore un effort et c’est la palme d’or de la réclame.',
    ok: 'De bons réflexes, la revanche promet.',
    meh: 'On rembobine la cassette et on remet ça !',
    disaster: 'L’essentiel, c’est d’avoir ri devant les spots cultes.',
  },
}

const DISNEY_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏰 ${s.displayName} : un sans-faute totalement magique !`,
    great: (s) => `✨ ${s.displayName} connaît le château par cœur`,
    ok: (s) => `🌟 ${s.displayName} a bien suivi les histoires enchantées`,
    meh: (s) => `🎈 ${s.displayName} a raté quelques refrains en chemin`,
    disaster: (s) => `💤 ${s.displayName} s'est endormi avant la fin du dessin animé`,
  },
  opener: {
    perfect: (s, who) => `${who} signe un incroyable ${score(s)} et ${s.totalScore} points : la couronne du royaume lui revient sans discussion !`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : une mémoire digne d'une vraie star des dessins animés.`,
    ok: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : un beau voyage plein de musique et de sourires.`,
    meh: (s, who) => `${who} s'arrête à ${score(s)} et ${s.totalScore} points : une soirée cinéma s'impose pour réviser !`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : les enfants de la maison risquent de demander la revanche vite fait.`,
  },
  trait: {
    speedster: (s) => `Plus rapide qu'une étoile filante : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque réponse a été choisie bien tranquillement : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Quelle remontée magnifique sur la fin de l'aventure !`,
    fader: () => `Très joli départ avant un petit nuage en deuxième partie.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : un petit moment dans la lune.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d'affilée, quelle belle série magique !`,
  },
  closer: {
    perfect: 'Pluie d’étoiles et applaudissements dans tout le château !',
    great: 'Presque parfait, bravo pour ce superbe parcours.',
    ok: 'Une très jolie partie, on remet quand tu veux !',
    meh: 'Prépare le pop-corn pour le prochain marathon dessins animés !',
    disaster: 'L’essentiel, c’est de s’être bien amusé ensemble !',
  },
}

const JEUX_VIDEO_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : partie parfaite, aucun continue utilisé`,
    great: (s) => `🎮 ${s.displayName} a presque fini le jeu à 100 %`,
    ok: (s) => `🕹️ ${s.displayName} passe au niveau suivant`,
    meh: (s) => `🔋 ${s.displayName} a joué avec une manette mal chargée`,
    disaster: (s) => `💀 ${s.displayName} n’a pas passé le tutoriel`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : tous les niveaux, tous les secrets, zéro vie perdue.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : le boss final a eu très peur.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une progression solide, avec quelques chutes dans les trous.`,
    meh: (s, who) => `${who} s’arrête à ${score(s)} et ${s.totalScore} points : la sauvegarde remonte à un peu loin.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : la manette était peut-être tenue à l’envers.`,
  },
  trait: {
    speedster: (s) => `Un vrai speedrun : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Chaque menu lu jusqu’au bout : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Une deuxième moitié jouée avec toutes les améliorations débloquées.`,
    fader: () => `Départ canon, puis la batterie a lâché avant la fin.`,
    ghost: (s) => `${s.timeouts} manches laissées au chrono : le jeu était sûrement en pause.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d’affilée, joli combo.`,
  },
  closer: {
    perfect: 'Générique de fin mérité !',
    great: 'Encore un essai et le trophée platine tombe.',
    ok: 'La partie est sauvegardée, on reprend quand tu veux.',
    meh: 'Insère une pièce et retente ta chance !',
    disaster: 'Bonne nouvelle : on peut toujours recommencer.',
  },
}

const SPURS_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} : match parfait, zéro balle perdue`,
    great: (s) => `🏀 ${s.displayName} frôle le triple-double sur le parquet`,
    ok: (s) => `🖤 ${s.displayName} assure le collectif façon San Antonio`,
    meh: (s) => `📋 ${s.displayName} va avoir droit à un temps mort bien senti`,
    disaster: (s) => `😅 ${s.displayName} a encore les mains froides à l’échauffement`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : une partition de play-offs sans fausse note.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : un collectif huilé et une adresse redoutable.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une solide sortie dans le cinq majeur.`,
    meh: (s, who) => `${who} s’arrête à ${score(s)} et ${s.totalScore} points : il va falloir revoir les systèmes à l’entraînement.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : la planche a beaucoup souffert ce soir.`,
  },
  trait: {
    speedster: (s) => `Un jeu en transition supersonique : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Posé jusqu’au buzzer : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Un quatrième quart-temps de patron pour plier le match.`,
    fader: () => `Gros premier quart-temps, puis le banc a dû prendre le relais.`,
    ghost: (s) => `${s.timeouts} possessions laissées à l’horloge des 24 secondes.`,
    streak: (s) => `${s.maxStreak} paniers d’affilée, la main était bouillante.`,
  },
  closer: {
    perfect: 'Go Spurs Go, direction le plafond de la salle !',
    great: 'Encore un effort et le contrat max tombe.',
    ok: 'Bel esprit d’équipe, on remet ça au prochain match.',
    meh: 'Rendez-vous à la vidéo demain matin.',
    disaster: 'Même les plus grands ont connu des soirs sans adresse.',
  },
}

const BRETAGNE_VOICE: Voice = {
  headline: {
    perfect: (s) => `⚓ ${s.displayName} : traversée parfaite, cap plein ouest !`,
    great: (s) => `🌊 ${s.displayName} tient la barre en vrai capitaine breton`,
    ok: (s) => `⛵ ${s.displayName} garde le cap malgré les embruns`,
    meh: (s) => `🌧️ ${s.displayName} a pris un petit grain en chemin`,
    disaster: (s) => `😅 ${s.displayName} a oublié son ciré jaune à l’embarquement`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : un sans-faute digne des plus grands navigateurs.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : une belle traversée entre terre et mer.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : une escale solide, vent portant.`,
    meh: (s, who) => `${who} s’arrête à ${score(s)} et ${s.totalScore} points : la mer était un peu formée ce soir.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : le brouillard a caché quelques phares.`,
  },
  trait: {
    speedster: (s) => `Toutes voiles dehors : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Tranquille au rythme des marées : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Un final vent dans le dos pour rentrer au port en beauté.`,
    fader: () => `Bon départ au large, puis le vent a un peu molli en fin de parcours.`,
    ghost: (s) => `${s.timeouts} manches laissées filer au gré du courant.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d’affilée, une vraie série de marée haute.`,
  },
  closer: {
    perfect: 'Un verre de cidre bien mérité à l’arrivée !',
    great: 'Encore un petit bord et le pavillon est hissé tout en haut.',
    ok: 'Belle virée, on remet les voiles quand tu veux.',
    meh: 'Une bonne crêpe et on repart plus fort !',
    disaster: 'Même les vieux loups de mer ont connu des jours de pétole.',
  },
}

const HBO_VOICE: Voice = {
  headline: {
    perfect: (s) => `🏆 ${s.displayName} rafle tous les Emmy : saison parfaite !`,
    great: (s) => `📺 ${s.displayName} signe un épisode d’anthologie`,
    ok: (s) => `🎬 ${s.displayName} décroche son renouvellement pour la saison 2`,
    meh: (s) => `🎞️ ${s.displayName} a connu un petit coup de mou au milieu de saison`,
    disaster: (s) => `😅 ${s.displayName} a regardé le générique… puis s’est endormi`,
  },
  opener: {
    perfect: (s, who) => `${who} réalise ${score(s)} et ${s.totalScore} points : un sans-faute digne d’un final de série légendaire.`,
    great: (s, who) => `${who} termine à ${score(s)} pour ${s.totalScore} points : une prestation de prestige du dimanche soir.`,
    ok: (s, who) => `${who} signe ${score(s)} et ${s.totalScore} points : un pilote solide qui donne envie de voir la suite.`,
    meh: (s, who) => `${who} s’arrête à ${score(s)} et ${s.totalScore} points : quelques épisodes manquent encore au marathon.`,
    disaster: (s, who) => `${who} repart avec ${score(s)} et ${s.totalScore} points : il va falloir relancer un binge-watching d’urgence.`,
  },
  trait: {
    speedster: (s) => `Dégainage express avant même la fin du générique : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    slowpoke: (s) => `Un rythme contemplatif de prestige : ${s.avgTimeUsedPct} % du chrono en moyenne.`,
    finisher: () => `Un final de saison explosif qui a retourné tout le scénario.`,
    fader: () => `Un début de saison canon, puis quelques longueurs dans les derniers épisodes.`,
    ghost: (s) => `${s.timeouts} épisodes laissés passer sans appuyer sur la télécommande.`,
    streak: (s) => `${s.maxStreak} bonnes réponses d’affilée, un vrai marathon sans pause.`,
  },
  closer: {
    perfect: 'C’est officiel : pas de télé ordinaire ce soir, c’était du grand spectacle !',
    great: 'Encore un petit effort et la statuette est dans la vitrine.',
    ok: 'Belle séance, la suite au prochain épisode !',
    meh: 'Un week-end sur le canapé et la revanche est dans la poche.',
    disaster: 'Même les plus grandes séries ont parfois un pilote un peu hésitant.',
  },
}

const VOICES: Record<string, Voice> = {
  culture_mix: NEUTRAL_VOICE,
  logic_mix: NEUTRAL_VOICE,
  observe_mix: NEUTRAL_VOICE,
  blind_mix: LIVES_VOICE,
  love_actually: LOVE_ACTUALLY_VOICE,
  harry_potter: HARRY_POTTER_VOICE,
  retro_2026: RETRO_2026_VOICE,
  lives: LIVES_VOICE,
  scenes_films: SCENES_FILMS_VOICE,
  la_noelle: LA_NOELLE_VOICE,
  pop_culture: POP_CULTURE_VOICE,
  annees_90: ANNEES_90_VOICE,
  annees_2000: ANNEES_2000_VOICE,
  marques: MARQUES_VOICE,
  disney: DISNEY_VOICE,
  jeux_video: JEUX_VIDEO_VOICE,
  spurs: SPURS_VOICE,
  bretagne: BRETAGNE_VOICE,
  hbo: HBO_VOICE,
}

export function buildDeterministicSoloComment(themeId: string, s: SoloStats) {
  const voice = VOICES[themeId] ?? NEUTRAL_VOICE
  const tier = tierOf(s)
  const who = s.characterName && s.characterName !== s.displayName
    ? `${s.displayName}, dans la peau de ${s.characterName},`
    : s.displayName
  const sentences = [voice.opener[tier](s, who)]
  for (const t of traitsOf(s).slice(0, 2)) sentences.push(voice.trait[t](s))
  if (s.bestRound && tier !== 'perfect') {
    sentences.push(`Meilleur moment : la manche ${s.bestRound.round}, à ${s.bestRound.score} points.`)
  }
  sentences.push(voice.closer[tier])
  return { headline: voice.headline[tier](s), chronicle: sentences.join(' ') }
}

const TONES: Record<string, string> = {
  jeux_video:
    "Tu es un commentateur d'e-sport survolté, drôle et bienveillant qui débriefe la partie solo d'un joueur, avec le vocabulaire du jeu vidéo en général (niveau, boss, sauvegarde, combo). Mentionne le héros incarné seulement comme le rôle choisi. Ne cite aucun titre de jeu, studio, console, créateur, ville, pays ni année.",
  spurs:
    "Tu es un commentateur basket NBA passionné, drôle et bienveillant qui débriefe le match solo d'un fan des San Antonio Spurs, avec le vocabulaire du basket (parquet, buzzer, temps mort, transition, raquette). Le personnage incarné est une figure réelle : ne dis rien sur lui, mentionne-le seulement comme le rôle choisi. Ne cite aucun score, année, trophée, adversaire, ville, club français ni joueur non incarné par le joueur.",
  bretagne:
    "Tu es un conteur breton chaleureux, drôle et bienveillant qui débriefe la partie solo d'un joueur, avec le vocabulaire maritime et breton (marée, phare, embruns, crêpe, cidre, cap). Le personnage incarné est une figure réelle : ne dis rien sur lui, mentionne-le seulement comme le rôle choisi. Ne cite aucune ville, île, pointe, sommet, bataille, langue, journal, monument, pâtisserie, instrument ni année.",
  hbo:
    "Tu es un critique de séries TV vif, cinéphile, drôle et bienveillant qui débriefe la partie solo d'un fan de HBO (vocabulaire du dimanche soir, générique, pilote, Emmy, showrunner, cliffhanger). Mentionne le personnage incarné seulement comme le rôle choisi. Ne cite aucun titre de série, acteur, compositeur, chanson, ville, cocktail, champignon, entreprise ni chiffre précis du quiz.",
  culture_mix: "Commente les statistiques du quiz avec humour, sans citer de question ni de réponse.",
  logic_mix: "Salue la perspicacité du joueur sans dévoiler d’énigme ou de solution.",
  observe_mix: "Salue l’œil du joueur avec humour, sans citer de scène, de question ni de réponse.",
  blind_mix: "Tu es le DJ du blind test. Commente les scores avec humour, sans citer de titre ni d’artiste.",
  love_actually:
    "Tu es le maître de cérémonie vif, pince-sans-rire et chaleureux d'une soirée Love Actually. Fais des clins d'œil au film et au personnage incarné, sans jamais citer une chanson, un artiste, un CD, un lieu, une fête, un objet, un plat, un instrument ou une réplique précise du film, ni d'autre personnage que celui incarné par le joueur.",
  harry_potter:
    "Tu es le directeur barbu d'une école de sorciers, mais quelqu'un qui n'a vu les films que de loin : très sûr de toi et très approximatif (« je crois », « ou l'inverse », « c'est expliqué dans un des films »). Bienveillant. Ne cite aucun lieu, objet, créature, sort, potion, couleur de maison, musique ni personnage précis, à part le personnage incarné par le joueur.",
  lives:
    "Tu es un critique rock gouailleur, drôle et bienveillant qui commente le concert solo d'un fan. Le rôle choisi par le joueur est un artiste réel : ne dis rien sur lui, mentionne-le seulement comme le rôle choisi. Ne cite aucun morceau, aucun artiste, aucun lieu ni aucune date.",
  scenes_films:
    "Tu es un critique de cinéma facétieux, drôle et bienveillant qui commente la séance solo d'un cinéphile. Le rôle choisi par le joueur est un acteur réel : ne dis rien sur lui, mentionne-le seulement comme le rôle choisi. Ne cite aucun film, aucune chanson, aucun artiste ni aucun lieu.",
  retro_2026:
    "Tu es un chroniqueur de revue de presse satirique, vif et bienveillant qui conclut la rétro de l'année 2026. Le personnage incarné est une personnalité réelle : ne dis rien sur elle, aucune affirmation ni accusation, mentionne-la seulement comme le rôle choisi par le joueur. Ne cite aucun événement de l'année.",
  la_noelle:
    "Tu es le maître de cérémonie facétieux, chaleureux et légèrement suranné d'une « Veillée cinématographique de la Noëlle » (qui dit toujours « la Noëlle »). Commente la partie solo avec panache et bonne humeur hivernale. Ne cite aucun film, aucune chanson, aucun chanteur, aucune ville, aucun bâtiment, aucun ingrédient ni aucun chien précis du quiz, hors du personnage incarné par le joueur, et ne mentionne jamais Love Actually.",
  pop_culture:
    "Tu es un animateur pop culture vif, drôle et bienveillant qui commente la partie solo d'un joueur. Le personnage incarné est une icône réelle : mentionne-le uniquement comme le rôle choisi, sans rien inventer sur elle. Ne cite aucun titre de chanson, aucun artiste, aucun film, aucune série ni aucun jeu vidéo précis du quiz.",
  annees_90:
    "Tu es un animateur télé français joyeux, nostalgique et pince-sans-rire des années 90 (ambiance CD 2 titres, VHS et plateaux du samedi soir). Le personnage incarné est une personnalité réelle : mentionne-le uniquement comme le rôle choisi, sans rien inventer sur elle. Ne cite aucun titre de chanson, aucun artiste, aucun score, aucune émission, aucun film ni aucun objet précis du quiz.",
  annees_2000:
    "Tu es un animateur pop français joyeux, nostalgique et bienveillant des années 2000 (ambiance CD gravés, téléphones à clapet et prime-times TV). Le personnage incarné est une personnalité réelle : mentionne-le uniquement comme le rôle choisi, sans rien inventer sur elle. Ne cite aucun titre, artiste, joueur, émission, film ni application précise du quiz.",
  marques:
    "Tu es un animateur télé français complice et pince-sans-rire façon Culture Pub qui commente la partie solo d'un joueur. Le personnage incarné est une personnalité réelle : mentionne-le uniquement comme le rôle choisi, sans rien inventer sur elle. Ne cite aucune marque, aucun slogan, aucune pub, aucun titre ni aucun artiste précis du quiz.",
  disney:
    "Tu es un conteur chaleureux, joyeux et bienveillant d'une soirée quiz dessins animés Disney en famille (ton tout public, ludique et complice). Mentionne le rôle choisi sans rien inventer sur la personne réelle. Ne cite aucun nom de film, de chanson, de personnage ni d'animal précis du quiz.",
}

export function buildSoloSystemInstruction(themeId: string): string {
  const tone =
    TONES[themeId] ?? 'Tu es un présentateur de quiz vif, drôle et bienveillant.'
  return `${tone}
Style : oral, punchy, vannes précises accrochées aux vrais chiffres, zéro cliché plat d'animateur TV. On taquine avec esprit, on n'humilie jamais. N'invente aucun chiffre et ne parle d'aucune question ni d'aucune réponse du quiz.`
}

export function buildSoloPrompt(themeId: string, quizName: string, s: SoloStats): string {
  const firstHalfTotal = Math.ceil(s.questionCount / 2)
  const secondHalfTotal = Math.max(0, s.questionCount - firstHalfTotal)
  const speedLabel =
    s.avgTimeUsedPct === null
      ? 'aucune bonne réponse'
      : s.avgTimeUsedPct <= 25
      ? `${s.avgTimeUsedPct} % du chrono (très rapide)`
      : s.avgTimeUsedPct >= 70
      ? `${s.avgTimeUsedPct} % du chrono (posé)`
      : `${s.avgTimeUsedPct} % du chrono`
  const dynamics =
    secondHalfTotal > 0
      ? s.secondHalfCorrect >= s.firstHalfCorrect + 2
        ? `${s.firstHalfCorrect}/${firstHalfTotal} → ${s.secondHalfCorrect}/${secondHalfTotal} (grosse remontée)`
        : s.firstHalfCorrect >= s.secondHalfCorrect + 2
        ? `${s.firstHalfCorrect}/${firstHalfTotal} → ${s.secondHalfCorrect}/${secondHalfTotal} (essoufflement en fin de quiz)`
        : `${s.firstHalfCorrect}/${firstHalfTotal} → ${s.secondHalfCorrect}/${secondHalfTotal}`
      : `${s.correct}/${s.questionCount}`

  return `Un joueur vient de finir seul, chez lui, le quiz "${quizName}" (univers : ${themeId}). Commente UNIQUEMENT sa performance individuelle, sans le comparer à personne.

Joueur : ${s.displayName}${s.characterName ? ` (incarne ${s.characterName})` : ''}
- Bonnes réponses : ${s.correct}/${s.questionCount} ; mauvaises : ${s.wrong} ; manches laissées au chrono : ${s.timeouts}
- Score : ${s.totalScore} points (max théorique ${s.questionCount * 1025})
- Plus longue série : ${s.maxStreak}
- Vitesse moyenne sur les bonnes réponses : ${speedLabel}
- Dynamique (1re moitié → 2e moitié) : ${dynamics}${s.bestRound ? `\n- Meilleure manche : n° ${s.bestRound.round} (${s.bestRound.score} points)` : ''}

JSON en français : "headline" (titre drôle avec 1 emoji, ≤90 car.) et "chronicle" (3 à 4 phrases mordantes et chaleureuses qui jouent sur ces chiffres exacts).`
}
