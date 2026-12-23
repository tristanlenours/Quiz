import { shuffleChoicesForGame } from '@/choiceOrder'
import type { QuizSet } from '@/types/types'
import type { Card, Program } from './game'

type Row = [string, string, string, string, string]
const questions = (rows: Row[]): Card[] => rows.map(([prompt, ...choices]) => ({ prompt, choices, correct: 0 }))

// Textes et références dans PLATEAU.md. Le trou porte sur un seul mot.
const lyrics = questions([
  ['Au clair de la lune, mon ami …', 'Pierrot', 'Margot', 'Jacquot', 'Léo'],
  ['Alouette, gentille alouette, alouette, je te …', 'plumerai', 'chanterai', 'libérerai', 'suivrai'],
  ['Frère Jacques, dormez-vous ? Sonnez les …', 'matines', 'cloches', 'mâtines', 'réveils'],
  ['Il pleut, il pleut, bergère, rentre tes blancs …', 'moutons', 'agneaux', 'chevaux', 'lapins'],
  ['Le bon roi Dagobert a mis sa … à l’envers', 'culotte', 'couronne', 'chemise', 'chaussette'],
  ['À la claire fontaine, m’en allant …', 'promener', 'baigner', 'marcher', 'chanter'],
  ['Sur le pont d’Avignon, tout le monde y …', 'danse', 'chante', 'passe', 'tourne'],
  ['On les plante avec la main, à la … de chez nous', 'mode', 'façon', 'place', 'ferme'],
  ['Une souris verte qui courait dans …', 'l’herbe', 'la cour', 'la rue', 'le pré'],
  ['Cadet Rousselle a trois … qui n’ont ni poutres ni chevrons', 'maisons', 'salons', 'granges', 'ponts'],
])

const cinema = questions([
  ['liner', 'Titanic', 'Les Dents de la mer', 'Le Grand Bleu', 'Waterworld'],
  ['cafe', 'Friends', 'Urgences', 'The Office', 'Lost'],
  ['park', 'Jurassic Park', 'King Kong', 'Jumanji', 'Godzilla'],
  ['lights', 'Stranger Things', 'Mercredi', 'The Last of Us', 'Sherlock'],
  ['clock', 'Retour vers le futur', 'Speed', 'Taxi', 'Fast & Furious'],
  ['island', 'Seul au monde', 'La Plage', 'Pirates des Caraïbes', 'Point Break'],
  ['shapes', 'Squid Game', 'Black Mirror', 'Breaking Bad', 'Prison Break'],
  ['shark', 'Les Dents de la mer', 'Le Monde de Nemo', 'Titanic', 'Aquaman'],
  ['ring', 'Le Seigneur des anneaux', 'Dune', 'Harry Potter', 'Gladiator'],
  ['dream', 'Inception', 'Interstellar', 'Matrix', 'Tenet'],
]).map(card => ({ ...card, scene: card.prompt,
  prompt: ['cafe','lights','shapes'].includes(card.prompt) ? 'Quelle série évoque cette image ?' : 'Quel film évoque cette image ?' }))

const space = questions([
  ['Quelle planète est la plus grande du Système solaire ?', 'Jupiter', 'Saturne', 'Mars', 'Neptune'],
  ['Combien de planètes compte le Système solaire ?', '8', '7', '9', '10'],
  ['Quelle planète est la plus proche du Soleil ?', 'Mercure', 'Vénus', 'Mars', 'La Terre'],
  ['Laquelle est classée parmi les planètes naines ?', 'Pluton', 'Uranus', 'Mars', 'Vénus'],
  ['Quelle planète est la plus éloignée du Soleil parmi les huit ?', 'Neptune', 'Saturne', 'Uranus', 'Jupiter'],
  ['Quelle planète se situe entre Mercure et la Terre ?', 'Vénus', 'Uranus', 'Mars', 'Saturne'],
  ['Deuxième par sa taille, je porte de spectaculaires anneaux de glace.', 'Saturne', 'Jupiter', 'Mercure', 'Mars'],
  ['Quelle planète vient juste après la Terre en partant du Soleil ?', 'Mars', 'Neptune', 'Mercure', 'Uranus'],
  ['Quelle est la septième planète en partant du Soleil ?', 'Uranus', 'Saturne', 'Neptune', 'Jupiter'],
  ['Lequel de ces noms désigne une planète naine ?', 'Cérès', 'Soleil', 'Neptune', 'Mercure'],
])

