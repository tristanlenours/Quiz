/**
 * Œil de lynx : scènes dessinées tirées au sort et questions posées une fois la scène disparue.
 * Une scène se déduit entièrement de sa référence (rangée dans `reveal_cover_url`) : le serveur en
 * tire le corrigé, la TV en tire le dessin. Aucun import, pour rester testable par Node.
 */
export type Option = { label: string, emoji: string }

export const colors = {
  red: { label: 'Rouge', emoji: '🔴', hex: '#e5383b' },
  blue: { label: 'Bleu', emoji: '🔵', hex: '#2b7fff' },
  green: { label: 'Vert', emoji: '🟢', hex: '#2fa84f' },
  yellow: { label: 'Jaune', emoji: '🟡', hex: '#ffd21f' },
  orange: { label: 'Orange', emoji: '🟠', hex: '#ff8a1f' },
  purple: { label: 'Violet', emoji: '🟣', hex: '#8b45d6' },
  white: { label: 'Blanc', emoji: '⚪', hex: '#ffffff' },
}
export type Color = keyof typeof colors
/** Teintes trop proches sur une TV mal réglée : jamais proposées ensemble. */
const confusing: Partial<Record<Color, Color[]>> = {
  orange: ['red', 'yellow'], red: ['orange'], yellow: ['orange'],
}

export const animals = {
  fox: { label: 'Le renard', of: 'du renard', emoji: '🦊' },
  bear: { label: 'L’ours', of: 'de l’ours', emoji: '🐻' },
  rabbit: { label: 'Le lapin', of: 'du lapin', emoji: '🐰' },
  cat: { label: 'Le chat', of: 'du chat', emoji: '🐱' },
  pig: { label: 'Le cochon', of: 'du cochon', emoji: '🐷' },
  frog: { label: 'La grenouille', of: 'de la grenouille', emoji: '🐸' },
  panda: { label: 'Le panda', of: 'du panda', emoji: '🐼' },
  mouse: { label: 'La souris', of: 'de la souris', emoji: '🐭' },
}
export type Animal = keyof typeof animals

export const hats = {
  crown: { label: 'Une couronne', emoji: '👑' },
  tophat: { label: 'Un haut-de-forme', emoji: '🎩' },
  cap: { label: 'Une casquette', emoji: '🧢' },
  egg: { label: 'Un œuf au plat', emoji: '🍳' },
  duck: { label: 'Un canard', emoji: '🦆' },
  cactus: { label: 'Un cactus', emoji: '🌵' },
  melon: { label: 'Une pastèque', emoji: '🍉' },
}
export type Hat = keyof typeof hats

export const objects = {
  balloon: { label: 'Un ballon', emoji: '🎈' },
  icecream: { label: 'Une glace', emoji: '🍦' },
  guitar: { label: 'Une guitare', emoji: '🎸' },
  umbrella: { label: 'Un parapluie', emoji: '☂️' },
  book: { label: 'Un livre', emoji: '📕' },
  fish: { label: 'Un poisson', emoji: '🐟' },
  bread: { label: 'Une baguette', emoji: '🥖' },
}
export type Held = keyof typeof objects

export const gags = {
  ghost: { label: 'Un fantôme', emoji: '👻' },
  ufo: { label: 'Une soucoupe volante', emoji: '🛸' },
  pizza: { label: 'Une pizza volante', emoji: '🍕' },
  sock: { label: 'Une chaussette', emoji: '🧦' },
  snail: { label: 'Un escargot', emoji: '🐌' },
  dino: { label: 'Un dinosaure', emoji: '🦖' },
}
export type Gag = keyof typeof gags

/** `decor` : le grand élément coloré du fond. `item` : les petits objets à compter au premier plan. */
export const places = {
  market: { title: 'Le marché de Noël', decor: 'était le toit du chalet', items: 'bonshommes de neige' },
  beach: { title: 'La plage', decor: 'était la voile du bateau', items: 'étoiles de mer' },
  living: { title: 'Le salon', decor: 'étaient les rideaux', items: 'cadeaux' },
  forest: { title: 'La forêt', decor: 'était la montgolfière', items: 'champignons' },
  moon: { title: 'La Lune', decor: 'était la fusée', items: 'drapeaux' },
  disco: { title: 'La boum', decor: 'étaient les rideaux derrière les danseurs', items: 'ananas' },
}
export type Place = keyof typeof places
export const placeIds = Object.keys(places) as Place[]

export type Actor = {
  animal: Animal, sweater: Color, hat: Hat, held: Held
  quirk?: 'flip' | 'sleep' | 'tongue'
}
export type Scene = {
  place: Place, cast: Actor[], decor: Color, gag: Gag, count: number
  /** Emplacements des objets à compter, de 0 à 6. */
  spots: number[]
}

