export interface AvatarCharacter {
  id: string
  name: string
  actor: string
  tagline: string
  emoji: string
  accent: string
  imageUrl: string
  /** Maison de Poudlard (thème Harry Potter uniquement, utilisée pour la Coupe des Quatre Maisons) */
  house?: HouseId
}

const STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/love-actually'

const SELFIE_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/selfies'

const SELFIE_AVATAR_REGEX = /^selfie_[a-z0-9]{8,24}$/i

export function isSelfieAvatarId(avatarId?: string | null): boolean {
  return Boolean(avatarId && SELFIE_AVATAR_REGEX.test(avatarId))
}

export const LOVE_ACTUALLY_AVATARS: AvatarCharacter[] = [
  {
    id: 'david',
    name: 'Le Premier Ministre',
    actor: 'Hugh Grant',
    tagline: 'Danseur étoile du 10 Downing Street',
    emoji: '🕺',
    accent: 'from-blue-500 to-indigo-700 border-blue-400',
    imageUrl: `${STORAGE_BASE}/david.png`,
  },
  {
    id: 'natalie',
    name: 'Natalie',
    actor: 'Martine McCutcheon',
    tagline: '« Oh, et puis merde ! » (Quartier de Wandsworth)',
    emoji: '☕',
    accent: 'from-pink-500 to-rose-700 border-pink-400',
    imageUrl: `${STORAGE_BASE}/natalie.png`,
  },
  {
    id: 'billy_mack',
    name: 'Billy Mack',
    actor: 'Bill Nighy',
    tagline: 'Rockstar déjantée en quête du numéro 1 de Noël',
    emoji: '🎸',
    accent: 'from-amber-500 to-red-700 border-amber-400',
    imageUrl: `${STORAGE_BASE}/billy_mack.png`,
  },
  {
    id: 'mark',
    name: 'Mark',
    actor: 'Andrew Lincoln',
    tagline: 'Témoin de mariage, caméscope toujours à la main',
    emoji: '🪧',
    accent: 'from-emerald-500 to-teal-700 border-emerald-400',
    imageUrl: `${STORAGE_BASE}/mark.png`,
  },
  {
    id: 'juliet',
    name: 'Juliet',
    actor: 'Keira Knightley',
    tagline: 'La mariée au chapeau gavroche & aux multiples dents',
    emoji: '😁',
    accent: 'from-purple-500 to-fuchsia-700 border-purple-400',
    imageUrl: `${STORAGE_BASE}/juliet.png?v=2`,
  },
  {
    id: 'jamie',
    name: 'Jamie',
    actor: 'Colin Firth',
    tagline: 'Écrivain amoureux en portugais approximatif',
    emoji: 'TYPE',
    accent: 'from-amber-600 to-yellow-800 border-amber-400',
    imageUrl: `${STORAGE_BASE}/jamie.png`,
  },
  {
    id: 'aurelia',
    name: 'Aurélia',
    actor: 'Lúcia Moniz',
    tagline: 'Plongeuse d’élite pour sauver un manuscrit',
    emoji: '🇵🇹',
    accent: 'from-cyan-500 to-blue-700 border-cyan-400',
    imageUrl: `${STORAGE_BASE}/aurelia.png`,
  },
  {
    id: 'karen',
    name: 'Karen',
    actor: 'Emma Thompson',
    tagline: 'Mère de famille modèle & costume de homard',
    emoji: '💿',
    accent: 'from-red-500 to-rose-800 border-red-400',
    imageUrl: `${STORAGE_BASE}/karen.png`,
  },
  {
    id: 'harry',
    name: 'Harry',
    actor: 'Alan Rickman',
    tagline: 'Pressé à la bijouterie... très pressé !',
    emoji: '📿',
    accent: 'from-slate-500 to-zinc-800 border-slate-400',
    imageUrl: `${STORAGE_BASE}/harry.png`,
  },
  {
    id: 'sam',
    name: 'Sam',
    actor: 'Thomas Brodie-Sangster',
    tagline: 'Amoureux transi de 11 ans, prêt à tout pour Joanna',
    emoji: '🥁',
    accent: 'from-sky-500 to-indigo-700 border-sky-400',
    imageUrl: `${STORAGE_BASE}/sam.png?v=2`,
  },
  {
    id: 'joanna',
    name: 'Joanna',
    actor: 'Olivia Olson',
    tagline: 'La diva du spectacle de Noël de l’école',
    emoji: '🎤',
    accent: 'from-fuchsia-500 to-purple-800 border-fuchsia-400',
    imageUrl: `${STORAGE_BASE}/joanna.png`,
  },
  {
    id: 'rufus',
    name: 'Rufus (Mr Bean)',
    actor: 'Rowan Atkinson',
    tagline: 'Maître suprême du paquet cadeau',
    emoji: '🎁',
    accent: 'from-yellow-500 to-amber-700 border-yellow-400',
    imageUrl: `${STORAGE_BASE}/rufus.png`,
  },
  {
    id: 'colin',
    name: 'Colin Frissell',
    actor: 'Kris Marshall',
    tagline: 'Dieu du sexe en partance pour le Wisconsin',
    emoji: '🇺🇸',
    accent: 'from-orange-500 to-red-700 border-orange-400',
    imageUrl: `${STORAGE_BASE}/colin.png?v=2`,
  },
  {
    id: 'mia',
    name: 'Mia',
    actor: 'Heike Makatsch',
    tagline: 'Cornes de diable rouges à la soirée de Noël',
    emoji: '😈',
    accent: 'from-rose-600 to-red-900 border-rose-400',
    imageUrl: `${STORAGE_BASE}/mia.png`,
  },
  {
    id: 'john',
    name: 'John',
    actor: 'Martin Freeman',
    tagline: 'Doublure lumière très polie dans les embouteillages',
    emoji: '🎬',
    accent: 'from-teal-500 to-emerald-800 border-teal-400',
    imageUrl: `${STORAGE_BASE}/john.png`,
  },
]

// Fix Jamie's emoji cleanly
LOVE_ACTUALLY_AVATARS[5].emoji = '🖋️'

export type HouseId = 'gryffondor' | 'serpentard' | 'serdaigle' | 'poufsouffle' | 'aucune'

export const HOGWARTS_HOUSES: Record<
  HouseId,
  { label: string; crest: string; from: string; to: string }
