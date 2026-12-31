import { generators, type Generator } from './quizMix/settings'
import { DEFAULT_AVATAR_THEME, getThemeAvatars } from '@/avatars'
import type { AvatarCharacter } from '@/avatars'

export interface ThemeTrack {
  title: string
  url: string
}

export interface PodiumPalette {
  glow: string
  mid: string
  deep: string
  beam: string
  accent: string
}

/**
 * Habillage d'un univers (D29) : textes, musiques du Salon / Podium et fond d'écran,
 * sélectionnés à partir de `quiz_sets.avatar_theme`.
 */
export interface UniverseTheme {
  id: string
  universe: string
  avatars: AvatarCharacter[]
  pageBg: string
  hostLobbyBadge: string
  hostLobbyIntro: string
  hostLobbyEmpty: string
  hostLobbyQuote: string
  playerRegisterBadge: string
  playerRegisterMissing: string
  playerLobbyBadge: string
  lobbyPlaylist: ThemeTrack[]
  podiumTrack: ThemeTrack | null
  quizModeLabel: string
  debriefBadge: string
  deterministicChronicleLabel: string
}

const LOVE_ACTUALLY_THEME: UniverseTheme = {
  id: 'love_actually',
  universe: 'Love Actually',
  avatars: getThemeAvatars('love_actually'),
  pageBg: 'from-rose-950 via-slate-900 to-indigo-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • CASTING LOVE ACTUALLY',
  hostLobbyIntro: 'choisissez votre personnage de Love Actually',
  hostLobbyEmpty:
    '🎄 En attente des premiers acteurs... Scannez le QR code avec votre téléphone pour choisir votre avatar Love Actually !',
  hostLobbyQuote:
    '« Let’s go get the shit kicked out of us by love. » — Daniel ❤️',
  playerRegisterBadge: '❤️ Thème Love Actually',
  playerRegisterMissing: 'Choisis ton personnage de Love Actually !',
  playerLobbyBadge: '🎄 En scène pour Love Actually',
  lobbyPlaylist: [
    {
      title: 'Glasgow Love Theme — Craig Armstrong',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/4a/47/ca/4a47ca71-5932-8a7e-fe49-b22ee9b973cd/mzaf_15384950070654149640.plus.aac.p.m4a',
    },
    {
      title: 'Here With Me — Dido',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ff/ba/9e/ffba9e3f-266a-4360-3f6c-54992863d4c1/mzaf_16126666409101033333.plus.aac.p.m4a',
    },
    {
      title: 'Wherever You Will Go — The Calling',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/54/a8/ba/54a8bae5-9413-ea4a-563b-2cd122d53601/mzaf_2561284396060967938.plus.aac.p.m4a',
    },
    {
      title: 'White Christmas — Otis Redding',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/4a/67/15/4a671528-6b4d-4932-f7ab-7212db98f0a4/mzaf_10429321169689904795.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'God Only Knows',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/3b/17/e6/3b17e6c0-5a2a-2226-7c3f-6d0f57be6de9/mzaf_2188717033219073832.plus.aac.p.m4a',
  },
  quizModeLabel: '🎬 Mode Quiz Love Actually',
  debriefBadge: '🎬 Le Débrief du Réalisateur & Trophées',
  deterministicChronicleLabel: '🎄 Chronique Studio Love Actually',
}

const HARRY_POTTER_THEME: UniverseTheme = {
  id: 'harry_potter',
  universe: 'Harry Potter',
  avatars: getThemeAvatars('harry_potter'),
  pageBg: 'from-red-950 via-slate-950 to-emerald-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • LE TRUC AVEC LE CHAPEAU',
  hostLobbyIntro: 'choisissez un sorcier, on verra bien lequel c’est',
  hostLobbyEmpty:
    '🦉 Les pigeons, ou les chouettes, sont partis... Scannez le QR code pour choisir un sorcier. Si vous ne les connaissez pas, c’est pareil pour tout le monde !',
  hostLobbyQuote:
    '« Le courage, c’est bien, mais les amis aussi, enfin quelque chose comme ça. » — Albus Dumbledore, de mémoire ⚡',
  playerRegisterBadge: '⚡ Thème Harry Potter',
  playerRegisterMissing: 'Choisis quelqu’un, ils se ressemblent tous de toute façon !',
  playerLobbyBadge: '🎩 Tu es à l’école, là, je crois',
  lobbyPlaylist: [
    {
      title: 'Hedwig’s Theme — John Williams',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/81/ee/ae/81eeae0a-da63-1fc7-42c1-21b498b85de8/mzaf_13621452881875123588.plus.aac.p.m4a',
    },
    {
      title: 'A Window to the Past — John Williams',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/79/79/a4/7979a47f-7ddb-9a70-14cc-f2f84631bed8/mzaf_16625283996673746061.plus.aac.p.m4a',
    },
    {
      title: 'Fawkes the Phoenix — John Williams',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/96/77/eb/9677eb3c-b39d-098f-3684-f2d4fe996525/mzaf_5436813068284889731.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Harry’s Wondrous World',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/d8/73/68/d87368ab-4655-f990-58a8-f9b08c2d8e55/mzaf_10937637444601262414.plus.aac.p.m4a',
  },
  quizModeLabel: '⚡ Mode Quiz Harry Potter (à peu près)',
  debriefBadge: '🏰 Le repas de la fin & la Coupe des Maisons, là',
  deterministicChronicleLabel: '🦉 Discours de Dumbledore, de mémoire',
}

const RETRO_2026_THEME: UniverseTheme = {
  id: 'retro_2026',
  universe: 'Rétro 2026',
  avatars: getThemeAvatars('retro_2026'),
  pageBg: 'from-indigo-950 via-slate-900 to-amber-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • RÉTRO 2026',
  hostLobbyIntro: 'choisissez qui vous incarnez pour la soirée',
  hostLobbyEmpty:
    '🗓️ L’année attend ses invités... Scannez le QR code avec votre téléphone pour choisir votre personnalité de 2026 !',
  hostLobbyQuote: '« Une année, ça passe vite. Surtout quand on la refait en quiz. » 🗓️',
  playerRegisterBadge: '🗓️ Thème Rétro 2026',
  playerRegisterMissing: 'Choisis ta personnalité de l’année !',
  playerLobbyBadge: '🗓️ En scène pour 2026',
  lobbyPlaylist: [
    {
      title: 'Golden — HUNTR/X',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/4a/9d/a1/4a9da1c4-096f-8f45-4a3b-c883c45ca451/mzaf_3059921854949935161.plus.aac.p.m4a',
    },
    {
      title: 'Man I Need — Olivia Dean',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/42/bb/5b/42bb5b21-2550-6205-bf3c-334b0e7d6199/mzaf_17462928687872215879.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Dai Dai',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/56/7a/bc/567abc01-853d-946a-a47d-e75cb69b5b13/mzaf_345300859410957179.plus.aac.p.m4a',
  },
  quizModeLabel: '🗓️ Mode Quiz Rétro 2026',
  debriefBadge: '🗓️ Le Bêtisier de l’année & Trophées',
  deterministicChronicleLabel: '🗓️ Revue de presse de la soirée',
}

// Univers Lives (D88) : la musique du Salon et du podium ne reprend aucune réponse du quiz
const LIVES_THEME: UniverseTheme = {
  id: 'lives',
  universe: 'Lives',
  avatars: getThemeAvatars('lives'),
  pageBg: 'from-fuchsia-950 via-slate-900 to-violet-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • LIVES',
  hostLobbyIntro: 'choisissez la bête de scène que vous incarnez',
  hostLobbyEmpty:
    '🎤 La scène attend ses artistes... Scannez le QR code avec votre téléphone pour choisir votre légende du live !',
  hostLobbyQuote: '« Un concert, ça ne se raconte pas : ça s’écoute jusqu’au bout. » 🎤',
  playerRegisterBadge: '🎤 Thème Lives',
  playerRegisterMissing: 'Choisis ta bête de scène !',
  playerLobbyBadge: '🎤 Dans les coulisses',
  lobbyPlaylist: [
    {
      title: 'Don’t Stop Me Now — Queen',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b7/17/ca/b717ca12-1d3e-888f-b284-815fd155218a/mzaf_14801893366171839988.plus.aac.p.m4a',
    },
    {
      title: 'Dancing in the Dark — Bruce Springsteen',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/cf/97/6e/cf976e1c-1769-1747-5b30-13b2bf122f4d/mzaf_2930450612609077309.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'We Are the Champions',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/36/e3/40/36e34046-d8f1-23ea-44b7-74201aa0529d/mzaf_15446485632619619672.plus.aac.p.m4a',
  },
  quizModeLabel: '🎤 Mode Quiz Lives',
  debriefBadge: '🎤 Le compte rendu du concert & Trophées',
  deterministicChronicleLabel: '🎤 La critique du lendemain',
}

// Univers Scènes musicales de films (D88) : aucune chanson du quiz dans le Salon ni au podium
const SCENES_FILMS_THEME: UniverseTheme = {
  id: 'scenes_films',
  universe: 'Scènes musicales de films',
  avatars: getThemeAvatars('scenes_films'),
  pageBg: 'from-amber-950 via-slate-900 to-red-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • SCÈNES MUSICALES DE FILMS',
  hostLobbyIntro: 'choisissez l’acteur qui va danser pour vous',
  hostLobbyEmpty:
    '🎬 Le plateau attend ses acteurs... Scannez le QR code avec votre téléphone pour choisir votre star du grand écran !',
  hostLobbyQuote: '« Moteur… musique… action ! » 🎬',
  playerRegisterBadge: '🎬 Thème Scènes musicales de films',
  playerRegisterMissing: 'Choisis ton acteur !',
  playerLobbyBadge: '🎬 En loge, avant la prise',
  lobbyPlaylist: [
    {
      title: 'Stayin’ Alive — Bee Gees',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/36/ed/d6/36edd6a5-2093-3aea-43f3-318f2b75373b/mzaf_14646237435212422067.plus.aac.p.m4a',
    },
    {
      title: '(I’ve Had) The Time of My Life — Bill Medley & Jennifer Warnes',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/41/f3/49/41f34968-bfb6-7253-58f6-e2d56b0e0979/mzaf_6987448208011331365.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Footloose',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/22/18/68/2218688a-ff36-7277-56de-c6b221d691c8/mzaf_12250270063124855744.plus.aac.p.m4a',
  },
  quizModeLabel: '🎬 Mode Quiz Scènes musicales de films',
  debriefBadge: '🎬 Le bêtisier du tournage & Trophées',
  deterministicChronicleLabel: '🎬 La critique cinéma de la soirée',
}

// Univers La Noëlle (D105) : films de Noël hors Love Actually, ton suranné & crooners des fêtes (zéro spoil)
const LA_NOELLE_THEME: UniverseTheme = {
  id: 'la_noelle',
  universe: 'La Noëlle',
  avatars: getThemeAvatars('la_noelle'),
  pageBg: 'from-emerald-950 via-slate-950 to-amber-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • VEILLÉE DE LA NOËLLE',
  hostLobbyIntro: 'choisissez votre figure culte de la Noëlle',
  hostLobbyEmpty:
    '🎄 Les bûches crépitent dans l’âtre... Scannez le QR code avec votre téléphone pour choisir votre héros de la Noëlle !',
  hostLobbyQuote:
    '« Joyeuse Noëlle, chers convives ! Installez-vous près du sapin, la séance va commencer. » 🎄',
  playerRegisterBadge: '🎄 Thème La Noëlle',
  playerRegisterMissing: 'Choisis ta figure culte de la Noëlle !',
  playerLobbyBadge: '🎄 En place pour la Veillée de la Noëlle',
  lobbyPlaylist: [
    {
      title: 'Have Yourself a Merry Little Christmas — Frank Sinatra',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ac/25/00/ac250086-6198-299c-fb70-7a66cc460c78/mzaf_11258490610404903809.plus.aac.p.m4a',
    },
    {
      title: 'The Christmas Song — Nat "King" Cole',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/45/55/82/455582c5-fc67-5823-6312-d9580c476fb6/mzaf_17298526205809974632.plus.aac.p.m4a',
    },
    {
      title: 'Rockin’ Around the Christmas Tree — Brenda Lee',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/d2/54/09/d25409a9-2b52-62a7-9da9-e90ab623d17a/mzaf_12765133818183397328.plus.aac.p.m4a',
    },
    {
      title: 'It’s the Most Wonderful Time of the Year — Andy Williams',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/5e/7d/09/5e7d0912-1ce7-02bf-693b-c8e245d7b2f2/mzaf_14687228899021299883.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Jingle Bell Rock — Bobby Helms',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/02/9c/34/029c34a9-7dd3-497d-2069-7d08c21c3641/mzaf_11113220787373983410.plus.aac.p.m4a',
  },
  quizModeLabel: '🎄 Mode Quiz de la Noëlle',
  debriefBadge: '🎄 La Gazette de la Noëlle & Trophées',
  deterministicChronicleLabel: '🎄 Chronique de la Veillée de la Noëlle',
}

// Univers Pop Culture Intemporelle (D109) : pop, cinéma culte, séries et jeu vidéo (zéro spoil)
const POP_CULTURE_THEME: UniverseTheme = {
  id: 'pop_culture',
  universe: 'Pop Culture',
  avatars: getThemeAvatars('pop_culture'),
  pageBg: 'from-violet-950 via-slate-950 to-cyan-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • POP CULTURE INTEMPORELLE',
  hostLobbyIntro: 'choisissez votre icône pop culture pour la partie',
  hostLobbyEmpty:
    '🕹️ Le salon est ouvert... Scannez le QR code avec votre téléphone pour choisir votre icône de la pop culture !',
  hostLobbyQuote:
    '« Ciné, séries, tubes et manettes : tous les classiques au même endroit. » ✨',
  playerRegisterBadge: '🎮 Thème Pop Culture',
  playerRegisterMissing: 'Choisis ton icône pop culture !',
  playerLobbyBadge: '✨ Prêt pour le quiz Pop Culture',
  lobbyPlaylist: [
    {
      title: 'Take On Me — a-ha',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/f2/03/4f/f2034f41-707f-7111-bc63-e5d3cf7f2240/mzaf_17215043934336702540.plus.aac.p.m4a',
    },
    {
      title: 'I Wanna Dance with Somebody — Whitney Houston',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/7b/67/fd/7b67fd07-6a7a-0362-135c-878ac5799f2c/mzaf_11309521725869189721.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Don’t Stop Believin’ — Journey',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/0f/e9/54/0fe95410-dc38-8696-0259-f61d869e9fca/mzaf_13616088119456591905.plus.aac.p.m4a',
  },
  quizModeLabel: '🎮 Mode Pop Culture Intemporelle',
  debriefBadge: '✨ Le Débrief Pop Culture & Trophées',
  deterministicChronicleLabel: '🕹️ Chronique de la soirée Pop Culture',
}

// Univers Années 90 — Made in France (D110) : tubes, télé et nostalgie 90s (zéro spoil)
const ANNEES_90_THEME: UniverseTheme = {
  id: 'annees_90',
  universe: 'Années 90',
  avatars: getThemeAvatars('annees_90'),
  pageBg: 'from-fuchsia-950 via-indigo-950 to-cyan-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • ANNÉES 90 — MADE IN FRANCE',
  hostLobbyIntro: 'rembobinez la cassette et choisissez votre icône 90s',
  hostLobbyEmpty:
    '📼 Branchez la VHS... Scannez le QR code avec votre téléphone pour choisir votre star des années 90 !',
  hostLobbyQuote:
    '« C’était l’été, la télé cathodique, et le CD 2 titres dans le Walkman. » 💿',
  playerRegisterBadge: '📼 Thème Années 90',
  playerRegisterMissing: 'Choisis ton icône des années 90 !',
  playerLobbyBadge: '💿 Prêt pour la soirée 90s',
  lobbyPlaylist: [
    {
      title: 'Respect — Alliance Ethnik',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/27/19/63/27196375-6ee6-5454-964a-904fbd37ec76/mzaf_16317688024127530273.plus.aac.p.m4a',
    },
    {
      title: 'What Is Love — Haddaway',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/89/ea/52/89ea5203-802f-2158-614c-8c7d5cedd3df/mzaf_13828661315018209252.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'The Rhythm of the Night — Corona',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/5f/9e/0f/5f9e0f8f-f1fe-7ebd-ccfe-cab48ba7dbb4/mzaf_7541665307700108080.plus.aac.p.m4a',
  },
  quizModeLabel: '📼 Mode Années 90 — Made in France',
  debriefBadge: '💿 Le Débrief du Club 90s & Trophées',
  deterministicChronicleLabel: '📼 Chronique de la soirée Années 90',
}

// Univers Années 2000 — Made in France (D112) : Skyblog, CD gravés et nostalgie 2000s (zéro spoil)
const ANNEES_2000_THEME: UniverseTheme = {
  id: 'annees_2000',
  universe: 'Années 2000',
  avatars: getThemeAvatars('annees_2000'),
  pageBg: 'from-cyan-950 via-slate-950 to-pink-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • ANNÉES 2000 — MADE IN FRANCE',
  hostLobbyIntro: 'choisissez votre icône des années 2000',
  hostLobbyEmpty:
    '💿 Statut : en ligne... Scannez le QR code avec votre téléphone pour choisir votre star des années 2000 !',
  hostLobbyQuote:
    '« Un CD gravé, un Skyblog, un wizz et c’était parti pour la soirée. » ✨',
  playerRegisterBadge: '💿 Thème Années 2000',
  playerRegisterMissing: 'Choisis ton icône des années 2000 !',
  playerLobbyBadge: '📱 Connecté en 2000',
  lobbyPlaylist: [
    {
      title: 'Can’t Get You Out of My Head — Kylie Minogue',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/61/4d/37/614d37a5-4ee8-48aa-c302-3550a2abf0e0/mzaf_2068714512784676202.plus.aac.p.m4a',
    },
    {
      title: 'Lady (Hear Me Tonight) — Modjo',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/39/a0/2a/39a02a04-7e77-c309-9128-02e61098a7b7/mzaf_7220909039799435982.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Love Generation — Bob Sinclar',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/7b/4e/68/7b4e6897-096f-3e8d-da1d-caddb50d16a8/mzaf_16400465586474728413.plus.aac.p.m4a',
  },
  quizModeLabel: '💿 Mode Années 2000 — Made in France',
  debriefBadge: '✨ Le Débrief des Années 2000 & Trophées',
  deterministicChronicleLabel: '💿 Chronique de la soirée Années 2000',
}

// Univers Marques & Culture Pub (D113) : logos sans texte, pubs cultes & jingles (zéro spoil)
const MARQUES_THEME: UniverseTheme = {
  id: 'marques',
  universe: 'Marques & Culture Pub',
  avatars: getThemeAvatars('marques'),
  pageBg: 'from-amber-950 via-slate-950 to-rose-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • MARQUES & CULTURE PUB',
  hostLobbyIntro: 'choisissez votre icône avant la coupure pub',
  hostLobbyEmpty:
    '📺 Quelques pages de pub avant le jeu... Scannez le QR code avec votre téléphone pour choisir votre avatar !',
  hostLobbyQuote:
    '« À tout de suite après la réclame ! » 📺',
  playerRegisterBadge: '📺 Thème Marques & Culture Pub',
  playerRegisterMissing: 'Choisis ton icône de la soirée !',
  playerLobbyBadge: '📺 Prêt pour la coupure pub',
  lobbyPlaylist: [
    {
      title: 'Take Five — Dave Brubeck',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/43/e2/d0/43e2d097-a10a-38ab-dc82-707b73933129/mzaf_5605187510035871057.plus.aac.p.m4a',
    },
    {
      title: 'Feeling Good — Nina Simone',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/37/1e/4a/371e4a5b-e1ad-2538-b3ad-51ba97ba1927/mzaf_408951216543324718.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Happy — Pharrell Williams',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ed/a0/19/eda019cf-2794-66d1-208d-2e2e74c26c3d/mzaf_16469762943852039623.plus.aac.p.m4a',
  },
  quizModeLabel: '📺 Mode Marques & Culture Pub',
  debriefBadge: '✨ Le Débrief de la Réclame & Trophées',
  deterministicChronicleLabel: '📺 Chronique de la soirée Marques & Pubs',
}

// Univers Disney (D113) : quiz pensé pour les enfants qui connaissent les dessins animés par cœur (zéro spoil)
const DISNEY_THEME: UniverseTheme = {
  id: 'disney',
  universe: 'Disney',
  avatars: getThemeAvatars('disney'),
  pageBg: 'from-sky-950 via-indigo-950 to-purple-950',
  hostLobbyBadge: '🏰 ÉCRAN HÔTE (TV) • LE GRAND QUIZ DISNEY',
  hostLobbyIntro: 'choisissez votre star magique avant le lever de rideau',
  hostLobbyEmpty:
    '✨ La poussière d’étoiles arrive... Scannez le QR code avec votre téléphone pour choisir votre avatar Disney !',
  hostLobbyQuote:
    '« Attention les adultes : les enfants connaissent tout par cœur ! » 🏰',
  playerRegisterBadge: '🏰 Thème Disney',
  playerRegisterMissing: 'Choisis ton personnage pour la partie !',
  playerLobbyBadge: '✨ En route vers le château',
  lobbyPlaylist: [
    {
      title: 'You’ve Got a Friend in Me — Randy Newman',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/74/33/7d/74337de2-3b51-db2e-3f46-2b4159212c89/mzaf_1795543695107107317.plus.aac.p.m4a',
    },
    {
      title: 'L’histoire de la vie — Debbie Davis',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/d9/20/71/d92071b0-ecac-87f3-9eba-45a5cf2d7c81/mzaf_15110560379875420564.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Dans un autre monde — La Reine des Neiges 2',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/3b/7a/06/3b7a06ff-993f-0101-5a8f-e2e31abf7e86/mzaf_9491726799659857905.plus.aac.p.m4a',
  },
  quizModeLabel: '🏰 Mode Quiz Disney',
  debriefBadge: '✨ La Gazette du Château & Trophées',
  deterministicChronicleLabel: '🏰 Chronique de la soirée Disney',
}

// Univers Jeux vidéo (D147) : ambiance salle d'arcade, zéro spoil
const JEUX_VIDEO_THEME: UniverseTheme = {
  id: 'jeux_video',
  universe: 'Jeux vidéo',
  avatars: getThemeAvatars('jeux_video'),
  pageBg: 'from-indigo-950 via-slate-950 to-emerald-950',
  hostLobbyBadge: '🕹️ ÉCRAN HÔTE (TV) • LE GRAND QUIZ JEUX VIDÉO',
  hostLobbyIntro: 'choisissez votre héros avant d’appuyer sur Start',
  hostLobbyEmpty:
    '🕹️ Insérez une pièce... Scannez le QR code avec votre téléphone pour choisir votre personnage !',
  hostLobbyQuote: '« Encore une partie et j’arrête. » 🎮',
  playerRegisterBadge: '🕹️ Thème Jeux vidéo',
  playerRegisterMissing: 'Choisis ton héros pour la partie !',
  playerLobbyBadge: '🕹️ Joueur prêt',
  lobbyPlaylist: [
    {
      title: 'Super Mario Bros. Theme — 8 Bit Era',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview125/v4/0a/b8/36/0ab836d5-99d5-069c-77ce-1df9604d3582/mzaf_219334530259308148.plus.aac.p.m4a',
    },
    {
      title: 'Halo — Martin O’Donnell & Michael Salvatori',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/91/be/ce/91bece60-0ac9-0cf0-7bd4-17a7392f641b/mzaf_2204161395312214910.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'We Are the Champions — Queen',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ec/8a/77/ec8a776c-64ad-5ce7-4cf4-06d0786bdc24/mzaf_1824142134525694755.plus.aac.p.m4a',
  },
  quizModeLabel: '🕹️ Mode Jeux vidéo',
  debriefBadge: '✨ Le Débrief de la Borne & Trophées',
  deterministicChronicleLabel: '🕹️ Chronique de la soirée Jeux vidéo',
}

// Univers San Antonio Spurs : Silver & Black, ambiance parquet NBA, zéro spoil
const SPURS_THEME: UniverseTheme = {
  id: 'spurs',
  universe: 'San Antonio Spurs',
  avatars: getThemeAvatars('spurs'),
  pageBg: 'from-zinc-900 via-slate-950 to-zinc-800',
  hostLobbyBadge: '🏀 ÉCRAN HÔTE (TV) • GO SPURS GO',
  hostLobbyIntro: 'choisissez votre légende Silver & Black avant le coup d’envoi',
  hostLobbyEmpty:
    '🏀 L’arène se remplit... Scannez le QR code avec votre téléphone pour choisir votre avatar des Spurs !',
  hostLobbyQuote: '« Pounding the rock. » — L’esprit de San Antonio 🖤🤍',
  playerRegisterBadge: '🏀 Thème San Antonio Spurs',
  playerRegisterMissing: 'Choisis ta légende des Spurs !',
  playerLobbyBadge: '🏀 Sur le parquet de San Antonio',
  lobbyPlaylist: [
    {
      title: 'Sirius — The Alan Parsons Project',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/00/b0/6e/00b06e73-eb20-cf42-9b67-3fc681ef2d6c/mzaf_7342564557588261005.plus.aac.p.m4a',
    },
    {
      title: 'Kernkraft 400 (Sport Chant) — Zombie Nation',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/12/12/7c/12127c18-6b16-6555-607e-69c9a33fad40/mzaf_10401263264030485924.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'We Are the Champions — Queen',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ec/8a/77/ec8a776c-64ad-5ce7-4cf4-06d0786bdc24/mzaf_1824142134525694755.plus.aac.p.m4a',
  },
  quizModeLabel: '🏀 Mode San Antonio Spurs',
  debriefBadge: '🏀 Le Débrief du Vestiaire & Trophées',
  deterministicChronicleLabel: '🏀 Chronique Silver & Black',
}

// Univers Bretagne : Armor & Argoat, Gwenn ha Du, zéro spoil
const BRETAGNE_THEME: UniverseTheme = {
  id: 'bretagne',
  universe: 'Bretagne',
  avatars: getThemeAvatars('bretagne'),
  pageBg: 'from-slate-950 via-zinc-900 to-sky-950',
  hostLobbyBadge: '⚓ ÉCRAN HÔTE (TV) • KENAVO L’ENNUI — QUIZ BRETAGNE',
  hostLobbyIntro: 'choisissez votre figure bretonne avant de larguer les amarres',
  hostLobbyEmpty:
    '⚓ La marée monte... Scannez le QR code avec votre téléphone pour choisir votre avatar breton !',
  hostLobbyQuote: '« En Bretagne, il ne pleut que sur les gens pressés. » ⚓',
  playerRegisterBadge: '⚓ Thème Bretagne',
  playerRegisterMissing: 'Choisis ta figure bretonne !',
  playerLobbyBadge: '⚓ En escale bretonne',
  lobbyPlaylist: [
    {
      title: 'Tri Martolod — Alan Stivell',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview115/v4/6e/36/1f/6e361f58-49bd-d2c7-1a22-1ff8a0c9aa7b/mzaf_7843756616775476836.plus.aac.p.m4a',
    },
    {
      title: 'La jument de Michao — Tri Yann',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/04/10/3d/04103df5-d891-f5fb-9806-617522ac9eae/mzaf_1878964943125873297.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Le bagad de Lann-Bihoué — Boulevard des Airs & Le Bagad de Lann-Bihoué',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview115/v4/15/14/64/151464f8-1316-a86a-db38-19ce4bb69eb0/mzaf_3727310161152584899.plus.aac.p.m4a',
  },
  quizModeLabel: '⚓ Mode Bretagne',
  debriefBadge: '⚓ Le Débrief du Phare & Trophées',
  deterministicChronicleLabel: '⚓ Chronique d’Armor & d’Argoat',
}

// Univers HBO (D160) : prestige TV du dimanche soir, pistes salon/podium hors réponses du quiz (zéro spoil)
const HBO_THEME: UniverseTheme = {
  id: 'hbo',
  universe: 'HBO',
  avatars: getThemeAvatars('hbo'),
  pageBg: 'from-zinc-950 via-slate-950 to-amber-950',
  hostLobbyBadge: '📺 ÉCRAN HÔTE (TV) • SPÉCIAL SÉRIES HBO',
  hostLobbyIntro: 'choisissez votre personnage culte avant le grésillement du logo',
  hostLobbyEmpty:
    '📺 Le générique va démarrer... Scannez le QR code avec votre téléphone pour choisir votre légende HBO !',
  hostLobbyQuote: '« It’s not TV. It’s HBO. » — Le rendez-vous du dimanche soir ✨',
  playerRegisterBadge: '📺 Thème HBO',
  playerRegisterMissing: 'Choisis ta légende HBO !',
  playerLobbyBadge: '📺 En coulisses du studio HBO',
  lobbyPlaylist: [
    {
      title: 'Main Title (Game of Thrones) — Ramin Djawadi',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/61/28/ad/6128ade4-d49a-3811-df92-b231bb3b3803/mzaf_1140403213038657471.plus.aac.p.m4a',
    },
    {
      title: 'The Last of Us — Gustavo Santaolalla',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/18/bb/7a/18bb7a0a-10bd-13d7-8d71-78a1c407a5f5/mzaf_7015665378801919271.plus.aac.p.m4a',
    },
    {
      title: 'Main Title Theme (Westworld) — Ramin Djawadi',
      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ce/de/8b/cede8b3f-4137-c6f1-e17a-3b0f619f7ed4/mzaf_9634988424484271208.plus.aac.p.m4a',
    },
  ],
  podiumTrack: {
    title: 'Main Titles (Band of Brothers) — Michael Kamen',
    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/2f/a3/3b/2fa33b05-6401-656d-bfb4-a02d42034504/mzaf_10942147428410508217.plus.aac.p.m4a',
  },
  quizModeLabel: '📺 Mode Grand Quiz HBO',
  debriefBadge: '🏆 La Cérémonie des Emmy & Trophées HBO',
  deterministicChronicleLabel: '📺 Critique du Dimanche Soir',
}

function generatedTheme(id: Generator): UniverseTheme {
  const { title } = generators[id]
  const logic = id === 'logic_mix'
  const observe = id === 'observe_mix'
  return {
    id, universe: title, avatars: getThemeAvatars(id),
    pageBg: observe ? 'from-teal-950 via-slate-950 to-rose-950' : logic ? 'from-violet-950 via-slate-950 to-indigo-950' : 'from-amber-950 via-slate-950 to-indigo-950',
    hostLobbyBadge: title + ' · Hors classement',
    hostLobbyIntro: 'choisissez votre avatar',
    hostLobbyEmpty: 'Scannez le QR code pour rejoindre la partie.',
    hostLobbyQuote: observe ? 'Regardez bien. Regardez mieux. Les enfants ont déjà une longueur d’avance.' : logic ? 'Tout est dans l’énoncé. Prenez le temps de le relire !' : 'Qui sera le plus à l’aise sur tous les terrains ?',
    playerRegisterBadge: title, playerRegisterMissing: 'Choisis ton avatar !',
    playerLobbyBadge: title + ' · En attendant le départ',
    lobbyPlaylist: [], podiumTrack: null,
    quizModeLabel: title, debriefBadge: 'Le débrief & Trophées',
    deterministicChronicleLabel: 'Chronique de la soirée',
  }
}

const THEMES: Record<string, UniverseTheme> = {
  culture_mix: generatedTheme('culture_mix'),
  logic_mix: generatedTheme('logic_mix'),
  observe_mix: generatedTheme('observe_mix'),
  blind_mix: {
    ...LIVES_THEME,
    id: 'blind_mix',
    universe: 'Blind test à la carte',
    avatars: getThemeAvatars('blind_mix'),
    hostLobbyBadge: '🎧 BLIND TEST À LA CARTE',
    hostLobbyIntro: 'choisissez votre star du grand écran',
    hostLobbyEmpty: 'Scannez le QR code pour rejoindre la piste !',
    hostLobbyQuote: '« C’est facile, je l’ai sur le bout de la langue… »',
    playerRegisterBadge: '🎧 Blind test à la carte',
    playerRegisterMissing: 'Choisis ta star !',
    playerLobbyBadge: '🎧 En attendant le premier extrait',
    lobbyPlaylist: MARQUES_THEME.lobbyPlaylist,
    podiumTrack: POP_CULTURE_THEME.podiumTrack,
    quizModeLabel: '🎧 Blind test',
    debriefBadge: '🎧 Le débrief du DJ & Trophées',
  },
  love_actually: LOVE_ACTUALLY_THEME,
  harry_potter: HARRY_POTTER_THEME,
  retro_2026: RETRO_2026_THEME,
  lives: LIVES_THEME,
  scenes_films: SCENES_FILMS_THEME,
  la_noelle: LA_NOELLE_THEME,
  pop_culture: POP_CULTURE_THEME,
  annees_90: ANNEES_90_THEME,
  annees_2000: ANNEES_2000_THEME,
  marques: MARQUES_THEME,
  disney: DISNEY_THEME,
  jeux_video: JEUX_VIDEO_THEME,
  spurs: SPURS_THEME,
  bretagne: BRETAGNE_THEME,
  hbo: HBO_THEME,
}

const DEFAULT_PODIUM_PALETTE: PodiumPalette = {
  glow: '#7137a2',
  mid: '#241745',
  deep: '#090f23',
  beam: '#ffffff14',
  accent: '#e879f9',
}

const PODIUM_PALETTES: Record<string, PodiumPalette> = {
  love_actually: { glow: '#9f1d45', mid: '#3a1126', deep: '#120816', beam: '#fde68a20', accent: '#fda4af' },
  harry_potter: { glow: '#991b1b', mid: '#162c25', deep: '#090d14', beam: '#fbbf2422', accent: '#f59e0b' },
  retro_2026: { glow: '#4f46e5', mid: '#231b4a', deep: '#0b0d1f', beam: '#fcd34d20', accent: '#fbbf24' },
  lives: { glow: '#b81d78', mid: '#34124a', deep: '#0c091d', beam: '#f0abfc24', accent: '#f472b6' },
  scenes_films: { glow: '#b45309', mid: '#3c1618', deep: '#12090d', beam: '#fde68a24', accent: '#fbbf24' },
  la_noelle: { glow: '#047857', mid: '#102e26', deep: '#071316', beam: '#fde68a22', accent: '#34d399' },
  pop_culture: { glow: '#6d28d9', mid: '#1b1f4a', deep: '#090f23', beam: '#67e8f922', accent: '#22d3ee' },
  annees_90: { glow: '#c026d3', mid: '#261855', deep: '#0b0f27', beam: '#22d3ee24', accent: '#e879f9' },
  annees_2000: { glow: '#0284c7', mid: '#2c1646', deep: '#090e20', beam: '#f472b624', accent: '#38bdf8' },
  marques: { glow: '#d97706', mid: '#3b1929', deep: '#120b15', beam: '#fde04722', accent: '#fb923c' },
  disney: { glow: '#1d4ed8', mid: '#1b1d54', deep: '#090c24', beam: '#93c5fd26', accent: '#60a5fa' },
  jeux_video: { glow: '#4338ca', mid: '#0f2d32', deep: '#080d1d', beam: '#34d39924', accent: '#4ade80' },
  spurs: { glow: '#52525b', mid: '#1c1c20', deep: '#09090b', beam: '#e4e4e722', accent: '#d4d4d8' },
  bretagne: { glow: '#0369a1', mid: '#162436', deep: '#090f18', beam: '#e0f2fe22', accent: '#38bdf8' },
  hbo: { glow: '#854d0e', mid: '#1c1917', deep: '#09090b', beam: '#fde68a20', accent: '#eab308' },
  blind_mix: { glow: '#9333ea', mid: '#2b1347', deep: '#0c081c', beam: '#f472b624', accent: '#e879f9' },
  culture_mix: { glow: '#b45309', mid: '#1e1b4b', deep: '#0b0d1f', beam: '#fde68a20', accent: '#fbbf24' },
  logic_mix: { glow: '#7c3aed', mid: '#221647', deep: '#0a0b1e', beam: '#c4b5fd24', accent: '#a78bfa' },
  observe_mix: { glow: '#0f766e', mid: '#1b2238', deep: '#0a0f1d', beam: '#5eead424', accent: '#2dd4bf' },
}

export function getPodiumPalette(themeId?: string | null): PodiumPalette {
  return PODIUM_PALETTES[themeId ?? ''] ?? DEFAULT_PODIUM_PALETTE
}

export function getUniverseTheme(themeId?: string | null): UniverseTheme {
  return THEMES[themeId ?? ''] ?? THEMES[DEFAULT_AVATAR_THEME]
}