export const levels = {
  easy: { label: 'Tranquille', cast: 4, view: 15 },
  hard: { label: 'Coriace', cast: 6, view: 9 },
}
export type ObserveLevel = keyof typeof levels

/** Trois questions par scène, de la plus évidente au détail que personne n'a vu. */
export const steps = [
  { badge: '🐣', kinds: ['decor', 'gag', 'absent'] },
  { badge: '🦊', kinds: ['wearer', 'held', 'flip', 'sleep', 'tongue'] },
  { badge: '🦉', kinds: ['sweater', 'count', 'left', 'hat', 'holder'] },
] as const
export type Kind = (typeof steps)[number]['kinds'][number]
export const perScene = steps.length

export type SceneRef = {
  seed: number, place: Place, cast: number, kind: Kind, subject: number, step: number, view: number
}

/** `scene:<graine>.<lieu>.<personnages>.<question>.<sujet>:<étape>:<secondes>`, lue aussi par `sceneLeadMs`. */
export const writeRef = (r: SceneRef) =>
  `scene:${r.seed}.${r.place}.${r.cast}.${r.kind}.${r.subject}:${r.step}:${r.view}`

export function readRef(value?: string | null): SceneRef | null {
  const m = /^scene:(\d+)\.(\w+)\.(\d)\.(\w+)\.(\d):(\d):(\d+)$/.exec(value ?? '')
  if (!m || !Object.hasOwn(places, m[2])) return null
  const ref = {
    seed: +m[1], place: m[2] as Place, cast: +m[3], kind: m[4] as Kind,
    subject: +m[5], step: +m[6], view: +m[7],
  }
  const known = steps[ref.step]?.kinds as readonly string[] | undefined
  return known?.includes(ref.kind) && ref.cast >= 4 && ref.cast <= 6 && ref.subject < ref.cast ? ref : null
}