function memory(items: string[]): Card[] {
  return Array.from({ length: 10 }, (_, i) => {
    const grid = shuffleChoicesForGame(items.map((id, j) => ({ id, j })), String(Math.random()))
    const target = Math.floor(Math.random() * 9)
    const labels = ['en haut à gauche','en haut au centre','en haut à droite','au milieu à gauche','au centre','au milieu à droite','en bas à gauche','en bas au centre','en bas à droite']
    const index = i % 2 ? Math.floor(Math.random() * 3) : target
    const prompt = i % 2 ? 'Quel élément était absent de la grille ?' : 'Quel élément était ' + labels[index] + ' ?'
    const options = i % 2 ? [grid[9], grid[0],grid[4],grid[8]] :
      [grid[target], grid[(target+2)%9], grid[(target+5)%9], grid[(target+7)%9]]
    return { prompt, choices: options.map(o => o.id.split(' ')[1]), correct: 0,
      memory: grid.slice(0,9).map(o => o.id.split(' ')[0]) }
  })
}

export function catalog(sets: QuizSet[]) {
  const active = sets.flatMap(s => s.questions.filter(q => !q.is_disabled).map(q => ({ q, theme: s.avatar_theme })))
  const music = (themes: string[]) => active.flatMap(({ q, theme }) => {
    if (!themes.includes(theme || '') || !q.audio_url || !q.reveal_title ||
      q.choices.length !== 4 || q.choices.filter(c => c.is_correct).length !== 1) return []
    return [{ prompt: q.body, audio: q.audio_url, credit: [q.reveal_title, q.reveal_artist].filter(Boolean).join(' · '),
      choices: q.choices.map(c => c.body), correct: q.choices.findIndex(c => c.is_correct) }]
  })
  const pop = active.flatMap(({ q, theme }) => {
    if (!['pop_culture','annees_90','annees_2000'].includes(theme || '') ||
      q.audio_url || q.video_url || q.image_url || q.choices.length !== 4 ||
      q.choices.filter(c => c.is_correct).length !== 1) return []
    return [{ prompt: q.body, choices: q.choices.map(c => c.body), correct: q.choices.findIndex(c => c.is_correct) }]
  })
  return [
    { title: 'Blind test · Tubes des années 90 et 2000', cards: music(['annees_90','annees_2000']) },
    { title: 'Ciné & séries · Le plan mystère', cards: cinema },
    { title: 'Observation · À table !', cards: memory(['🍒 Cerises','🍌 Banane','🍇 Raisin','🍎 Pomme','🍍 Ananas','🍉 Pastèque','🥝 Kiwi','🥕 Carotte','🍄 Champignon','🥑 Avocat','🥐 Croissant','🍕 Pizza']) },
    { title: 'Culture générale · Grand mélange', cards: [...pop, ...space.slice(0,5), ...questions([
      ['Quelle ville est le chef-lieu de la région Bretagne ?', 'Rennes', 'Brest', 'Nantes', 'Quimper'],
      ['Une horloge retarde de 5 minutes par heure. Quel retard après 6 heures ?', '30 min', '25 min', '35 min', '60 min'],
      ['Je double le deuxième dans une course. Quelle est ma place ?', 'Deuxième', 'Première', 'Troisième', 'Dernière'],
    ])] },
    { title: 'Paroles · Les classiques de l’enfance', cards: lyrics },
    { title: 'Blind test · Pop et cinéma', cards: music(['pop_culture','disney','la_noelle']) },
    { title: 'Observation · Au zoo', cards: memory(['🐢 Tortue','🐸 Grenouille','🦋 Papillon','🐙 Pieuvre','🐬 Dauphin','🐼 Panda','🐨 Koala','🐵 Singe','🦊 Renard','🐧 Manchot','🐝 Abeille','🐰 Lapin']) },
    { title: 'Culture générale · Système solaire', cards: space },
    { title: 'Culture générale · Télé et nostalgie', cards: pop },
  ]
}

export function compose(rounds: Program['rounds'], size: number, teams: boolean, seed: string): Program {
  return { teams, rounds: rounds.map(({title,buzz,cards}, index) => {
    const key = seed + ':' + index
    const pool = cards.map((card, j) => ({ id: String(j), card }))
    return { title, buzz, cards: shuffleChoicesForGame(pool, key).slice(0, size).map(({card,id}) => {
      const choices = shuffleChoicesForGame(card.choices.map((body, j) => ({ id: String(j), body })), key + ':' + id)
      return { ...card, choices: choices.map(c => c.body), correct: choices.findIndex(c => c.id === String(card.correct)) }
    }) }
  }) }
}