> = {
  gryffondor: { label: 'Gryffondor', crest: '🦁', from: '#740001', to: '#d3a625' },
  serpentard: { label: 'Serpentard', crest: '🐍', from: '#0b3d1a', to: '#8d9a92' },
  serdaigle: { label: 'Serdaigle', crest: '🦅', from: '#0e1a40', to: '#946b2d' },
  poufsouffle: { label: 'Poufsouffle', crest: '🦡', from: '#3b2f1e', to: '#ecb939' },
  aucune: { label: 'Elfe libre', crest: '✨', from: '#3f3f46', to: '#a3e635' },
}

// Photos des personnages tirées des films (D34), recadrées en carré sur le visage
const HP_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/harry-potter'

function wizard(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  house: HouseId
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji: HOGWARTS_HOUSES[house].crest,
    accent: house,
    imageUrl: `${HP_STORAGE_BASE}/${id}.jpg`,
    house,
  }
}

// Identifiants préfixés `hp_` : pas de collision avec Love Actually (ex. `harry`)
// Ton « à peu près » (D103) : surnoms décalés, zéro nom d'acteur (ça ferait trop vrai connaisseur)
export const HARRY_POTTER_AVATARS: AvatarCharacter[] = [
  wizard('hp_harry', 'Harry Péteur', '', 'Le petit à lunettes. Il a un truc au front, un éclair ou une griffure', 'gryffondor'),
  wizard('hp_hermione', 'Miss Je-sais-tout', '', 'Elle lève tout le temps la main. Elle a sûrement lu les livres', 'gryffondor'),
  wizard('hp_ron', 'Rouquin malin', '', 'Le copain. Il est dans tous les films, je crois, il mange', 'gryffondor'),
  wizard('hp_neville', 'Le beau gosse en vrai', '', 'Au début il est nul, à la fin il est bien. Ou l’inverse, j’ai décroché au 3', 'gryffondor'),
  wizard('hp_twins', 'Les 2 rouquins pas malins', '', 'Deux frères, ou le même en deux fois. Ils font des blagues', 'gryffondor'),
  wizard('hp_hagrid', 'Le nain géant', '', 'Le grand barbu. Il est gentil, mais il a l’air sale', 'gryffondor'),
  wizard('hp_dumbledore', 'Gandalf', '', 'Le vieux directeur. À un moment il part, ou il revient en blanc, je crois', 'gryffondor'),
  wizard('hp_mcgonagall', 'La vieille sévère', '', 'Elle a un grand chapeau et l’air strict. Il paraît qu’elle est sympa', 'gryffondor'),
  wizard('hp_draco', 'Le blondinet insupportable', '', 'Toujours coiffé au gel. Son père a un souci avec quelqu’un', 'serpentard'),
  wizard('hp_snape', 'Le prof aux cheveux gras', '', 'Il fait la tête tout le film. À la fin on apprend un truc, j’ai pas suivi', 'serpentard'),
  wizard('hp_bellatrix', 'La dame mal coiffée', '', 'Elle crie beaucoup et elle a l’air fatiguée. Faut dormir, madame', 'serpentard'),
  wizard('hp_voldemort', 'Celui dont j’ai oublié le nom', '', 'Le grand méchant sans nez. C’est très bien expliqué dans le 2, ou le 4', 'serpentard'),
  wizard('hp_luna', 'La blonde perchée', '', 'Un peu à côté de la plaque. On l’aime bien, sans trop savoir pourquoi', 'serdaigle'),
  wizard('hp_cedric', 'Le Poufsouf', '', 'Le beau gosse de la pire maison. C’est pas lui dans Twilight ?', 'poufsouffle'),
  wizard('hp_dobby', 'Gollum', '', 'Le petit truc avec les oreilles. Il y a une histoire de chaussette ou d’anneau', 'aucune'),
]

// Personnalités de l'année (D46) : photos Wikimedia Commons recadrées en carré sur le visage
const RETRO_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/retro-2026'