/** Générateur déterministe (mulberry32) : même graine, même scène sur le serveur et la TV. */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rand: () => number = Math.random): T[] {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[]

export function buildScene({ seed, place, cast: size }: Pick<SceneRef, 'seed' | 'place' | 'cast'>): Scene {
  const rand = random(seed)
  const who = shuffle(keys(animals), rand)
  const sweater = shuffle(keys(colors), rand)
  const hat = shuffle(keys(hats), rand)
  const held = shuffle(keys(objects), rand)
  const cast: Actor[] = Array.from({ length: size }, (_, i) => ({
    animal: who[i], sweater: sweater[i], hat: hat[i], held: held[i],
  }))
  const quirky = shuffle(cast, rand)
  quirky[0].quirk = 'flip'
  quirky[1].quirk = 'sleep'
  quirky[2].quirk = 'tongue'
  const count = 2 + Math.floor(rand() * 5)
  return {
    place, cast, count,
    decor: shuffle(keys(colors), rand)[0],
    gag: shuffle(keys(gags), rand)[0],
    spots: shuffle([0, 1, 2, 3, 4, 5, 6], rand).slice(0, count),
  }
}

export type Ask = {
  body: string
  choices: { body: string, is_correct: boolean }[]
  /** Phrase affichée à la révélation. */
  caption: string
  /** Personnages sous le projecteur (rang dans la troupe), ou l'intrus absent. */
  actor?: number
  absent?: Animal
}

const text = ({ emoji, label }: Option) => emoji + ' ' + label
const lower = (s: string) => s[0].toLowerCase() + s.slice(1)

export function ask(ref: SceneRef): Ask {
  const scene = buildScene(ref)
  // Suite distincte de celle de la scène : changer une question ne change pas le dessin.
  const rand = random(ref.seed ^ (0x9e3779b9 + ref.step))
  const me = scene.cast[ref.subject]
  const others = shuffle(scene.cast.filter((a) => a !== me), rand)
  const name = lower(animals[me.animal].label)

  const pick = (answer: Option, wrong: Option[]) =>
    [answer, ...wrong.slice(0, 3)].map((c, i) => ({ body: text(c), is_correct: i === 0 }))
  const amongAnimals = () => pick(animals[me.animal], others.map((a) => animals[a.animal]))
  const amongColors = (c: Color) => pick(colors[c],
    shuffle(keys(colors), rand).filter((o) => o !== c && !confusing[c]?.includes(o)).map((o) => colors[o]))
  const quirk = (q: Actor['quirk'], body: string, caption: string): Ask => {
    const actor = scene.cast.findIndex((a) => a.quirk === q)
    const star = scene.cast[actor]
    return {
      body, actor, caption: animals[star.animal].label + ' ' + caption,
      choices: pick(animals[star.animal],
        shuffle(scene.cast.filter((a) => a !== star), rand).map((a) => animals[a.animal])),
    }
  }

  switch (ref.kind) {
    case 'decor': return {
      body: `De quelle couleur ${places[ref.place].decor} ?`, choices: amongColors(scene.decor),
      caption: 'C’était pourtant le plus gros truc de l’image !',
    }
    case 'gag': return {
      body: 'Qui a traversé la scène sans dire bonjour ?',
      choices: pick(gags[scene.gag], shuffle(keys(gags), rand).filter((g) => g !== scene.gag).map((g) => gags[g])),
      caption: gags[scene.gag].label + ', et pas même un petit coucou.',
    }
    case 'absent': {
      const absent = shuffle(keys(animals), rand).find((a) => !scene.cast.some((c) => c.animal === a))!
      return {
        body: 'Qui n’était PAS dans la scène ?', absent,
        choices: pick(animals[absent], shuffle(scene.cast, rand).map((a) => animals[a.animal])),
        caption: '« Moi ? J’étais chez le coiffeur. »',
      }
    }
    case 'wearer': return {
      body: `Qui portait ${lower(hats[me.hat].label)} sur la tête ?`, actor: ref.subject, choices: amongAnimals(),
      caption: `${animals[me.animal].label}. La grande classe.`,
    }
    case 'held': return {
      body: `Que tenait ${name} ?`, actor: ref.subject,
      choices: pick(objects[me.held], others.map((a) => objects[a.held])),
      caption: `${objects[me.held].label}. Ne demandez pas pourquoi.`,
    }
    case 'flip': return quirk('flip', 'Qui a fait un salto ?', 'réclame une note sur 10 !')
    case 'sleep': return quirk('sleep', 'Qui dormait debout ?', 'n’a rien vu non plus.')
    case 'tongue': return quirk('tongue', 'Qui tirait la langue ?', 'ne regrette absolument rien.')
    case 'sweater': return {
      body: `De quelle couleur était le pull ${animals[me.animal].of} ?`, actor: ref.subject,
      choices: amongColors(me.sweater), caption: 'Tricoté main, s’il vous plaît.',
    }
    case 'count': {
      const low = Math.max(1, Math.min(scene.count - Math.floor(rand() * 4), 4))
      return {
        body: `Combien y avait-il de ${places[ref.place].items} ?`,
        choices: [0, 1, 2, 3].map((i) => ({ body: String(low + i), is_correct: low + i === scene.count })),
        caption: `${scene.count} ${places[ref.place].items}, recomptez !`,
      }
    }
    case 'left': return {
      body: 'Qui était tout à gauche ?', actor: 0,
      choices: pick(animals[scene.cast[0].animal],
        shuffle(scene.cast.slice(1), rand).map((a) => animals[a.animal])),
      caption: `${animals[scene.cast[0].animal].label}. L’autre gauche ne compte pas.`,
    }
    case 'hat': return {
      body: `Qu’avait ${name} sur la tête ?`, actor: ref.subject,
      choices: pick(hats[me.hat], others.map((a) => hats[a.hat])),
      caption: `${hats[me.hat].label}, la mode de cet hiver.`,
    }
    case 'holder': return {
      body: `Qui tenait ${lower(objects[me.held].label)} ?`, actor: ref.subject, choices: amongAnimals(),
      caption: `${animals[me.animal].label}. Et pas question de prêter.`,
    }
  }
}

/**
 * Tirage d'une partie : un lieu différent par scène, les moins récents d'abord, et des types de
 * questions qui tournent. La dernière question ne porte jamais sur un personnage déjà montré seul
 * à la révélation précédente.
 */
export function drawScenes(count: number, level: ObserveLevel, recent: string[]) {
  const last = new Map(recent.map((id, i) => [id, i + 1]))
  const order = shuffle(placeIds)
    .sort((a, b) => (last.get('place-' + a) ?? 0) - (last.get('place-' + b) ?? 0)).slice(0, count)
  const kinds = steps.map((s) => shuffle(s.kinds as readonly Kind[]))
  const { cast, view } = levels[level]
  return order.flatMap((place, i) => {
    const seed = Math.floor(Math.random() * 0xffffffff)
    const seats = shuffle(Array.from({ length: cast }, (_, n) => n))
    let shown: number | undefined
    return steps.map(({ badge }, step) => {
      const kind = kinds[step][i % kinds[step].length]
      const base = { seed, place, cast, kind, step, view }
      const subject = seats.find((n) => n !== shown)!
      const question = ask({ ...base, subject })
      if (step === 1) shown = question.actor
      return {
        id: 'place-' + place, topic: `${badge} ${places[place].title}`,
        ref: writeRef({ ...base, subject }), ...question,
      }
    })
  })
}