function star(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji,
    accent: 'from-indigo-500 to-amber-600 border-indigo-400',
    imageUrl: `${RETRO_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `r26_` : pas de collision avec les autres univers
export const RETRO_2026_AVATARS: AvatarCharacter[] = [
  star('r26_shakira', 'Shakira', 'Chanteuse', 'Les hanches ne mentent toujours pas', '💃'),
  star('r26_mbappe', 'Kylian Mbappé', 'Capitaine des Bleus', 'Le brassard, la vitesse et le contrat qui va avec', '⚽'),
  star('r26_wemby', 'Victor Wembanyama', 'Basketteur', 'La tête dans les nuages, littéralement', '🏀'),
  star('r26_taylor', 'Taylor Swift', 'Chanteuse', 'Une ère de plus, et les stades n’ont toujours pas désempli', '✨'),
  star('r26_lahaye', 'Jean-Luc Lahaye', 'Chanteur', 'Les années 80 ne l’ont jamais vraiment quitté', '🎤'),
  star('r26_alysa', 'Alysa Liu', 'Patineuse', 'L’or autour du cou et les rayures dans les cheveux', '⛸️'),
  star('r26_leon', 'Léon XIV', 'Pape', 'Premier pape américain, supporter des White Sox', '⛪'),
  star('r26_cuillandre', 'François Cuillandre', 'Ancien maire de Brest', 'Une carrière entière sous la pluie', '⚓'),
  star('r26_roudaut', 'Stéphane Roudaut', 'Maire de Brest', 'Le nouveau locataire de l’hôtel de ville', '🔑'),
  star('r26_ophelie', 'Ophélie Meunier', 'Animatrice télé', 'Askip elle est du fion', '📺'),
  star('r26_orelien', 'Thélyson Orélien', 'Prompteur', 'Toute la rentrée littéraire n’a parlé que de lui', '📖'),
  star('r26_celine', 'Céline Dion', 'Chanteuse', 'Six ans d’absence, et les mouchoirs sont déjà sortis', '🎶'),
  star('r26_bruel', 'Patrick Bruel', 'Chanteur', 'Champion de poker à ses heures', '🃏'),
  star('r26_lula', 'Lula', 'Président du Brésil', 'Trois mandats et toujours la barbe', '🇧🇷'),
  star('r26_altman', 'Sam Altman', 'OpenAI', 'Promet l’IA générale pour l’an prochain, chaque année', '🤖'),
]

// Univers Lives (D88) : bêtes de scène, photos Wikimedia Commons recadrées en carré.
// Aucune réponse du quiz Lives parmi eux ni dans leurs sous-titres.
const LIVES_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/lives'

function performer(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji,
    accent: 'from-fuchsia-500 to-violet-700 border-fuchsia-400',
    imageUrl: `${LIVES_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `lv_`
export const LIVES_AVATARS: AvatarCharacter[] = [
  performer('lv_freddie', 'Freddie Mercury', 'Queen', 'Vingt minutes à Live Aid, et tout le stade a chanté avec lui', '🎤'),
  performer('lv_beyonce', 'Beyoncé', 'Queen B', 'Un show à Coachella si grand qu’on a renommé le festival', '🐝'),
  performer('lv_prince', 'Prince', 'Le Kid de Minneapolis', 'Un solo sous la pluie à la mi-temps du Super Bowl', '💜'),
  performer('lv_springsteen', 'Bruce Springsteen', 'The Boss', 'Trois heures de concert, et toujours un rappel de plus', '🎸'),
  performer('lv_jagger', 'Mick Jagger', 'The Rolling Stones', 'Soixante ans de tournée sans jamais tenir en place', '👄'),
  performer('lv_tina', 'Tina Turner', 'Queen of Rock’n’Roll', 'L’énergie la plus célèbre de la scène', '💃'),
  performer('lv_bowie', 'David Bowie', 'Ziggy Stardust', 'A fait ses adieux à Ziggy en plein concert, sans prévenir personne', '⚡'),
  performer('lv_hendrix', 'Jimi Hendrix', 'Guitar hero', 'A joué l’hymne américain à Woodstock, à sa façon', '🔥'),
  performer('lv_joplin', 'Janis Joplin', 'La voix de Woodstock', 'Une voix qui arrache tout, de Monterey à Woodstock', '🌼'),
  performer('lv_amy', 'Amy Winehouse', 'Soul de Camden', 'Le chignon le plus haut de la soul', '💄'),
  performer('lv_johnny', 'Johnny Hallyday', 'L’idole des jeunes', 'Allume le feu dans les stades depuis des décennies', '🏍️'),
  performer('lv_stromae', 'Stromae', 'Maestro belge', 'Une chorégraphie de bras que toute la salle refait', '🕺'),
  performer('lv_gaga', 'Lady Gaga', 'Little Monsters', 'Arrivée au Super Bowl en sautant du toit du stade', '🦄'),
  performer('lv_bono', 'Bono', 'U2', 'Les lunettes teintées, même en concert de nuit', '🕶️'),
  performer('lv_billie', 'Billie Eilish', 'Génération Z', 'Remplit les arènes en chuchotant', '🖤'),
]

// Univers Scènes musicales de films (D88) : acteurs connus pour une scène chantée ou dansée
// qui n'est pas une question du quiz. Photos Wikimedia Commons.
const SCENES_FILMS_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/scenes-films'

function screenDancer(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji,
    accent: 'from-amber-500 to-red-700 border-amber-400',
    imageUrl: `${SCENES_FILMS_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `sf_`
export const SCENES_FILMS_AVATARS: AvatarCharacter[] = [
  screenDancer('sf_swayze', 'Patrick Swayze', 'Johnny Castle', 'On ne laisse pas Bébé dans un coin', '💃'),
  screenDancer('sf_gosling', 'Ryan Gosling', 'Sebastian, puis Ken', 'Pianiste de jazz ou Ken, toujours en rythme', '🎹'),
  screenDancer('sf_stone', 'Emma Stone', 'Mia', 'Des claquettes au crépuscule au-dessus de Los Angeles', '🌅'),
  screenDancer('sf_murray', 'Bill Murray', 'Bob Harris', 'Le karaoké le plus mélancolique de Tokyo', '🎤'),
  screenDancer('sf_phoenix', 'Joaquin Phoenix', 'Arthur Fleck', 'Descend un escalier en dansant, et personne n’ose l’arrêter', '🃏'),
  screenDancer('sf_isaac', 'Oscar Isaac', 'Nathan', 'Une danse disco impeccable au milieu d’un huis clos glaçant', '🕺'),
  screenDancer('sf_hemsworth', 'Chris Hemsworth', 'Thor', 'Un combat final porté par un vieux riff de rock', '⚡'),
  screenDancer('sf_clooney', 'George Clooney', 'Danny Ocean', 'Regarde les fontaines danser après le casse', '⛲'),
  screenDancer('sf_elgort', 'Ansel Elgort', 'Baby', 'Les écouteurs vissés aux oreilles, même pour aller chercher les cafés', '🎧'),
  screenDancer('sf_dicaprio', 'Leonardo DiCaprio', 'Jordan Belfort', 'A appris à se taper la poitrine en rythme', '💸'),
  screenDancer('sf_robbie', 'Margot Robbie', 'Barbie', 'Lance la soirée dansante dans sa maison de rêve', '💖'),
  screenDancer('sf_reynolds', 'Ryan Reynolds', 'Deadpool', 'Danse même quand personne ne le lui demande', '🗡️'),
  screenDancer('sf_smith', 'Will Smith', 'Agent J', 'Le film et la chanson, en même temps', '🕶️'),
  screenDancer('sf_tatum', 'Channing Tatum', 'Magic Mike', 'Un pas de danse et toute la salle se lève', '🔥'),
  screenDancer('sf_walken', 'Christopher Walken', 'Danseur caché', 'Acteur inquiétant, danseur de génie', '🎩'),
]

// Univers La Noëlle (D105) : 15 figures cultes des films de Noël (hors Love Actually).
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const LA_NOELLE_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/la-noelle'

function noelleHero(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji,
    accent: 'from-emerald-500 to-amber-600 border-amber-400',
    imageUrl: `${LA_NOELLE_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `ln_` : aucune collision avec les autres univers
export const LA_NOELLE_AVATARS: AvatarCharacter[] = [
  noelleHero('ln_kevin', 'Kevin McCallister', 'Macaulay Culkin', 'Stratège en pièges domestiques et amateur de pizzas au fromage', '🏠'),
  noelleHero('ln_harry', 'Harry Lyme', 'Joe Pesci', 'Cambrioleur du réveillon allergique aux poignées brûlantes', '🔦'),
  noelleHero('ln_mcclane', 'John McClane', 'Bruce Willis', 'Flic new-yorkais en débardeur, réveillon musclé à Los Angeles', '🔥'),
  noelleHero('ln_therese', 'Thérèse', 'Anémone', 'Standardiste au grand cœur et championne incontestée du tricot', '🧶'),
  noelleHero('ln_pierre', 'Pierre Mortez', 'Thierry Lhermitte', 'Détresse-Amitié bonjour, un sourire à toute épreuve', '☎️'),
  noelleHero('ln_felix', 'Félix', 'Gérard Jugnot', 'Père Noël au tempérament légèrement volcanique', '🎅'),
  noelleHero('ln_zezette', 'Zézette', 'Marie-Anne Chazel', 'Poussette bien garnie et sens inné de la fête', '🛒'),
  noelleHero('ln_grinch', 'Le Grinch', 'Jim Carrey', 'Allergique aux cantiques, au gui et à la bonne humeur', '💚'),
  noelleHero('ln_buddy', 'Buddy l’Elfe', 'Will Ferrell', 'Grand lutin enthousiaste qui crie « PÈRE NOËL ! » en magasin', '🧝'),
  noelleHero('ln_edward', 'Edward', 'Johnny Depp', 'Coiffeur de haies au cœur tendre et aux doigts affûtés', '✂️'),
  noelleHero('ln_billy', 'Billy Peltzer', 'Zach Galligan', 'A reçu une étrange boîte à fourrure sous le sapin', '🎁'),
  noelleHero('ln_scrooge', 'Ebenezer Scrooge', 'Michael Caine', 'Vieux grincheux visité par trois fantômes la veille de la Noëlle', '🕯️'),
  noelleHero('ln_bailey', 'George Bailey', 'James Stewart', 'Un ange lui a prouvé que la vie est belle en hiver', '🔔'),
  noelleHero('ln_griswold', 'Clark Griswold', 'Chevy Chase', '25 000 ampoules sur le toit, et ça va finir par s’allumer', '💡'),
  noelleHero('ln_howard', 'Howard Langston', 'Arnold Schwarzenegger', 'Prêt à tout pour dégoter un Turbo-Man le 24 décembre', '🤖'),
]

// Univers Pop Culture Intemporelle (D109) : 15 icônes cinéma, musique et jeu vidéo.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const POP_CULTURE_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/pop-culture'

function popIcon(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-violet-500 to-cyan-500 border-cyan-400',
    imageUrl: `${POP_CULTURE_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `pc_` : aucune collision avec les autres univers
export const POP_CULTURE_AVATARS: AvatarCharacter[] = [
  popIcon('pc_keanu', 'Keanu Reeves', 'Esquive les balles au ralenti et préfère les pilules bien choisies', '🕶️'),
  popIcon('pc_arnold', 'Arnold Schwarzenegger', 'Promet toujours de revenir avec des lunettes noires', '🤖'),
  popIcon('pc_sigourney', 'Sigourney Weaver', 'Garde son sang-froid même quand le vaisseau est très mal fréquenté', '🚀'),
  popIcon('pc_leonardo', 'Leonardo DiCaprio', 'Rêve dans un rêve, ou sur le pont d’un paquebot', '🎬'),
  popIcon('pc_scarlett', 'Scarlett Johansson', 'Passe du karaoké à Tokyo aux missions d’espionnage', '🎭'),
  popIcon('pc_tom_hanks', 'Tom Hanks', 'Cours toujours, avec une boîte de chocolats pas loin', '🍫'),
  popIcon('pc_bruce', 'Bruce Willis', 'Sauve la mise en débardeur sans jamais perdre son humour', '💥'),
  popIcon('pc_meryl', 'Meryl Streep', 'Une seule moue glaciale et tout le bureau se tait', '👠'),
  popIcon('pc_beyonce', 'Beyoncé', 'Règne sur la pop et le stade dès le premier accord', '👑'),
  popIcon('pc_rihanna', 'Rihanna', 'Parapluie prêt et tubes garantis sur toutes les pistes', '☔'),
  popIcon('pc_eminem', 'Eminem', 'Débit supersonique et capuche toujours vissée sur la tête', '🎧'),
  popIcon('pc_michael', 'Michael Jackson', 'Un pas en arrière qui a fait danser la planète entière', '🕺'),
  popIcon('pc_madonna', 'Madonna', 'Reine des métamorphoses et des refrains incontournables', '⭐'),
  popIcon('pc_elton', 'Elton John', 'Piano à queue, lunettes extravagantes et classiques éternels', '🎹'),
  popIcon('pc_miyamoto', 'Shigeru Miyamoto', 'Architecte japonais des mondes cultes à manette', '🎮'),
]

// Univers Années 90 — Made in France (D110) : 15 figures cultes des 90s en France.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const ANNEES_90_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/annees-90'

function icon90(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-fuchsia-500 to-cyan-400 border-yellow-300',
    imageUrl: `${ANNEES_90_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `a90_` : aucune collision avec les autres univers
export const ANNEES_90_AVATARS: AvatarCharacter[] = [
  icon90('a90_zidane', 'Zinédine Zidane', 'Numéro 10 légendaire des Bleus et maître du contrôle orienté', '⚽'),
  icon90('a90_barthez', 'Fabien Barthez', 'Gardien emblématique au crâne rasé porte-bonheur', '🧤'),
  icon90('a90_deschamps', 'Didier Deschamps', 'Capitaine infatigable du milieu de terrain', '🏆'),
  icon90('a90_cantona', 'Éric Cantona', 'Col relevé et aura de légende sur la pelouse', '👑'),
  icon90('a90_dorothee', 'Dorothée', 'Reine des mercredis après-midi et des dessins animés', '📺'),
  icon90('a90_gildas', 'Philippe Gildas', 'Voix et sourire mythiques de l’access TV', '🎙️'),
  icon90('a90_dechavanne', 'Christophe Dechavanne', 'Animateur survolté des soirées télé des années 90', '⚡'),
  icon90('a90_nagui', 'Nagui', 'Micro toujours prêt et punchlines garanties', '🎤'),
  icon90('a90_clavier', 'Christian Clavier', 'Pilier incontournable des comédies françaises cultes', '🎬'),
  icon90('a90_reno', 'Jean Reno', 'Du polar culte aux grandes comédies populaires', '😎'),
  icon90('a90_gad', 'Gad Elmaleh', 'Révélation humour de la toute fin de décennie', '😂'),
  icon90('a90_dion', 'Céline Dion', 'Voix planétaire des ballades des années 90', '🎶'),
  icon90('a90_goldman', 'Jean-Jacques Goldman', 'Refrains éternels et plumes en or de la chanson française', '🎸'),
  icon90('a90_mylene', 'Mylène Farmer', 'Icône pop mystérieuse et shows gigantesques', '🌟'),
  icon90('a90_depp', 'Johnny Depp', 'Idole cinéma d’une génération entière', '🎞️'),
]

// Univers Années 2000 — Made in France (D112) : 15 figures cultes des années 2000.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const ANNEES_2000_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/annees-2000'

function icon00(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-cyan-500 to-rose-500 border-pink-300',
    imageUrl: `${ANNEES_2000_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `a00_` : aucune collision avec les autres univers
export const ANNEES_2000_AVATARS: AvatarCharacter[] = [
  icon00('a00_henry', 'Thierry Henry', 'Accélération foudroyante et but enroulé petit filet', '⚽'),
  icon00('a00_tony_parker', 'Tony Parker', 'Meneur français aux bagues de champion outre-Atlantique', '🏀'),
  icon00('a00_mauresmo', 'Amélie Mauresmo', 'Revers à une main et sacres historiques sur gazon', '🎾'),
  icon00('a00_dujardin', 'Jean Dujardin', 'Sourcil levé, sourire ravageur et comédies cultes', '🎬'),
  icon00('a00_cotillard', 'Marion Cotillard', 'Des plateaux français jusqu’aux sommets d’Hollywood', '🌟'),
  icon00('a00_tautou', 'Audrey Tautou', 'Regard malicieux et charme incontournable du ciné français', '📷'),
  icon00('a00_canet', 'Guillaume Canet', 'Devant comme derrière la caméra, un pilier de la décennie', '🎥'),
  icon00('a00_omar_sy', 'Omar Sy', 'Du duo télé déjanté aux plus gros succès en salle', '😂'),
  icon00('a00_boon', 'Dany Boon', 'Roi des comédies populaires et des records au box-office', '🍿'),
  icon00('a00_foresti', 'Florence Foresti', 'Énergie débordante et sketchs devenus cultes', '🎤'),
  icon00('a00_sirkis', 'Nicola Sirkis', 'Guitares et refrains fédérateurs pour les grandes scènes', '🎸'),
  icon00('a00_zazie', 'Zazie', 'Mots ciselés et pop élégante sur toutes les ondes', '🎵'),
  icon00('a00_calogero', 'Calogero', 'Basse en avant et ballades pop entêtantes', '🎶'),
  icon00('a00_britney', 'Britney Spears', 'Icône pop mondiale de chaque balade en baladeur CD', '💿'),
  icon00('a00_timberlake', 'Justin Timberlake', 'Roi du groove pop et des chorégraphies millimétrées', '🕺'),
]

// Univers Marques & Culture Pub (D113) : 15 fondateurs et icônes du design / business.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const MARQUES_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/marques'

function brandIcon(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-amber-500 to-rose-600 border-amber-300',
    imageUrl: `${MARQUES_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `mq_` : aucune collision avec les autres univers
export const MARQUES_AVATARS: AvatarCharacter[] = [
  brandIcon('mq_coco', 'Coco Chanel', 'Tailleur chic, perles et élégance intemporelle', '👜'),
  brandIcon('mq_enzo', 'Enzo Ferrari', 'Rouge passion et moteurs qui chantent fort', '🏎️'),
  brandIcon('mq_ford', 'Henry Ford', 'A inventé la chaîne de montage… et le modèle T', '🚗'),
  brandIcon('mq_gates', 'Bill Gates', 'Une fenêtre ouverte sur tous les bureaux du monde', '💻'),
  brandIcon('mq_zuck', 'Mark Zuckerberg', 'Sweat gris et réseaux sociaux à l’échelle planétaire', '👍'),
  brandIcon('mq_bezos', 'Jeff Bezos', 'Des livres en carton devenus un géant du colis', '📦'),
  brandIcon('mq_musk', 'Elon Musk', 'Fusées, batteries et projets un peu fous', '🚀'),
  brandIcon('mq_ysl', 'Yves Saint Laurent', 'Le smoking version couture et le chic parisien', '✨'),
  brandIcon('mq_dior', 'Christian Dior', 'Grand couturier du New Look et des flacons mythiques', '👗'),
  brandIcon('mq_michelin', 'André Michelin', 'Des pneus bien ronds et des étoiles sur la route', '🛞'),
  brandIcon('mq_honda', 'Soichiro Honda', 'Ingénieur passionné de deux-roues et de moteurs', '🏍️'),
  brandIcon('mq_branson', 'Richard Branson', 'Entrepreneuriat rock’n’roll, disques et avions', '✈️'),
  brandIcon('mq_kamprad', 'Ingvar Kamprad', 'A réussi à faire monter une armoire avec une clé Allen', '🪑'),
  brandIcon('mq_jpg', 'Jean Paul Gaultier', 'Marinière iconique et audace sur les podiums', '⚓'),
  brandIcon('mq_lagerfeld', 'Karl Lagerfeld', 'Lunettes noires, col blanc et répliques tranchantes', '🕶️'),
]

// Univers Disney (D113) : 15 artistes, voix et créateurs liés à la galaxie Disney.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const DISNEY_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/disney'

function disneyIcon(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-sky-500 to-indigo-600 border-yellow-300',
    imageUrl: `${DISNEY_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `ds_` : aucune collision avec les autres univers
export const DISNEY_AVATARS: AvatarCharacter[] = [
  disneyIcon('ds_walt', 'Walt Disney', 'Le papa des dessins animés et des châteaux enchantés', '🏰'),
  disneyIcon('ds_tom_hanks', 'Tom Hanks', 'Voix mythique du cow-boy le plus fidèle du coffre à jouets', '🤠'),
  disneyIcon('ds_tim_allen', 'Tim Allen', 'Vers l’infini et au-delà, le sourire en plus', '🚀'),
  disneyIcon('ds_robin', 'Robin Williams', 'Une énergie magique sortie tout droit d’une lampe', '🪔'),
  disneyIcon('ds_rock', 'Dwayne Johnson', 'Un demi-dieu tatoué qui sait aussi pousser la chansonnette', '🌊'),
  disneyIcon('ds_emma_watson', 'Emma Watson', 'A toujours le nez dans un livre au milieu du château', '📚'),
  disneyIcon('ds_johnny', 'Johnny Depp', 'Capitaine pirate un peu bancal mais imbattable', '🏴‍☠️'),
  disneyIcon('ds_whoopi', 'Whoopi Goldberg', 'Le rire le plus malicieux de toute la savane', '🐾'),
  disneyIcon('ds_julie', 'Julie Andrews', 'Un parapluie volant et un sac sans fond', '☂️'),
  disneyIcon('ds_dick', 'Dick Van Dyke', 'Roi des pas de danse sur les toits de Londres', '🎩'),
  disneyIcon('ds_phil', 'Phil Collins', 'Des percussions qui donnent envie de sauter de liane en liane', '🥁'),
  disneyIcon('ds_elton', 'Elton John', 'Piano flamboyant et refrains gravés dans toutes les mémoires', '🎹'),
  disneyIcon('ds_menken', 'Alan Menken', 'Le magicien qui a composé nos chansons préférées', '🎼'),
  disneyIcon('ds_lin_manuel', 'Lin-Manuel Miranda', 'Des refrains ultra rythmés qu’on fredonne toute la journée', '🎵'),
  disneyIcon('ds_halle', 'Halle Bailey', 'Voix cristalline et rêves tout près des vagues', '🐚'),
]

// Univers Jeux vidéo (D147) : 15 héros de jeux, visuels officiels recadrés sur fond uni.
// Aucune réponse du pack dans les noms ou sous-titres.
const JEUX_VIDEO_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/jeux-video'

function gameHero(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-indigo-500 to-emerald-500 border-emerald-300',
    imageUrl: `${JEUX_VIDEO_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `jv_` : aucune collision avec les autres univers
export const JEUX_VIDEO_AVATARS: AvatarCharacter[] = [
  gameHero('jv_mario', 'Mario', 'Plombier de métier, mais on ne l’a jamais vu réparer un évier', '🍄'),
  gameHero('jv_peach', 'Princesse Peach', 'Change de château plus souvent que de robe', '👑'),
  gameHero('jv_yoshi', 'Yoshi', 'Avale tout ce qui passe et ne s’excuse jamais', '🦖'),
  gameHero('jv_bowser', 'Bowser', 'Grand romantique, très mauvais perdant', '🐢'),
  gameHero('jv_dk', 'Donkey Kong', 'La cravate, oui. Le pantalon, non', '🦍'),
  gameHero('jv_kirby', 'Kirby', 'Une boule rose à l’appétit franchement inquiétant', '🌸'),
  gameHero('jv_sonic', 'Sonic', 'Arrivé avant même que la partie commence', '💨'),
  gameHero('jv_lara', 'Lara Croft', 'Visite les musées par le toit', '🏺'),
  gameHero('jv_samus', 'Samus Aran', 'Chasse la prime en armure, même en plein été', '🚀'),
  gameHero('jv_ellie', 'Ellie', 'Guitare, blagues nulles et survie en forêt', '🎸'),
  gameHero('jv_snake', 'Solid Snake', 'Invisible sous son carton de déménagement', '📦'),
  gameHero('jv_cloud', 'Cloud Strife', 'Épée géante, coiffure assortie', '⚔️'),
  gameHero('jv_geralt', 'Geralt de Riv', 'Doit sauver le monde, préfère une partie de cartes', '🐺'),
  gameHero('jv_kratos', 'Kratos', 'Papa sévère, dossier chargé avec les dieux', '🪓'),
  gameHero('jv_chief', 'Master Chief', 'N’enlève jamais son casque, même à table', '🪖'),
]

// Aucune réponse du pack Spurs dans les noms ou sous-titres.
const SPURS_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/spurs'

function spursLegend(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-slate-400 to-zinc-800 border-slate-300',
    imageUrl: `${SPURS_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `sp_` : aucune collision avec les autres univers
export const SPURS_AVATARS: AvatarCharacter[] = [
  spursLegend('sp_wemby', 'Victor Wembanyama', 'Ailes déployées au-dessus du Texas', '👽'),
  spursLegend('sp_duncan', 'Tim Duncan', 'Le tir avec la planche en silence', '🏀'),
  spursLegend('sp_parker', 'Tony Parker', 'Le tear-drop le plus rapide de l’Ouest', '🇫🇷'),
  spursLegend('sp_ginobili', 'Manu Ginóbili', 'Euro-step et passes aveugles', '🇦🇷'),
  spursLegend('sp_popovich', 'Gregg Popovich', 'Temps mort après une seule perte de balle', '📋'),
  spursLegend('sp_robinson', 'David Robinson', 'L’Amiral qui règne dans la raquette', '⚓'),
  spursLegend('sp_gervin', 'George Gervin', 'Le finger-roll le plus soyeux de la ligue', '🧊'),
  spursLegend('sp_leonard', 'Kawhi Leonard', 'Deux paluches grandes comme des raquettes', '🖐️'),
  spursLegend('sp_horry', 'Robert Horry', 'Le sniper qui ne tremble qu’en mai', '🎯'),
  spursLegend('sp_bowen', 'Bruce Bowen', 'Trois points dans le corner et zéro espace', '🔒'),
  spursLegend('sp_avery', 'Avery Johnson', 'Le petit général qui guidait les géants', '🎖️'),
  spursLegend('sp_elliott', 'Sean Elliott', 'Un tir miraculeux sur la pointe des pieds', '✨'),
  spursLegend('sp_diaw', 'Boris Diaw', 'Expresso dans le vestiaire et passe laser', '☕'),
  spursLegend('sp_mills', 'Patty Mills', 'Énergie pure et tir rapide du banc', '⚡'),
  spursLegend('sp_fox', 'De’Aaron Fox', 'Vitesse de pointe dans le backcourt', '🦊'),
]

// Aucune réponse du pack Bretagne dans les noms ou sous-titres.
const BRETAGNE_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/bretagne'

function bretonFigure(
  id: string,
  name: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor: '',
    tagline,
    emoji,
    accent: 'from-sky-500 to-slate-900 border-slate-200',
    imageUrl: `${BRETAGNE_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `br_` : aucune collision avec les autres univers
export const BRETAGNE_AVATARS: AvatarCharacter[] = [
  bretonFigure('br_surcouf', 'Robert Surcouf', 'Corsaire malouin à l’abordage', '🏴‍☠️'),
  bretonFigure('br_cartier', 'Jacques Cartier', 'Cap sur le Saint-Laurent depuis Saint-Malo', '⛵'),
  bretonFigure('br_stivell', 'Alan Stivell', 'Harpe celtique et souffle de Brocéliande', '🎵'),
  bretonFigure('br_tabarly', 'Éric Tabarly', 'Légende de Pen Duick sur tous les océans', '🌊'),
  bretonFigure('br_chateaubriand', 'Chateaubriand', 'Rêveur romantique face au Grand Bé', '✒️'),
  bretonFigure('br_gauguin', 'Paul Gauguin', 'Couleurs vives au moulin de Pont-Aven', '🎨'),
  bretonFigure('br_verne', 'Jules Verne', 'Vingt mille lieues depuis les quais de Loire', '🧭'),
  bretonFigure('br_hinault', 'Bernard Hinault', 'Le Blaireau, cinq fois maillot jaune', '🚴'),
  bretonFigure('br_nolwenn', 'Nolwenn Leroy', 'Voix celtique entre brume et embruns', '🎤'),
  bretonFigure('br_duguesclin', 'Bertrand du Guesclin', 'Connétable au courage sans faille', '🛡️'),
  bretonFigure('br_tiersen', 'Yann Tiersen', 'Accordéon et piano face à l’horizon', '🎹'),
  bretonFigure('br_danarbraz', 'Dan Ar Braz', 'Guitare électrique sur l’héritage des Celtes', '🎸'),
  bretonFigure('br_desjoyeaux', 'Michel Desjoyeaux', 'Double vainqueur autour du globe', '⛵'),
  bretonFigure('br_servat', 'Gilles Servat', 'Barde engagé et voix des veillées', '🎶'),
  bretonFigure('br_kersauson', 'Olivier de Kersauson', 'Humour salé et records autour du monde', '⚓'),
]

// Univers HBO (D160) : 15 figures cultes des séries HBO.
// Photos Wikimedia Commons recadrées en carré. Aucune réponse du pack dans les noms ou sous-titres.
const HBO_STORAGE_BASE =
  'https://ljtbtwaknnbdzbktxvfl.supabase.co/storage/v1/object/public/quiz-media/avatars/hbo'

function hboIcon(
  id: string,
  name: string,
  actor: string,
  tagline: string,
  emoji: string
): AvatarCharacter {
  return {
    id,
    name,
    actor,
    tagline,
    emoji,
    accent: 'from-amber-500 to-zinc-900 border-amber-300',
    imageUrl: `${HBO_STORAGE_BASE}/${id}.jpg`,
  }
}

// Identifiants préfixés `hbo_` : aucune collision avec les autres univers
export const HBO_AVATARS: AvatarCharacter[] = [
  hboIcon('hbo_tyrion', 'Tyrion Lannister', 'Peter Dinklage', 'Boit du vin, lit des livres et règle ses comptes au conseil restreint', '🍷'),
  hboIcon('hbo_daenerys', 'Daenerys', 'Emilia Clarke', 'Arrive en soirée avec trois œufs qui ont très bien éclos', '🐉'),
  hboIcon('hbo_jon', 'Jon Snow', 'Kit Harington', 'Ne sait rien, paraît-il, mais a toujours une lame sous la main', '🐺'),
  hboIcon('hbo_tony', 'Tony', 'James Gandolfini', 'Patron du New Jersey qui adore les canards dans sa piscine', '🦆'),
  hboIcon('hbo_omar', 'Omar Little', 'Michael K. Williams', 'Siffle un air célèbre au coin de la rue avant d’arriver', '🎵'),
  hboIcon('hbo_stringer', 'Stringer Bell', 'Idris Elba', 'Prend des notes en cours d’économie comme si sa vie en dépendait', '📊'),
  hboIcon('hbo_joel', 'Joel Miller', 'Pedro Pascal', 'Traverse tout le pays sac au dos, guitare prête et regard vigilant', '🎸'),
  hboIcon('hbo_logan', 'Logan Roy', 'Brian Cox', 'Un seul regard en salle de réunion et tout le monde perd ses moyens', '💼'),
  hboIcon('hbo_kendall', 'Kendall Roy', 'Jeremy Strong', 'Casque sur les oreilles, rap à fond et discours très préparé', '🎧'),
  hboIcon('hbo_carrie', 'Carrie Bradshaw', 'Sarah Jessica Parker', 'Chroniqueuse new-yorkaise qui ne sort jamais sans ses talons', '👠'),
  hboIcon('hbo_rust', 'Rust Cohle', 'Matthew McConaughey', 'Philosophe nocturne persuadé que le temps est un cercle plat', '☕'),
  hboIcon('hbo_tanya', 'Tanya McQuoid', 'Jennifer Coolidge', 'En vacances au soleil, toujours un verre à la main et un drame en cours', '🛥️'),
  hboIcon('hbo_ford', 'Dr Robert Ford', 'Anthony Hopkins', 'Architecte mystérieux qui connaît chaque rouage de son parc', '🎩'),
  hboIcon('hbo_legasov', 'Valery Legasov', 'Jared Harris', 'Scientifique méthodique qui ne lâche jamais la vérité, même sous pression', '🔬'),
  hboIcon('hbo_selina', 'Selina Meyer', 'Julia Louis-Dreyfus', 'En campagne permanente, avec une équipe qui accumule les gaffes', '🏛️'),
]

export const DEFAULT_AVATAR_THEME = 'love_actually'

export const AVATAR_THEMES: Record<
  string,
  { id: string; label: string; avatars: AvatarCharacter[] }
> = {
  love_actually: {
    id: 'love_actually',
    label: '❤️ Love Actually (15 personnages)',
    avatars: LOVE_ACTUALLY_AVATARS,
  },
  harry_potter: {
    id: 'harry_potter',
    label: '⚡ Harry Potter (15 sorciers)',
    avatars: HARRY_POTTER_AVATARS,
  },
  retro_2026: {
    id: 'retro_2026',
    label: '🗓️ Rétro 2026 (15 personnalités)',
    avatars: RETRO_2026_AVATARS,
  },
  lives: {
    id: 'lives',
    label: '🎤 Lives (15 bêtes de scène)',
    avatars: LIVES_AVATARS,
  },
  scenes_films: {
    id: 'scenes_films',
    label: '🎬 Scènes musicales de films (15 acteurs)',
    avatars: SCENES_FILMS_AVATARS,
  },
  culture_mix: { id: 'culture_mix', label: 'Culture générale', avatars: SCENES_FILMS_AVATARS },
  logic_mix: { id: 'logic_mix', label: 'Défi logique', avatars: SCENES_FILMS_AVATARS },
  observe_mix: { id: 'observe_mix', label: 'Œil de lynx', avatars: SCENES_FILMS_AVATARS },
  blind_mix: {
    id: 'blind_mix',
    label: '🎧 Blind test à la carte',
    avatars: SCENES_FILMS_AVATARS,
  },
  la_noelle: {
    id: 'la_noelle',
    label: '🎄 La Noëlle (15 figures des films de Noël)',
    avatars: LA_NOELLE_AVATARS,
  },
  pop_culture: {
    id: 'pop_culture',
    label: '🎮 Pop Culture Intemporelle (15 icônes)',
    avatars: POP_CULTURE_AVATARS,
  },
  annees_90: {
    id: 'annees_90',
    label: '📼 Années 90 — Made in France (15 icônes)',
    avatars: ANNEES_90_AVATARS,
  },
  annees_2000: {
    id: 'annees_2000',
    label: '💿 Années 2000 — Made in France (15 icônes)',
    avatars: ANNEES_2000_AVATARS,
  },
  marques: {
    id: 'marques',
    label: '📺 Marques & Culture Pub (15 icônes)',
    avatars: MARQUES_AVATARS,
  },
  disney: {
    id: 'disney',
    label: '🏰 Disney (15 stars & créateurs)',
    avatars: DISNEY_AVATARS,
  },
  jeux_video: {
    id: 'jeux_video',
    label: '🕹️ Jeux vidéo (15 héros)',
    avatars: JEUX_VIDEO_AVATARS,
  },
  spurs: {
    id: 'spurs',
    label: '🏀 San Antonio Spurs (15 légendes)',
    avatars: SPURS_AVATARS,
  },
  bretagne: {
    id: 'bretagne',
    label: '⚓ Bretagne (15 figures bretonnes)',
    avatars: BRETAGNE_AVATARS,
  },
  hbo: {
    id: 'hbo',
    label: '📺 HBO (15 légendes des séries)',
    avatars: HBO_AVATARS,
  },
}

/**
 * Thème d'un pack : colonne `quiz_sets.avatar_theme` si la migration D21 est jouée,
 * sinon déduit du nom du pack (même logique de repli que le préfixe `[#avatarId]`).
 */
export function resolveAvatarTheme(
  set?: { avatar_theme?: string | null; name?: string | null } | null
): string {
  if (set?.avatar_theme && AVATAR_THEMES[set.avatar_theme]) return set.avatar_theme
  if (/harry\s*potter|poudlard|hogwarts/i.test(set?.name ?? '')) return 'harry_potter'
  if (/r[ée]tro\s*2026/i.test(set?.name ?? '')) return 'retro_2026'
  if (/sc[eè]nes\s+musicales/i.test(set?.name ?? '')) return 'scenes_films'
  if (/^lives\b/i.test(set?.name ?? '')) return 'lives'
  if (/la\s+no[eë]lle/i.test(set?.name ?? '')) return 'la_noelle'
  if (/pop\s+culture/i.test(set?.name ?? '')) return 'pop_culture'
  if (/ann[eé]es?\s*90/i.test(set?.name ?? '')) return 'annees_90'
  if (/ann[eé]es?\s*2000/i.test(set?.name ?? '')) return 'annees_2000'
  if (/marques|culture\s*pub/i.test(set?.name ?? '')) return 'marques'
  if (/disney/i.test(set?.name ?? '')) return 'disney'
  if (/jeux?\s+vid[eé]o/i.test(set?.name ?? '')) return 'jeux_video'
  if (/san\s+antonio|spurs|wemby/i.test(set?.name ?? '')) return 'spurs'
  if (/bretagne|breizh/i.test(set?.name ?? '')) return 'bretagne'
  if (/\bhbo\b/i.test(set?.name ?? '')) return 'hbo'
  return DEFAULT_AVATAR_THEME
}

export function getThemeAvatars(themeId?: string | null): AvatarCharacter[] {
  return (AVATAR_THEMES[themeId ?? ''] ?? AVATAR_THEMES[DEFAULT_AVATAR_THEME]).avatars
}

const AVATAR_BY_ID = new Map<string, AvatarCharacter>(
  Object.values(AVATAR_THEMES).flatMap((t) => t.avatars.map((a) => [a.id, a] as const))
)

export function getAvatarById(avatarId?: string | null): AvatarCharacter | null {
  if (!avatarId) return null
  if (isSelfieAvatarId(avatarId)) {
    const normalized = avatarId.toLowerCase()
    return {
      id: normalized,
      name: 'Selfie',
      actor: '',
      tagline: 'Star en direct du canapé',
      emoji: '📸',
      accent: 'from-fuchsia-500 to-amber-500 border-fuchsia-300',
      imageUrl: `${SELFIE_STORAGE_BASE}/${normalized}.jpg`,
    }
  }
  return AVATAR_BY_ID.get(avatarId) ?? null
}

const PREFIX_REGEX = /^\[#([a-z0-9_]+)\]\s*(.*)$/i

/**
 * Encode l'avatar dans le pseudo sous la forme `[#avatarId]Prénom`
 * afin que l'avatar fonctionne immédiatement même si la migration SQL
 * (`quiz_participants.avatar_id` / `quiz_game_results.avatar_id`) n'a pas encore été jouée.
 */
export function encodeNicknameWithAvatar(
  customNickname: string,
  avatarId?: string | null
): string {
  const cleanInput = customNickname.replace(PREFIX_REGEX, '$2').trim()
  const avatar = getAvatarById(avatarId)
  const finalName = cleanInput || avatar?.name || 'Joueur'
  if (!avatar) return finalName
  return `[#${avatar.id}]${finalName}`
}

export interface ParticipantIdentity {
  displayName: string
  characterName: string | null
  hasCustomName: boolean
  avatarId: string | null
  avatar: AvatarCharacter | null
}

/**
 * Extrait l'identité propre d'un participant ou d'une ligne de `quiz_game_results`,
 * que l'avatar provienne de la colonne SQL `avatar_id` ou du préfixe `[#avatarId]` dans `nickname`.
 */
export function getParticipantIdentity(
  row?: { nickname?: string | null; avatar_id?: string | null } | null
): ParticipantIdentity {
  if (!row) {
    return {
      displayName: 'Joueur',
      characterName: null,
      hasCustomName: false,
      avatarId: null,
      avatar: null,
    }
  }

  const rawNickname = row.nickname ?? ''
  const match = rawNickname.match(PREFIX_REGEX)
  const parsedAvatarId = row.avatar_id || (match ? match[1].toLowerCase() : null)
  const cleanName = (match ? match[2] : rawNickname).trim()
  const avatar = getAvatarById(parsedAvatarId)

  const isSelfie = isSelfieAvatarId(avatar?.id)
  const displayName = cleanName || avatar?.name || 'Joueur'
  const characterName = isSelfie ? null : (avatar?.name ?? null)
  const hasCustomName = isSelfie
    ? Boolean(cleanName)
    : Boolean(
        characterName && displayName.toLowerCase() !== characterName.toLowerCase()
      )

  return {
    displayName,
    characterName,
    hasCustomName,
    avatarId: avatar?.id ?? null,
    avatar,
  }
}

export function preloadAvatarImages(themeId?: string | null): void {
  if (typeof window === 'undefined') return
  for (const avatar of getThemeAvatars(themeId)) {
    const img = new window.Image()
    img.src = avatar.imageUrl
  }
}
