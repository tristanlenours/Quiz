import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { execFileSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

// Load environment from .env.local or process.env
const envPath = path.resolve(process.cwd(), '.env.local')
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim()
    }
  }
}

const supabaseUrl =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

assert.ok(supabaseUrl, 'SUPABASE_URL doit être défini')
assert.ok(supabaseKey, 'SUPABASE_ANON_KEY / SERVICE_ROLE_KEY doit être défini')

const supabase = createClient(supabaseUrl, supabaseKey)

const EXPECTED_AVATARS = [
  'david',
  'natalie',
  'billy_mack',
  'mark',
  'juliet',
  'jamie',
  'aurelia',
  'karen',
  'harry',
  'sam',
  'joanna',
  'rufus',
  'colin',
  'mia',
  'john',
]

test('1. Catalogue des 15 Avatars Love Actually : fichier source et images Supabase Storage accessibles (HTTP 200)', async () => {
  const avatarsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/avatars.ts'),
    'utf8'
  )
  assert.equal(EXPECTED_AVATARS.length, 15)

  for (const id of EXPECTED_AVATARS) {
    assert.ok(
      avatarsSrc.includes(`id: '${id}'`),
      `L'avatar '${id}' doit être défini dans src/avatars.ts`
    )
    const imgUrl = `${supabaseUrl}/storage/v1/object/public/quiz-media/avatars/love-actually/${id}.png`
    const res = await fetch(imgUrl, { method: 'HEAD' })
    assert.equal(
      res.status,
      200,
      `Le portrait de '${id}' doit être accessible sur Supabase Storage (${imgUrl})`
    )
  }
})

test('Bouclier à l’aveugle (D139–140) · défense, cumul et renvoi sans ricochet', async () => {
  const { effects, inventory, move, needsShieldChoice, fastestBonus } = await import('../src/jokers.ts')
  const play = (id, text_answer = null) => ({
    id, participant_id: id, text_answer, score: id === 'a' ? 1000 : 0, created_at: '2026-12-23T12:00:00Z',
  })
  assert.equal(needsShieldChoice(1, true, play('a')), false)
  assert.equal(needsShieldChoice(2, false, play('a')), false)
  assert.equal(needsShieldChoice(2, true, play('a')), true)
  for (const decision of ['+keep', '+shield']) {
    const me = play('a', decision)
    const round = [me, play('b')]
    assert.equal(needsShieldChoice(2, true, me), false)
    assert.equal(move(me), '')
    assert.equal(inventory([round], 'a')[fastestBonus(round).bonus], 1)
    assert.equal(inventory([round], 'a').shield, decision === '+keep')
    assert.equal(effects(round, 'a').incomingHits.length, 0)
    for (const [action, effect] of [
      ['attack:a', 'blocked'], ['hourglass:a', 'hourglass'], ['banana:a', 'banana'],
    ]) {
      const duel = [play('a', 'bet' + decision), play('b', action + '+shield')]
      assert.equal(effects(duel, 'a').action, 'bet')
      assert.equal(effects(duel, 'a')[effect], decision === '+keep')
      assert.equal(effects(duel, 'b')[effect], decision === '+shield')
      assert.equal(effects(duel, 'a').reflected, false)
    }
  }
  const attacks = [play('b', 'attack:a'), play('c', 'hourglass:a'), play('d', 'banana:a')]
  const hit = effects([play('a', 'half+keep'), ...attacks], 'a')
  assert.equal(hit.blockMs, 5000)
  assert.equal(hit.hourglass, true)
  assert.equal(hit.banana, true)
  const doubleRocket = effects([play('a', 'pass+keep'), play('b', 'attack:a'), play('c', 'attack:a')], 'a')
  assert.equal(doubleRocket.incomingHits.length, 2)
  assert.equal(doubleRocket.blockMs, 5000)
  const defended = [play('a', 'half+shield'), ...attacks]
  const safe = effects(defended, 'a')
  assert.equal(safe.incomingHits.length, 3)
  assert.equal(safe.blocked || safe.hourglass || safe.banana, false)
  assert.equal(effects(defended, 'b').reflected, true)
  assert.equal(effects(defended, 'b').blockMs, 5000)
  assert.equal(effects(defended, 'c').reboundHourglass, true)
  assert.equal(effects(defended, 'd').reboundBanana, true)
})

test('1 bis. Catalogue des 15 sorciers Harry Potter : photos des films, surnoms « à peu près », sans nom d’acteur ni spoil (D34, D35, D103)', async () => {
  const avatarsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/avatars.ts'),
    'utf8'
  )
  const ids = [...avatarsSrc.matchAll(/wizard\('(hp_[a-z]+)'/g)].map((m) => m[1])
  assert.equal(ids.length, 15, 'Le thème Harry Potter doit compter 15 sorciers (D35)')
  assert.ok(ids.includes('hp_dobby'), 'Dobby doit rester au casting (D35)')

  const { HARRY_POTTER_AVATARS } = await import('../src/avatars.ts')
  const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const pack = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'packs/harry-potter-connaisseur.json'), 'utf8')
  )
  const activeAnswers = pack.questions
    .filter((q) => !q.is_disabled)
    .flatMap((q) => q.choices.filter((c) => c.is_correct).map((c) => fold(c.body)))
    .filter((a) => a.length >= 4)

  for (const a of HARRY_POTTER_AVATARS) {
    assert.equal(a.actor, '', `L'avatar ${a.id} ne doit pas afficher de nom d'acteur (D103)`)
    const text = fold(`${a.name} ${a.tagline}`)
    for (const answer of activeAnswers) {
      assert.ok(!text.includes(answer), `L'avatar ${a.id} dévoile « ${answer} »`)
    }
  }

  for (const id of ids) {
    const imgUrl = `${supabaseUrl}/storage/v1/object/public/quiz-media/avatars/harry-potter/${id}.jpg`
    const res = await fetch(imgUrl, { method: 'HEAD' })
    assert.equal(res.status, 200, `La photo de '${id}' doit être accessible (${imgUrl})`)
    assert.match(res.headers.get('content-type') ?? '', /^image\//, `'${id}' doit être une image`)
  }
})

test('1 ter. Catalogue des 15 personnalités Rétro 2026 : photos sur Supabase Storage (D46)', async () => {
  const avatarsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/avatars.ts'),
    'utf8'
  )
  const ids = [...avatarsSrc.matchAll(/star\('(r26_[a-z]+)'/g)].map((m) => m[1])
  assert.equal(ids.length, 15, 'Le thème Rétro 2026 doit compter 15 personnalités')

  for (const id of ids) {
    const imgUrl = `${supabaseUrl}/storage/v1/object/public/quiz-media/avatars/retro-2026/${id}.jpg`
    const res = await fetch(imgUrl, { method: 'HEAD' })
    assert.equal(res.status, 200, `La photo de '${id}' doit être accessible (${imgUrl})`)
  }
})

test('1 quater. Univers Lives, Scènes musicales de films et La Noëlle : 15 photos chacun, aucune réponse dans les avatars (D88, D105)', async () => {
  const { LIVES_AVATARS, SCENES_FILMS_AVATARS, LA_NOELLE_AVATARS } = await import('../src/avatars.ts')
  const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  for (const [avatars, folder, packFile] of [
    [LIVES_AVATARS, 'lives', 'packs/lives.json'],
    [SCENES_FILMS_AVATARS, 'scenes-films', 'packs/scenes-films.json'],
    [LA_NOELLE_AVATARS, 'la-noelle', 'packs/la-noelle.json'],
  ]) {
    assert.equal(avatars.length, 15, `${folder} : 15 avatars (D35)`)
    const pack = JSON.parse(fs.readFileSync(path.resolve(packFile), 'utf8'))
    const answers = pack.questions
      .flatMap((q) => q.choices.filter((c) => c.is_correct).map((c) => fold(c.body)))
      .filter((a) => a.length >= 4)
    for (const a of avatars) {
      const res = await fetch(a.imageUrl, { method: 'HEAD' })
      assert.equal(res.status, 200, `La photo de '${a.id}' doit être accessible (${a.imageUrl})`)
      const text = fold(`${a.name} ${a.actor} ${a.tagline}`)
      for (const answer of answers) {
        assert.ok(!text.includes(answer), `L'avatar ${a.id} dévoile « ${answer} »`)
      }
    }
  }
})

test('1 quinquies. Pack « 🎄 La Noëlle — Le Quiz des Films de Noël (10 manches) » : présence en base, médias HTTP 200, 7 vidéos et 2 Blind Tests (D105)', async () => {
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
    .ilike('name', '%La Noëlle%')

  assert.ifError(error)
  assert.ok(sets && sets.length >= 1, 'Le pack La Noëlle doit exister en base')
  const pack = sets[0]
  assert.equal(pack.avatar_theme, 'la_noelle', 'Le pack La Noëlle doit porter avatar_theme = la_noelle')

  const questions = pack.questions.filter((q) => !q.is_disabled).sort((a, b) => a.order - b.order)
  assert.equal(questions.length, 10, 'Le pack La Noëlle doit compter 10 manches actives')
  assert.ok(
    questions.filter((q) => q.video_url).length >= 7,
    'Le pack La Noëlle doit faire la part belle aux extraits vidéo (au moins 7)'
  )
  assert.ok(
    questions.filter((q) => q.question_type === 'blind_test' && q.audio_url && q.reveal_title && q.reveal_cover_url).length >= 2,
    'Le pack La Noëlle doit compter au moins 2 Blind Tests musicaux'
  )

  for (const q of questions) {
    assert.equal(q.choices.length, 4, `Question "${q.body}" doit avoir 4 choix`)
    assert.equal(
      q.choices.filter((c) => c.is_correct).length,
      1,
      `Question "${q.body}" doit avoir exactement 1 bonne réponse`
    )
    for (const url of [q.image_url, q.audio_url, q.reveal_cover_url].filter(Boolean)) {
      const res = await fetch(url, { method: 'HEAD' })
      assert.equal(res.status, 200, `Le média de "${q.body}" doit répondre HTTP 200 (${url})`)
    }
  }
})

test('1 sexies. Pack « 🎮 Jeux Vidéo — Le Grand Quiz » : 20 manches, médias valides, avatars sans réponse (D147)', async () => {
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
    .eq('avatar_theme', 'jeux_video')
    .ilike('name', '%Jeux Vidéo — Le Grand Quiz%')

  assert.ifError(error)
  assert.equal(sets?.length, 1, 'Le pack Jeux Vidéo doit exister une seule fois en base')
  const questions = sets[0].questions.filter((q) => !q.is_disabled)
  assert.equal(questions.length, 20)
  assert.equal(questions.filter((q) => q.video_url).length, 9, '9 extraits vidéo')
  assert.equal(questions.filter((q) => q.image_url).length, 9, '9 images')
  assert.equal(questions.filter((q) => q.question_type === 'blind_test' && q.audio_url && q.reveal_title).length, 2)
  for (const q of questions) {
    assert.equal(q.choices.length, 4, `Question "${q.body}" doit avoir 4 choix`)
    assert.equal(q.choices.filter((c) => c.is_correct).length, 1, `Question "${q.body}" : 1 bonne réponse`)
  }

  const { JEUX_VIDEO_AVATARS } = await import('../src/avatars.ts')
  assert.equal(JEUX_VIDEO_AVATARS.length, 15, '15 avatars (D35)')
  const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const answers = questions
    .flatMap((q) => q.choices.filter((c) => c.is_correct).map((c) => fold(c.body)))
    .filter((a) => a.length >= 4)
  for (const a of JEUX_VIDEO_AVATARS) {
    const text = fold(`${a.name} ${a.tagline}`)
    for (const answer of answers) assert.ok(!text.includes(answer), `L'avatar ${a.id} dévoile « ${answer} »`)
  }
  const urls = [
    ...questions.flatMap((q) => [q.image_url, q.audio_url, q.reveal_cover_url]),
    ...JEUX_VIDEO_AVATARS.map((a) => a.imageUrl),
  ].filter(Boolean)
  await Promise.all(
    urls.map(async (url) => {
      const res = await fetch(url, { method: 'HEAD' })
      assert.equal(res.status, 200, `Média inaccessible : ${url}`)
    })
  )
})

test('1 octies. Pack « 📺 HBO — Le Grand Quiz des Séries Cultes » : 20 manches, médias valides, avatars sans réponse (D160)', async () => {
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
    .eq('avatar_theme', 'hbo')
    .ilike('name', '%HBO — Le Grand Quiz%')

  assert.ifError(error)
  assert.equal(sets?.length, 1, 'Le pack HBO doit exister une seule fois en base')
  const questions = sets[0].questions.filter((q) => !q.is_disabled)
  assert.equal(questions.length, 20)
  assert.equal(questions.filter((q) => q.video_url).length, 6, '6 extraits vidéo')
  assert.equal(questions.filter((q) => q.image_url).length, 8, '8 images')
  assert.equal(questions.filter((q) => q.question_type === 'blind_test' && q.audio_url && q.reveal_title).length, 6, '6 Blind Tests')
  for (const q of questions) {
    assert.equal(q.choices.length, 4, `Question "${q.body}" doit avoir 4 choix`)
    assert.equal(q.choices.filter((c) => c.is_correct).length, 1, `Question "${q.body}" : 1 bonne réponse`)
  }

  const { HBO_AVATARS } = await import('../src/avatars.ts')
  assert.equal(HBO_AVATARS.length, 15, '15 avatars (D35)')
  const fold = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const answers = questions
    .flatMap((q) => q.choices.filter((c) => c.is_correct).map((c) => fold(c.body)))
    .filter((a) => a.length >= 4)
  for (const a of HBO_AVATARS) {
    const text = fold(`${a.name} ${a.actor} ${a.tagline}`)
    for (const answer of answers) assert.ok(!text.includes(answer), `L'avatar ${a.id} dévoile « ${answer} »`)
  }
  const themesSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/themes.ts'), 'utf8')
  const hboBlock = themesSrc.slice(themesSrc.indexOf('const HBO_THEME:'))
  const hboThemeUrls = [...hboBlock.matchAll(/https:\/\/audio-ssl\.itunes\.apple\.com\/[^'"]+/g)].map((m) => m[0])
  assert.ok(hboThemeUrls.length >= 4, 'Playlist salon + podium HBO présentes dans src/themes.ts')
  const urls = [
    ...questions.flatMap((q) => [q.image_url, q.audio_url, q.reveal_cover_url]),
    ...HBO_AVATARS.map((a) => a.imageUrl),
    ...hboThemeUrls,
  ].filter(Boolean)
  await Promise.all(
    urls.map(async (url) => {
      const res = await fetch(url, { method: 'HEAD' })
      assert.equal(res.status, 200, `Média inaccessible : ${url}`)
    })
  )
})

test('1 septies. Pack « 🔮 Quiz 2027 » : 20 manches, un média chacune, avatars sans réponse et hors Dernier Buzz (D148)', async () => {
  const { getThemeAvatars } = await import('../src/avatars.ts')
  const local = JSON.parse(fs.readFileSync(path.resolve('packs/quiz-2027.json'), 'utf8'))
  const { data: pack, error } = await supabase
    .from('quiz_sets')
    .select('avatar_theme, questions:quiz_questions(*, choices:quiz_choices(*))')
    .eq('name', local.name)
    .single()
  assert.ifError(error)
  assert.equal(pack.avatar_theme, 'pop_culture')
  const questions = pack.questions.filter((q) => !q.is_disabled).sort((a, b) => a.order - b.order)
  assert.equal(questions.length, 20)
  const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const avatars = fold(getThemeAvatars('pop_culture').map((a) => `${a.name} ${a.tagline}`).join(' '))
  await Promise.all(
    questions.map(async (q, i) => {
      const good = q.choices.filter((c) => c.is_correct)
      assert.equal(q.choices.length, 4, q.body)
      assert.equal(good.length, 1, q.body)
      assert.equal(good[0].body, local.questions[i].choices.find((c) => c.is_correct).body, q.body)
      assert.ok(!avatars.includes(fold(good[0].body)), `Un avatar dévoile « ${good[0].body} »`)
      assert.equal([q.image_url, q.audio_url, q.video_url].filter(Boolean).length, 1, `Un média attendu : ${q.body}`)
      assert.equal(q.reveal_title, null, 'Sans titre, la manche reste hors des blind tests de Dernier Buzz')
      const url = q.image_url || q.audio_url
      if (url) assert.equal((await fetch(url, { method: 'HEAD' })).status, 200, url)
    })
  )
})

test('2. Pack « 🎄 Love Actually — Le Warm-Up (5 manches) » : présence en base, couverture multi-formats et médias valides', async () => {
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
    .ilike('name', '%Love Actually — Le Warm-Up%')

  assert.ifError(error)
  assert.ok(sets && sets.length >= 1, 'Le pack Warm-Up doit exister en base')

  const warmup = sets[0]
  const questions = [...warmup.questions].sort((a, b) => a.order - b.order)
  assert.equal(
    questions.length,
    5,
    'Le pack Warm-Up doit contenir exactement 5 questions'
  )

  // Vérifier la couverture des formats : Image, Blind Test audio, Vidéo YouTube, Bande-son
  const hasImageQuiz = questions.some(
    (q) => q.question_type === 'quiz' && q.image_url
  )
  const hasBlindTest = questions.some(
    (q) =>
      q.question_type === 'blind_test' &&
      q.audio_url &&
      q.reveal_title &&
      q.reveal_cover_url
  )
  const hasVideoClip = questions.some(
    (q) => q.question_type === 'quiz' && q.video_url
  )
  const hasQuizWithSoundtrack = questions.some(
    (q) => q.question_type === 'quiz' && q.image_url && q.audio_url
  )

  assert.ok(hasImageQuiz, 'Le Warm-Up doit inclure une question illustrée')
  assert.ok(hasBlindTest, 'Le Warm-Up doit inclure un Blind Test musical')
  assert.ok(hasVideoClip, 'Le Warm-Up doit inclure un extrait vidéo YouTube')
  assert.ok(
    hasQuizWithSoundtrack,
    'Le Warm-Up doit inclure une question Quiz avec bande-son'
  )

  for (const q of questions) {
    assert.equal(
      q.choices.length,
      4,
      `La question #${q.order + 1} doit avoir 4 choix`
    )
    const correctCount = q.choices.filter((c) => c.is_correct).length
    assert.equal(
      correctCount,
      1,
      `La question #${q.order + 1} doit avoir exactement 1 bonne réponse`
    )

    if (q.image_url) {
      const r = await fetch(q.image_url, { method: 'HEAD' })
      assert.equal(r.status, 200, `Image accessible : ${q.image_url}`)
    }
    if (q.audio_url) {
      const r = await fetch(q.audio_url, { method: 'HEAD' })
      assert.equal(r.status, 200, `Audio accessible : ${q.audio_url}`)
    }
  }
})

test('3. Grand Quiz « 🎄 Love Actually — Le Grand Quiz (20 manches) » : intégrité des questions, choix et médias en base', async () => {
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('*, questions:quiz_questions(*, choices:quiz_choices(*))')
    .ilike('name', '%Love Actually — Le Grand Quiz%')

  assert.ifError(error)
  assert.ok(sets && sets.length >= 1, 'Le pack Love actually principal doit exister')

  const mainPack = sets[0]
  const questions = mainPack.questions
    .filter((q) => !q.is_disabled)
    .sort((a, b) => a.order - b.order)
  assert.equal(questions.length, 20, 'Le grand quiz Love actually doit avoir 20 questions actives (D69)')
  assert.equal(mainPack.questions.length, 26, 'Les questions désactivées restent en base (D38)')

  // D30 / D95 : au moins 1 Blind Test audio + des extraits vidéo ponctuent le quiz
  assert.ok(
    questions.filter((q) => q.question_type === 'blind_test' && q.audio_url && q.reveal_title).length >= 1,
    'Le grand quiz doit inclure au moins 1 Blind Test audio'
  )
  assert.ok(
    questions.filter((q) => q.video_url).length >= 5,
    'Le grand quiz doit inclure au moins 5 extraits vidéo'
  )

  for (const q of questions) {
    assert.equal(q.choices.length, 4, `Question "${q.body}" doit avoir 4 choix`)
    assert.equal(
      q.choices.filter((c) => c.is_correct).length,
      1,
      `Question "${q.body}" doit avoir exactement 1 bonne réponse`
    )
    for (const url of [q.image_url, q.audio_url, q.reveal_cover_url].filter(Boolean)) {
      const res = await fetch(url, { method: 'HEAD' })
      assert.equal(res.status, 200, `Le média de "${q.body}" doit répondre HTTP 200 (${url})`)
    }
  }
})

test('4. Simulation E2E d’une partie multijoueur : avatars exclusifs, réponses, podium et nettoyage propre', async () => {
  const { data: warmup } = await supabase
    .from('quiz_sets')
    .select('id, questions:quiz_questions(id, order, choices:quiz_choices(id, is_correct))')
    .ilike('name', '%Love Actually — Le Warm-Up%')
    .single()

  assert.ok(warmup, 'Warm-Up pack trouvé')

  // 1. Créer une session de jeu temporaire
  const { data: game, error: gErr } = await supabase
    .from('quiz_games')
    .insert({ quiz_set_id: warmup.id, is_training: true })
    .select()
    .single()

  assert.ifError(gErr)
  assert.ok(game?.id, 'Session quiz_games créée')
  assert.equal(game.play_mode, 'live', 'Une partie sans précision est live (D63)')

  try {
    // 2. Inscrire 3 joueurs avec des avatars Love Actually distincts
    const playersToJoin = [
      { nickname: '[#david]Tristan', session: 'test_session_1' },
      { nickname: '[#natalie]Chloé', session: 'test_session_2' },
      { nickname: '[#rufus]Max', session: 'test_session_3' },
    ]

    const insertedPlayers = []
    for (const p of playersToJoin) {
      const { data: pRow, error: pErr } = await supabase
        .from('quiz_participants')
        .upsert(
          {
            nickname: p.nickname,
            game_id: game.id,
            client_session_id: p.session,
          },
          { onConflict: 'game_id,client_session_id' }
        )
        .select()
        .single()
      assert.ifError(pErr)
      insertedPlayers.push(pRow)
    }

    assert.equal(insertedPlayers.length, 3, '3 joueurs inscrits')

    // 3. Simuler les réponses sur les 2 premières questions
    const sortedQuestions = [...warmup.questions].sort((a, b) => a.order - b.order)
    const q0 = sortedQuestions[0]
    const q1 = sortedQuestions[1]
    const q0Correct = q0.choices.find((c) => c.is_correct)
    const q0Wrong = q0.choices.find((c) => !c.is_correct)
    const q1Correct = q1.choices.find((c) => c.is_correct)

    await supabase.from('quiz_answers').insert([
      {
        participant_id: insertedPlayers[0].id,
        question_id: q0.id,
        choice_id: q0Correct.id,
        score: 1024,
      },
      {
        participant_id: insertedPlayers[1].id,
        question_id: q0.id,
        choice_id: q0Correct.id,
        score: 1006,
      },
      {
        participant_id: insertedPlayers[2].id,
        question_id: q0.id,
        choice_id: q0Wrong.id,
        score: 0,
      },
      {
        participant_id: insertedPlayers[0].id,
        question_id: q1.id,
        choice_id: q1Correct.id,
        score: 1020,
      },
      {
        participant_id: insertedPlayers[2].id,
        question_id: q1.id,
        choice_id: q1Correct.id,
        score: 1001,
      },
    ])

    // 4. Vérifier le podium via la vue quiz_game_results
    const { data: results, error: rErr } = await supabase
      .from('quiz_game_results')
      .select()
      .eq('game_id', game.id)
      .order('total_score', { ascending: false })

    assert.ifError(rErr)
    assert.equal(results.length, 3)
    assert.equal(results[0].nickname, '[#david]Tristan')
    assert.equal(results[0].total_score, 2044)
    assert.equal(results[1].nickname, '[#natalie]Chloé')
    assert.equal(results[1].total_score, 1006)
    assert.equal(results[2].nickname, '[#rufus]Max')
    assert.equal(results[2].total_score, 1001)
  } finally {
    // 5. Nettoyage en cascade de la partie de test
    await supabase.from('quiz_games').delete().eq('id', game.id)
  }
})

test('5. Moteur d’analyse fun des résultats (/api/game-analysis) : présence des trophées, clins d’œil Love Actually et fallback déterministe', async () => {
  const routeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/api/game-analysis/route.ts'),
    'utf8'
  )

  // Vérifier que les 15 personnages ont chacun une punchline de victoire dédiée
  for (const id of EXPECTED_AVATARS) {
    assert.ok(
      routeSrc.includes(`${id}:`),
      `Le personnage '${id}' doit avoir une punchline personnalisée dans CHARACTER_VICTORY_QUIPS`
    )
  }

  // Vérifier que les trophées spéciaux et l'intégration Gemini 4 Hydrogen + fallback + déduplication sont bien présents (D22, D102)
  assert.ok(routeSrc.includes('Lucky Luke du Buzzer'))
  assert.ok(routeSrc.includes('Sniper de Downing Street'))
  assert.ok(routeSrc.includes("Prix Mr Bean de l'Emballage"))
  assert.ok(routeSrc.includes('Sprint Final à Heathrow'))
  assert.ok(routeSrc.includes('GEMINI_API_KEY'))
  assert.ok(routeSrc.includes('inFlightAnalysis'), 'Déduplication en vol attendue dans /api/game-analysis')

  const soloRouteSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/api/solo-analysis/route.ts'),
    'utf8'
  )
  assert.ok(soloRouteSrc.includes('inFlightAnalysis'), 'Déduplication en vol attendue dans /api/solo-analysis')

  const geminiSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/gemini.ts'),
    'utf8'
  )
  assert.ok(geminiSrc.includes('x-goog-api-key'), 'Auth Gemini par en-tête x-goog-api-key attendue')
  assert.ok(!geminiSrc.includes('NEXT_PUBLIC_GEMINI_API_KEY'), 'Jamais de clé Gemini dans NEXT_PUBLIC_*')
  assert.ok(!geminiSrc.includes('gemini-2.5-flash'), 'Modèle obsolète gemini-2.5-flash retiré')
  assert.ok(!geminiSrc.includes('gemini-2.0-flash'), 'Modèle obsolète gemini-2.0-flash retiré')

  const { GEMINI_CHRONICLE_MODELS, extractChronicleFromResponse } = await import('../src/gemini.ts')
  assert.equal(GEMINI_CHRONICLE_MODELS[0].model, 'gemini-4-hydrogen')
  assert.equal(GEMINI_CHRONICLE_MODELS[0].thinkingLevel, 'low')
  assert.ok(GEMINI_CHRONICLE_MODELS[0].minMaxOutputTokens >= 2048)

  // L'extraction ignore les éventuelles parties de réflexion (`thought: true`)
  const extracted = extractChronicleFromResponse({
    candidates: [
      {
        content: {
          parts: [
            { thought: true, text: 'Réflexion interne ignorée' },
            {
              text: JSON.stringify({
                headline: '⚡ Finale de feu !',
                chronicle: 'Une chronique suffisamment longue pour être validée par le parseur JSON.',
              }),
            },
          ],
        },
      },
    ],
  })
  assert.deepEqual(extracted, {
    headline: '⚡ Finale de feu !',
    chronicle: 'Une chronique suffisamment longue pour être validée par le parseur JSON.',
  })
})

test('6. Non-régression D24 : isolation des réponses par partie en cours et verrou anti-révélation prématurée', async () => {
  const hostQuizSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/host/game/[id]/quiz.tsx'),
    'utf8'
  )
  assert.ok(
    hostQuizSrc.includes(".in('participant_id', currentParticipantIds)"),
    'Le compteur de réponses Hôte doit filtrer quiz_answers par les participants de la partie en cours'
  )
  assert.ok(
    hostQuizSrc.includes('hasRevealedRef.current') &&
      hostQuizSrc.includes('isTransitioningRef.current'),
    'Les verrous synchrones hasRevealedRef et isTransitioningRef doivent protéger onTimeUp et getNextQuestion'
  )
})

test('8. Parties solo et training : colonnes play_mode / is_training en base (migration D63)', async () => {
  const { data: warmup } = await supabase
    .from('quiz_sets')
    .select('id')
    .ilike('name', '%Love Actually — Le Warm-Up%')
    .single()
  const { data: game, error } = await supabase
    .from('quiz_games')
    .insert({ quiz_set_id: warmup.id, play_mode: 'solo', is_training: true, phase: 'quiz' })
    .select('id, play_mode, is_training')
    .single()
  assert.ifError(error)
  try {
    assert.equal(game.play_mode, 'solo')
    assert.equal(game.is_training, true)
    const { error: badMode } = await supabase
      .from('quiz_games')
      .insert({ quiz_set_id: warmup.id, play_mode: 'duel', is_training: true })
    assert.ok(badMode, 'play_mode n’accepte que live ou solo')
  } finally {
    await supabase.from('quiz_games').delete().eq('id', game.id)
  }
})

test('9. Commentaire solo (D66) : statistiques individuelles, repli déterministe et zéro spoil', async () => {
  const {
    computeSoloStats,
    buildDeterministicSoloComment,
    buildSoloPrompt,
    buildSoloSystemInstruction,
  } = await import('../src/soloAnalysis.ts')

  const stats = computeSoloStats({ displayName: 'Testeur', characterName: null }, [1025, 1013, 0, null, 1000, 1020])
  assert.equal(stats.correct, 4)
  assert.equal(stats.wrong, 1)
  assert.equal(stats.timeouts, 1)
  assert.equal(stats.totalScore, 4058)
  assert.equal(stats.maxStreak, 2)
  assert.equal(stats.avgTimeUsedPct, Math.round(((0 + 0.48 + 1 + 0.2) / 4) * 100))
  assert.deepEqual(stats.bestRound, { round: 1, score: 1025 })

  // Aucun texte ne doit contenir une bonne réponse d'un pack du même univers (AGENTS.md §4)
  const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('name, avatar_theme, questions:quiz_questions(body, reveal_title, reveal_artist, choices:quiz_choices(body, is_correct))')
  assert.ifError(error)
  const profiles = [
    [1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000],
    [900, 950, 980, 0, 990, 970, 960, 940],
    [600, 550, 520, 0, null, 0, 510, 505],
    [null, null, 0, 0, 800, 900, 950, 990],
    [990, 980, 970, 960, 0, null, null, 0],
    [0, null, 0, null, 0, null, 0, null],
  ]
  for (const themeId of ['love_actually', 'harry_potter', 'retro_2026', 'lives', 'scenes_films', 'la_noelle', 'jeux_video', 'hbo', 'inconnu']) {
    const secrets = (sets ?? [])
      .filter((s) => s.avatar_theme === themeId && !/^E2E/.test(s.name))
      .flatMap((s) =>
        s.questions.flatMap((q) => [
          q.reveal_title,
          q.reveal_artist,
          ...q.choices.filter((c) => c.is_correct).map((c) => c.body),
        ])
      )
      .filter((t) => t && t.trim().length >= 5)
      .map(fold)
    for (const scores of profiles) {
      const s = computeSoloStats({ displayName: 'Testeur', characterName: null }, scores)
      const { headline, chronicle } = buildDeterministicSoloComment(themeId, s)
      assert.ok(headline.length > 5 && chronicle.length > 40, `Commentaire ${themeId} non vide`)
      const text = fold(`${headline} ${chronicle}`)
      for (const secret of secrets) {
        assert.ok(!text.includes(secret), `Le commentaire ${themeId} dévoile « ${secret} »`)
      }
      // Le prompt et la consigne système Gemini ne contiennent que des chiffres : aucune question ni réponse
      const prompt = fold(`${buildSoloSystemInstruction(themeId)} ${buildSoloPrompt(themeId, 'Quiz', s)}`)
      for (const secret of secrets) {
        assert.ok(!prompt.includes(secret), `Le prompt ${themeId} dévoile « ${secret} »`)
      }
    }
  }
})

test('10. Scores effacés quand un pack change (D70) : synchro sans différence conservée, changement purgé', async () => {
  const name = '🧪 Purge des scores D70 (pack temporaire)'
  const file = path.join(os.tmpdir(), `quiz-purge-${process.pid}.json`)
  const pack = {
    name,
    description: 'Pack temporaire de test, supprimé à la fin',
    mode: 'quiz',
    avatar_theme: 'love_actually',
    questions: [
      {
        order: 0,
        question_type: 'quiz',
        body: 'Question temporaire ?',
        choices: [
          { body: 'A', is_correct: true },
          { body: 'B', is_correct: false },
          { body: 'C', is_correct: false },
          { body: 'D', is_correct: false },
        ],
      },
    ],
  }
  const sync = (...args) => {
    fs.writeFileSync(file, JSON.stringify(pack))
    return execFileSync(process.execPath, ['scripts/sync-pack.mjs', file, ...args], { encoding: 'utf8' })
  }
  const games = async (setId) =>
    (await supabase.from('quiz_games').select('*', { count: 'exact', head: true }).eq('quiz_set_id', setId)).count

  await supabase.from('quiz_sets').delete().eq('name', name)
  try {
    sync('--create', '--apply')
    const { data: set } = await supabase.from('quiz_sets').select('id').eq('name', name).single()
    const { error } = await supabase
      .from('quiz_games')
      .insert({ quiz_set_id: set.id, play_mode: 'solo', is_training: true, phase: 'result' })
    assert.ifError(error)

    assert.match(sync('--apply'), /Aucun changement de jeu/)
    assert.equal(await games(set.id), 1, 'Une synchro sans différence conserve les parties')

    pack.description = 'Description modifiée'
    sync('--apply')
    assert.equal(await games(set.id), 1, 'Le nom et la description ne sont pas du jeu : parties conservées')

    pack.questions[0].choices[1].body = 'B modifié'
    assert.match(sync(), /seront effacés/)
    assert.equal(await games(set.id), 1, 'La simulation n’efface rien')
    sync('--apply')
    assert.equal(await games(set.id), 0, 'Un choix modifié efface les parties du pack')

    // Le Studio efface aussi les scores : éditeur et interrupteur d'une manche
    const studio = fs.readFileSync(path.resolve(process.cwd(), 'src/app/host/dashboard/page.tsx'), 'utf8')
    assert.equal(studio.match(/await purgePackScores\(/g)?.length, 2, 'Éditeur et interrupteur doivent purger les scores')
  } finally {
    await supabase.from('quiz_sets').delete().eq('name', name)
    fs.rmSync(file, { force: true })
  }
})

test('7. AGENTS.md relu jusqu’à la dernière décision de DECISIONS.md (D33)', () => {
  const decisions = fs.readFileSync(path.resolve(process.cwd(), 'DECISIONS.md'), 'utf8')
  const agents = fs.readFileSync(path.resolve(process.cwd(), 'AGENTS.md'), 'utf8')
  const latest = Math.max(...[...decisions.matchAll(/^\| \*\*D(\d+)\*\* \|/gm)].map((m) => Number(m[1])))
  const marker = agents.match(/Dernière revue d'AGENTS\.md : D(\d+)/)
  assert.ok(marker, 'AGENTS.md doit porter le marqueur « Dernière revue d’AGENTS.md : Dxx »')
  assert.ok(
    Number(marker[1]) >= latest,
    `DECISIONS.md va jusqu’à D${latest} mais AGENTS.md n’a été relu que jusqu’à D${marker[1]} : ` +
      `vérifier si les décisions récentes changent une règle de travail, mettre AGENTS.md à jour si besoin, puis avancer le marqueur.`
  )
})

test('11. Downing Street Groove (D71) : moteur de course 1, 2, 3 Soleil, trophées et zéro spoil', async () => {
  const {
    createInitialRacer,
    applyRacerStep,
    applyDoorCloseComposureBonus,
    rankRacers,
    computeGrooveTrophies,
    buildGrooveChronicle,
    createHipSwayDetector,
    FINISH_DISTANCE,
    COUNTDOWN_DURATION_SEC,
    POCKET_COUNTDOWN_DURATION_SEC,
    GRACE_PERIOD_MS,
    POCKET_GRACE_PERIOD_MS,
    MIN_THUMB_STEP_INTERVAL_MS,
    MIN_POCKET_STEP_INTERVAL_MS,
    PENALTY_METERS,
    STUN_DURATION_MS,
    isLadyPresent,
    computeStepGain,
    getCountdownDurationSec,
    getGracePeriodMs,
    getMinStepIntervalMs,
  } = await import('../src/groove.ts')

  // Paliers visée ~15 s (D93) : 0 m sans alternance, gains rapides pouces & poche (modulés par l'amplitude)
  assert.deepEqual(
    [computeStepGain(1, true), computeStepGain(6, true), computeStepGain(14, true), computeStepGain(40, true), computeStepGain(0, false)],
    [1.55, 1.75, 1.95, 1.95, 0]
  )
  assert.deepEqual(
    [
      computeStepGain(1, true, 'pocket', 0),
      computeStepGain(1, true, 'pocket', 0.5),
      computeStepGain(1, true, 'pocket', 1),
      computeStepGain(14, true, 'pocket', 1),
      computeStepGain(0, false, 'pocket', 1),
    ],
    [2.4, 3.18, 3.96, 4.95, 0]
  )
  assert.equal(getCountdownDurationSec('thumbs'), COUNTDOWN_DURATION_SEC)
  assert.equal(getCountdownDurationSec('pocket'), POCKET_COUNTDOWN_DURATION_SEC)
  assert.equal(getGracePeriodMs('thumbs'), GRACE_PERIOD_MS)
  assert.equal(getGracePeriodMs('pocket'), POCKET_GRACE_PERIOD_MS)
  assert.equal(getMinStepIntervalMs('thumbs'), MIN_THUMB_STEP_INTERVAL_MS)
  assert.equal(getMinStepIntervalMs('pocket'), MIN_POCKET_STEP_INTERVAL_MS)

  let david = createInitialRacer({ id: 'p1', nickname: '[#david]Tristan', avatar_id: 'david' })
  let natalie = createInitialRacer({ id: 'p2', nickname: '[#natalie]Chloé', avatar_id: 'natalie' })

  const startMs = 1_000_000
  // 1. Départ libre (gauche ou droite) et alternance G/D font monter le combo et avancer
  const rightStarter = applyRacerStep(
    createInitialRacer({ id: 'p_right', nickname: '[#sam]Sam', avatar_id: 'sam' }),
    'R',
    startMs + 200,
    startMs,
    'dancing',
    0
  )
  assert.equal(rightStarter.outcome, 'grooved')
  assert.equal(rightStarter.racer.distance, 1.55)

  let res = applyRacerStep(david, 'L', startMs + 200, startMs, 'dancing', 0)
  david = res.racer
  assert.equal(res.outcome, 'grooved')
  assert.equal(david.combo, 1)
  assert.equal(david.distance, 1.55)

  // Un clic trop rapproché (< MIN_THUMB_STEP_INTERVAL_MS) est ignoré (anti-bourrinage, D90/D93)
  const tooFast = applyRacerStep(david, 'R', startMs + 250, startMs, 'dancing', 0)
  assert.equal(tooFast.outcome, 'throttled')
  assert.equal(tooFast.racer.distance, 1.55)

  res = applyRacerStep(david, 'R', startMs + 400, startMs, 'dancing', 0)
  david = res.racer
  assert.equal(res.outcome, 'grooved')
  assert.equal(david.combo, 2)
  assert.equal(david.distance, 3.1)

  // 2. Même pied deux fois = compté un, pas deux (0 m, combo préservé et sans cooldown, D93)
  res = applyRacerStep(david, 'R', startMs + 600, startMs, 'dancing', 0)
  david = res.racer
  assert.equal(res.outcome, 'stumbled')
  assert.equal(david.combo, 2, 'Le double appui même côté ne casse pas le combo (D93)')
  assert.equal(david.distance, 3.1)
  assert.equal(david.totalSteps, 2)
  // Le clic opposé juste après passe immédiatement sans être bloqué par le doublon
  const rightAfterDup = applyRacerStep(david, 'L', startMs + 620, startMs, 'dancing', 0)
  assert.equal(rightAfterDup.outcome, 'grooved')
  assert.equal(rightAfterDup.racer.combo, 3)

  // 2 bis. Impossible de finir avant la 1re secrétaire (~4 s) même en spammant G/D toutes les 20 ms
  for (const mode of ['thumbs', 'pocket']) {
    let sprinter = createInitialRacer({ id: `spam_${mode}`, nickname: '[#colin]Spam', avatar_id: 'colin' })
    for (let t = 0; t <= 4000; t += 20) {
      sprinter = applyRacerStep(
        sprinter,
        (t / 20) % 2 === 0 ? 'L' : 'R',
        startMs + t,
        startMs,
        'dancing',
        0,
        mode,
        1
      ).racer
    }
    assert.equal(sprinter.finishedAtMs, null, `Impossible de finir en 4 s en mode ${mode}`)
    assert.ok(sprinter.distance < 95, `Distance à 4 s en mode ${mode} doit rester < 95 m (reçu ${sprinter.distance})`)
  }

  // 3. Faire avancer Natalie à 30 m+ puis tester l'ouverture de la porte
  for (let i = 0; i < 20; i++) {
    natalie = applyRacerStep(
      natalie,
      i % 2 === 0 ? 'L' : 'R',
      startMs + 400 + i * 180,
      startMs,
      'dancing',
      0
    ).racer
  }
  assert.ok(natalie.distance >= 30)
  const distBeforeDoor = natalie.distance
  const doorOpenMs = startMs + 4500

  // Dans la fenêtre de grâce (250 ms), pas de pénalité
  res = applyRacerStep(natalie, 'L', doorOpenMs + GRACE_PERIOD_MS - 50, startMs, 'watching', doorOpenMs)
  natalie = res.racer
  assert.notEqual(res.outcome, 'caught')

  // Au-delà de 250 ms pendant `watching` : PRIS EN FLAG (-8 m + gel 2,5 s), même si clic rapproché
  res = applyRacerStep(natalie, 'R', doorOpenMs + GRACE_PERIOD_MS + 60, startMs, 'watching', doorOpenMs)
  natalie = res.racer
  assert.equal(res.outcome, 'caught')
  assert.equal(natalie.caughtCount, 1)
  assert.equal(natalie.combo, 0)
  assert.equal(natalie.distance, Number((distBeforeDoor + 1.95 - PENALTY_METERS).toFixed(2)))

  // Tant que le gel dure, impossible d'avancer
  const stunnedAttempt = applyRacerStep(
    natalie,
    'L',
    doorOpenMs + GRACE_PERIOD_MS + 100 + STUN_DURATION_MS - 100,
    startMs,
    'dancing',
    doorOpenMs
  )
  assert.equal(stunnedAttempt.outcome, 'stunned')

  // Elle est toujours là (`lingering`, D75) : repartir trop tôt est sanctionné, sans grâce
  const early = applyRacerStep(
    createInitialRacer({ id: 'p3', nickname: '[#mark]Max', avatar_id: 'mark' }),
    'L',
    doorOpenMs + 4000,
    startMs,
    'lingering',
    doorOpenMs + 3900
  )
  assert.equal(early.outcome, 'caught')
  assert.ok(isLadyPresent('watching') && isLadyPresent('lingering'))
  assert.ok(!isLadyPresent('warning') && !isLadyPresent('dancing'))

  // 4. David n'a pas bougé pendant `watching` après avoir dansé -> bonus de sang-froid (+2 m) et départ G/D libre
  const boosted = applyDoorCloseComposureBonus([david, natalie], doorOpenMs + 3000)
  assert.equal(boosted[0].composureCount, 1)
  assert.equal(boosted[0].distance, 5.1)
  assert.equal(boosted[0].lastSide, null, 'Après fermeture de porte, on peut repartir à gauche ou droite librement (D93)')
  assert.equal(boosted[1].composureCount, 0)

  // 5. Amener David jusqu'à la ligne d'arrivée (100 m)
  david = boosted[0]
  let t = startMs + 6000
  while (david.finishedAtMs === null) {
    const side = david.lastSide === 'L' ? 'R' : 'L'
    t += 180
    david = applyRacerStep(david, side, t, startMs, 'dancing', 0).racer
  }
  assert.equal(david.distance, FINISH_DISTANCE)
  assert.ok(david.finishedAtMs > 0)

  const ranked = rankRacers([natalie, david])
  assert.equal(ranked[0].participantId, 'p1')

  const trophies = computeGrooveTrophies(ranked)
  assert.ok(trophies.length >= 3)
  const pocketTrophies = computeGrooveTrophies(ranked, 'pocket')
  assert.ok(
    pocketTrophies.some((tr) => tr.title === 'Hanches Supersoniques'),
    'Le trophée de fréquence en poche doit être « Hanches Supersoniques »'
  )
  const chronicle = buildGrooveChronicle(ranked)
  assert.match(chronicle, /Tristan/)

  // 5 bis. Mode Téléphone en poche (D89, D90, D93) : grâce 650 ms, amplitude récompensée, détecteur 3D
  let pocketRacer = createInitialRacer({ id: 'p4', nickname: '[#karen]Emma', avatar_id: 'karen' })
  // Grâce de 650 ms en poche : à +500 ms, pas encore pris en flag
  res = applyRacerStep(pocketRacer, 'L', doorOpenMs + 500, startMs, 'watching', doorOpenMs, 'pocket', 0.5)
  assert.equal(res.outcome, 'grooved')
  assert.equal(res.racer.distance, 3.18)
  // À +700 ms, pris en flag
  res = applyRacerStep(res.racer, 'R', doorOpenMs + 700, startMs, 'watching', doorOpenMs, 'pocket', 0.5)
  assert.equal(res.outcome, 'caught')

  // Détecteur de déhanché 3D (D89, D93) : repos silencieux, alternance G/D, amplitude, orientation inclinée, repli sans acceleration
  const detector = createHipSwayDetector()
  const gNormal = { x: 0, y: 9.81, z: 0 }
  // Au repos (micro-bruit < 0,6 m/s²) : zéro pas déclenché
  for (let i = 0; i < 12; i++) {
    const idle = detector.push({
      acceleration: { x: (i % 2 === 0 ? 0.35 : -0.35), y: 0.2, z: 0.1 },
      accelerationIncludingGravity: gNormal,
      timestampMs: 1000 + i * 20,
    })
    assert.equal(idle.step, null, 'Aucun pas au repos')
  }
  // Déhanché gauche / droite avec téléphone à l'envers et incliné à 45°
  const gTilted = { x: 0, y: -6.93, z: 6.93 }
  const tiltedDetector = createHipSwayDetector()
  const detectedSides = []
  const seq = [
    { t: 0, ax: 6.0 },
    { t: 50, ax: 6.0 },
    { t: 120, ax: 0 },
    { t: 160, ax: 0 },
    { t: 360, ax: -6.0 },
    { t: 410, ax: -6.0 },
    { t: 480, ax: 0 },
    { t: 520, ax: 0 },
    { t: 720, ax: 6.0 },
    { t: 770, ax: 6.0 },
    { t: 840, ax: 0 },
    { t: 880, ax: 0 },
    { t: 1080, ax: -6.0 },
    { t: 1130, ax: -6.0 },
    { t: 1200, ax: 0 },
  ]
  for (const s of seq) {
    const out = tiltedDetector.push({
      acceleration: { x: s.ax, y: 0.4, z: -0.4 },
      accelerationIncludingGravity: gTilted,
      timestampMs: 2000 + s.t,
    })
    if (out.step) detectedSides.push(out.step)
  }
  assert.deepEqual(detectedSides, ['R', 'L', 'R', 'L'])

  // Plus d'amplitude = amplitude normalisée plus forte et plus de mètres gagnés (D93)
  const measurePeakAmp = (peakAx) => {
    const d = createHipSwayDetector()
    let amp = 0
    for (const s of [
      { t: 0, ax: peakAx },
      { t: 35, ax: peakAx },
      { t: 70, ax: peakAx },
      { t: 110, ax: 0 },
    ]) {
      const out = d.push({
        acceleration: { x: s.ax, y: 0, z: 0 },
        accelerationIncludingGravity: gNormal,
        timestampMs: 5000 + s.t,
      })
      if (out.step) amp = out.amplitude
    }
    return amp
  }
  const smallAmp = measurePeakAmp(3.4)
  const bigAmp = measurePeakAmp(8.5)
  assert.ok(bigAmp > smallAmp + 0.4, `Un grand déhanché (${bigAmp}) doit produire une amplitude nettement supérieure à un petit (${smallAmp})`)
  assert.ok(
    computeStepGain(5, true, 'pocket', bigAmp) > computeStepGain(5, true, 'pocket', smallAmp),
    'Plus d’amplitude doit faire avancer plus loin'
  )

  // Repli quand seul `accelerationIncludingGravity` est fourni (vieux Android)
  const fallbackDetector = createHipSwayDetector()
  const fbSides = []
  fallbackDetector.push({ acceleration: null, accelerationIncludingGravity: { x: 0, y: 9.81, z: 0 }, timestampMs: 100 })
  for (const s of seq) {
    const out = fallbackDetector.push({
      acceleration: null,
      accelerationIncludingGravity: { x: s.ax, y: 9.81, z: 0 },
      timestampMs: 2000 + s.t,
    })
    if (out.step) fbSides.push(out.step)
  }
  assert.deepEqual(fbSides, ['R', 'L', 'R', 'L'])

  // 6. Zéro spoil du titre du Blind Test du Grand Quiz (« Jump (For My Love) » / « Pointer Sisters »)
  for (const relPath of [
    'src/groove.ts',
    'src/app/host/groove/[id]/page.tsx',
    'src/app/groove/[id]/page.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8').toLowerCase()
    assert.ok(!src.includes('jump (for my love)'), `${relPath} ne doit pas divulgâcher Jump (For My Love)`)
    assert.ok(!src.includes('pointer sisters'), `${relPath} ne doit pas divulgâcher The Pointer Sisters`)
  }
})

test('12. Barème (D82) : une bonne réponse de plus bat toujours la vitesse, sur tous les packs actifs', async () => {
  const { computeAnswerScore, timeShareFromScore, MAX_QUESTIONS_FOR_CORRECT_FIRST } = await import(
    '../src/scoring.ts'
  )
  const { computeSoloStats } = await import('../src/soloAnalysis.ts')

  assert.equal(computeAnswerScore(false, 0, 20_000), 0)
  assert.equal(computeAnswerScore(true, 0, 20_000), 1025)
  assert.equal(computeAnswerScore(true, 20_000, 20_000), 1000)
  assert.equal(timeShareFromScore(computeAnswerScore(true, 5_000, 20_000)), 0.24)
  // Le commentaire solo recopie la formule de timeShareFromScore : elles doivent rester alignées
  const slowish = computeAnswerScore(true, 15_000, 20_000)
  assert.equal(
    computeSoloStats({ displayName: 'T', characterName: null }, [slowish]).avgTimeUsedPct,
    Math.round(timeShareFromScore(slowish) * 100)
  )

  // L'exemple de l'auteur : 11/14 au bout du chrono bat 10/14 instantanés
  const total = (correct, elapsedMs, n) =>
    Array.from({ length: n }, (_, i) => computeAnswerScore(i < correct, elapsedMs, 20_000)).reduce((a, b) => a + b, 0)
  assert.ok(total(11, 20_000, 14) > total(10, 0, 14), '11 lentes doivent battre 10 instantanées')
  assert.ok(
    total(MAX_QUESTIONS_FOR_CORRECT_FIRST, 20_000, MAX_QUESTIONS_FOR_CORRECT_FIRST) >
      total(MAX_QUESTIONS_FOR_CORRECT_FIRST - 1, 0, MAX_QUESTIONS_FOR_CORRECT_FIRST),
    'La garantie tient jusqu’à la longueur maximale annoncée'
  )

  // Aucun pack actif en base ne dépasse cette longueur
  const { data: sets, error } = await supabase
    .from('quiz_sets')
    .select('name, questions:quiz_questions(id, is_disabled)')
  assert.ifError(error)
  for (const set of sets) {
    const active = (set.questions ?? []).filter((q) => !q.is_disabled).length
    assert.ok(
      active <= MAX_QUESTIONS_FOR_CORRECT_FIRST,
      `« ${set.name} » a ${active} manches actives : au-delà de ${MAX_QUESTIONS_FOR_CORRECT_FIRST}, réduire MAX_SPEED_BONUS (src/scoring.ts)`
    )
  }
})

test('13. Quiz Lives (D83, D84) : 10 s d’écoute, manche de 1 min 10 jouée jusqu’au bout, 4 choix et une seule bonne réponse', async () => {
  const { getChoiceRevealMs, playsFullRound, getExtractDurationSec, TIME_TIL_CHOICE_REVEAL } = await import('../src/constants.ts')
  assert.equal(getChoiceRevealMs('lives'), 10_000)
  assert.equal(playsFullRound('lives'), true)
  for (const theme of ['love_actually', 'harry_potter', 'retro_2026', null, undefined]) {
    assert.equal(getChoiceRevealMs(theme), TIME_TIL_CHOICE_REVEAL, `${theme} garde 5 s de lecture`)
    assert.equal(playsFullRound(theme), false, `${theme} garde la fin anticipée`)
    assert.equal(getExtractDurationSec(theme, 30), 30, `${theme} garde l’extrait calé sur le chrono (D81)`)
  }
  const pack = JSON.parse(fs.readFileSync(path.resolve('packs/lives.json'), 'utf8'))
  assert.equal(pack.avatar_theme, 'lives')
  assert.equal(pack.questions.length, 9)
  for (const q of pack.questions) {
    assert.equal(q.choices.length, 4, q.body)
    assert.equal(q.choices.filter((c) => c.is_correct).length, 1, q.body)
    assert.match(q.video_url, /youtube\.com\/watch\?v=[\w-]{11}$/, q.body)
    // Départ à 0:02 sauf calage de l'auteur, écoute + chrono = 1 min 10, extrait sur toute la manche (I35)
    assert.ok(q.audio_start_sec >= 2, q.body)
    assert.equal(getChoiceRevealMs('lives') / 1000 + q.audio_duration_sec, 70, q.body)
    assert.equal(getExtractDurationSec('lives', q.audio_duration_sec), 70, q.body)
  }
})

test('14. Scènes musicales de films (D85) : même cadence que Lives, 4 choix et une seule bonne réponse', async () => {
  const { getChoiceRevealMs, playsFullRound, getExtractDurationSec } = await import('../src/constants.ts')
  assert.equal(getChoiceRevealMs('scenes_films'), 10_000)
  assert.equal(playsFullRound('scenes_films'), true)
  const pack = JSON.parse(fs.readFileSync(path.resolve('packs/scenes-films.json'), 'utf8'))
  assert.equal(pack.avatar_theme, 'scenes_films')
  assert.ok(pack.questions.length >= 1)
  for (const q of pack.questions) {
    assert.equal(q.choices.length, 4, q.body)
    assert.equal(q.choices.filter((c) => c.is_correct).length, 1, q.body)
    assert.match(q.video_url, /youtube\.com\/watch\?v=[\w-]{11}$/, q.body)
    // Durée propre à chaque scène, 2 min au plus, extrait sur toute la manche (I37, I38)
    const extract = getExtractDurationSec('scenes_films', q.audio_duration_sec)
    assert.ok(extract >= 45 && extract <= 120, `${q.body} : extrait de ${extract} s`)
  }
})

test('15. L’Emballage de trop (D100) : moteur Stop ou Encore, bonus Nerfs d’acier, bande son HTTP & zéro spoil Q14', async () => {
  const {
    WRAP_SEQUENCE_MARKER,
    WRAP_LAYERS,
    WRAP_GRACE_MS,
    STEEL_NERVES_BONUS,
    TOTAL_WRAP_ROUNDS,
    createInitialWrapPlayer,
    createMatchRoundPlans,
    getReflexWindowMs,
    getKarenProximityForLayer,
    applyPlayerFlee,
    resolveWrapRound,
    rankWrapPlayers,
    computeWrapTrophies,
    buildWrapChronicle,
  } = await import('../src/wrap.ts')

  assert.equal(WRAP_SEQUENCE_MARKER, -2)
  assert.equal(TOTAL_WRAP_ROUNDS, 5)
  assert.equal(WRAP_LAYERS.length, 10)

  // Option 1 (D101) : fenêtre réflexe qui se rétrécit avec la couche + radar de proximité progressif
  assert.equal(getReflexWindowMs(4), 950)
  assert.ok(getReflexWindowMs(5) < getReflexWindowMs(4))
  assert.ok(getReflexWindowMs(7) < getReflexWindowMs(5))
  assert.ok(getReflexWindowMs(9) < getReflexWindowMs(7))
  assert.equal(getKarenProximityForLayer(1, 7, 'calm'), 'far')
  assert.equal(getKarenProximityForLayer(3, 7, 'calm'), 'aisle')
  assert.equal(getKarenProximityForLayer(5, 7, 'calm'), 'near')
  assert.equal(getKarenProximityForLayer(2, 9, 'feint'), 'near')
  assert.equal(getKarenProximityForLayer(2, 9, 'spotting'), 'near')

  // Progression strictement croissante de la valeur du paquet
  for (let i = 1; i < WRAP_LAYERS.length; i++) {
    assert.ok(
      WRAP_LAYERS[i].totalPoints > WRAP_LAYERS[i - 1].totalPoints,
      'La cagnotte doit grimper à chaque couche',
    )
  }

  // Plans de 5 manches variés et valides
  const plans = createMatchRoundPlans()
  assert.equal(plans.length, 5)
  for (const plan of plans) {
    assert.ok(
      plan.bustAtLayer === null || (plan.bustAtLayer >= 3 && plan.bustAtLayer <= 10),
      `bustAtLayer hors bornes : ${plan.bustAtLayer}`,
    )
  }

  // Scénario de manche : J1 fuit tôt (étape 3), J2 fuit tard dans la grâce (étape 6), J3 se fait griller
  let p1 = createInitialWrapPlayer({ id: 'w1', nickname: '[#harry]Alan', avatar_id: 'harry' })
  let p2 = createInitialWrapPlayer({ id: 'w2', nickname: '[#rufus]Rowan', avatar_id: 'rufus' })
  let p3 = createInitialWrapPlayer({ id: 'w3', nickname: '[#karen]Emma', avatar_id: 'karen' })

  const karenAt = 20_000
  let res = applyPlayerFlee(p1, 3, 14_000, null)
  assert.equal(res.outcome, 'fled')
  p1 = res.player
  assert.equal(p1.roundScore, WRAP_LAYERS[2].totalPoints)

  // Double appui ignoré
  const dup = applyPlayerFlee(p1, 4, 15_000, null)
  assert.equal(dup.outcome, 'already_resolved')

  // Fuite dans la fenêtre de grâce réseau (karenAt + 150 ms <= 220 ms) : acceptée !
  res = applyPlayerFlee(p2, 6, karenAt + Math.min(150, WRAP_GRACE_MS - 10), karenAt)
  assert.equal(res.outcome, 'fled')
  p2 = res.player

  // Fuite trop tard (au-delà de la grâce) : refusée
  const late = applyPlayerFlee(p3, 6, karenAt + WRAP_GRACE_MS + 80, karenAt)
  assert.equal(late.outcome, 'too_late')

  // Résolution `busted` : J3 grillé (0 pt), J2 gagne le bonus Nerfs d'acier (+250)
  const resolved = resolveWrapRound([p1, p2, p3], 'busted', karenAt)
  assert.deepEqual(resolved.bustedIds, ['w3'])
  assert.deepEqual(resolved.steelNervesIds, ['w2'])
  const ranked = rankWrapPlayers(resolved.players)
  assert.equal(ranked[0].participantId, 'w2')
  assert.equal(ranked[0].totalScore, WRAP_LAYERS[5].totalPoints + STEEL_NERVES_BONUS)
  assert.equal(ranked[2].participantId, 'w3')
  assert.equal(ranked[2].totalScore, 0)
  assert.equal(ranked[2].bustedCount, 1)

  // Trophées et chronique déterministe
  const trophies = computeWrapTrophies(resolved.players)
  assert.ok(trophies.length >= 3, 'Au moins 3 trophées calculés')
  const chronicle = buildWrapChronicle(resolved.players)
  assert.ok(chronicle.includes('Rowan') && chronicle.includes('Karen'))

  // Vérification HTTP des 2 pistes audio Selfridges (Let It Snow & Sleigh Ride)
  const hostSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/app/host/wrap/[id]/page.tsx'),
    'utf8',
  )
  const audioUrls = [...hostSrc.matchAll(/https:\/\/audio-ssl\.itunes\.apple\.com\/[^\s'"]+/g)].map(
    (m) => m[0],
  )
  assert.equal(audioUrls.length, 2, '2 pistes audio iTunes attendues dans /host/wrap/[id]')
  for (const url of audioUrls) {
    const r = await fetch(url, { method: 'HEAD' })
    assert.equal(r.status, 200, `Piste audio inaccessible (${r.status}) : ${url}`)
  }

  // Zéro spoil de la question 14 du Grand Quiz (houx, roses, lavande, sapin) dans tous les fichiers du mini-jeu
  const forbidden = ['houx', 'lavande', 'sapin', 'des roses', 'une rose', 'jump (for my love)', 'pointer sisters']
  for (const relPath of [
    'src/wrap.ts',
    'src/components/SelfridgesScene.tsx',
    'src/app/host/wrap/[id]/page.tsx',
    'src/app/wrap/[id]/page.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8').toLowerCase()
    for (const word of forbidden) {
      assert.ok(
        !src.includes(word),
        `${relPath} ne doit pas mentionner « ${word} » (anti-spoil Grand Quiz)`,
      )
    }
  }
})


test('16. Jokers live (D115–D119) — pari rééquilibré, boomerang, bonus vitesse, skip et selfie', async () => {
  const {
    betScore,
    baseScore,
    inventory,
    effects,
    fastestBonus,
    hasAnyJokerAvailable,
    isJokerGame,
    jokerGameId,
  } = await import('../src/jokers.ts')
  const { isSelfieAvatarId, getAvatarById, getParticipantIdentity, encodeNicknameWithAvatar } =
    await import('../src/avatars.ts')
  const game = {id: jokerGameId(), is_training:true, play_mode:'live'}
  assert.equal(isJokerGame(game), true)
  assert.equal(isJokerGame({...game, play_mode:'solo'}), false)
  assert.equal(isJokerGame({...game, is_training:false}), false)
  assert.equal(isJokerGame({...game, id:crypto.randomUUID()}), false)
  // Pari rééquilibré (D119) : ×2 en ≤ 2 s, ×1,5 après, −500 si faux
  assert.equal(betScore(0, 100), -500)
  assert.equal(betScore(1023, 2000), 2046)
  assert.equal(betScore(1023, 2001), 1535)
  for (const ms of [500, 3000]) assert.equal(baseScore(betScore(1023, ms), 'bet'), 1023)
  assert.equal(baseScore(1024), 1024)
  assert.equal(baseScore(-500, 'bet'), -500)
  // D136 : reprise de la manche après rechargement de la manette
  const { parseRound } = await import('../src/roundResume.ts')
  const saved = JSON.stringify({ questionId: 'q1', startedAt: 1000, triedId: 'c2' })
  assert.deepEqual(parseRound(saved, 'q1', 20_000, 9000), { questionId: 'q1', startedAt: 1000, triedId: 'c2' })
  assert.equal(parseRound(saved, 'q2', 20_000, 9000), null)
  assert.equal(parseRound(saved, 'q1', 20_000, 60_000), null)
  for (const raw of [null, 'x', '{}']) assert.equal(parseRound(raw, 'q1', 20_000, 9000), null)
  const play = (participant_id, score, text_answer = null, id = participant_id) => ({ id, participant_id, score, text_answer })
  const win = [play('a',1000), play('b',0)]
  const duel = [play('a',1000,'attack:b'), play('b',1000,'shield'), play('c',0,'attack:b')]
  assert.equal(effects(duel,'a').reflected, true)
  assert.equal(effects(duel,'c').blocked, true)
  assert.equal(effects(duel,'b').blocked, false)
  assert.equal(effects([duel[0],play('b',0),duel[2]],'b').blocked, true)
  assert.equal(inventory([duel],'a').attack, false)
  assert.equal(inventory([duel],'b').shield, false)
  assert.equal(inventory([duel],'a').half, 1)
  assert.equal(inventory([[play('a',1000)]],'a').half, 1)
  assert.equal(inventory([win,win],'a').half, 2)
  assert.equal(inventory([win,win],'a').earned, false)
  const used = [play('a',0,'half'),play('b',-500,'bet')]
  assert.equal(inventory([win,used],'a').half, 1)
  assert.equal(inventory([win,used,win],'a').half, 2)
  assert.equal(inventory([win,used],'b').bet, false)

  // Bonus du plus rapide (D119, D133) : attribué au plus rapide, à jouer tout de suite (jamais conservé)
  const fastRound = [play('a', 1024, null, 'id-a'), play('b', 1010, null, 'id-b'), play('c', 0, null, 'id-c')]
  const before = { ...play('c', 500), created_at: '2026-12-21T20:01:00.123451+00:00' }
  const after = { ...play('a', 2050), created_at: '2026-12-21T20:01:00.123452+00:00' }
  const wrong = { ...play('b', 0), created_at: '2026-12-21T20:01:00+00:00' }
  assert.equal(fastestBonus([after, before, wrong]).participantId, 'c')
  assert.equal(fastestBonus([{ ...after, score: 1025 }, { ...before, score: 1025 }]).participantId, 'c')
  assert.equal(fastestBonus([before, { ...after, created_at: before.created_at }]).participantId, 'a')
  assert.equal(inventory([[after, before]], 'c').earnedSpeedBonus, fastestBonus([before, after]).bonus)
  const fb = fastestBonus(fastRound)
  assert.ok(fb && fb.participantId === 'a')
  assert.ok(['hourglass', 'banana', 'mushroom'].includes(fb.bonus))
  assert.equal(fastestBonus([play('a', 0), play('b', 0)]), null)
  const stockNow = inventory([fastRound], 'a')
  assert.equal(stockNow[fb.bonus], 1, 'Bonus vitesse disponible immédiatement')
  // Un bouclier seul (+shield) ne consomme pas le bonus immédiat
  const shieldOnlyRound = [play('a', 1024, '+shield', 'id-a'), play('b', 1010, 'attack:a', 'id-b')]
  assert.equal(inventory([shieldOnlyRound], 'a')[fb.bonus], 1, 'Un +shield seul conserve le bonus immédiat sur cette manche')
  // Jouer une autre action (ou passer) sur la manche annule le bonus immédiat
  const skippedRound = [play('a', 1024, 'pass', 'id-a'), play('b', 1010, 'pass', 'id-b')]
  assert.equal(inventory([skippedRound], 'a')[fb.bonus], 0, 'Passer abandonne le bonus immédiat')
  // Sur la manche suivante, le bonus non joué n'est plus en réserve
  const nextRoundNoWin = [play('a', 0, null, 'id-a2'), play('b', 0, null, 'id-b2')]
  const stockNext = inventory([fastRound, nextRoundNoWin], 'a')
  assert.equal(stockNext.hourglass, 0)
  assert.equal(stockNext.banana, 0)
  assert.equal(stockNext.mushroom, 0)

  // Sablier & Peau de banane + renvoi par Bouclier + détail des cibles/attaquants (D119, D133)
  const specialDuel = [
    play('a', 1020, 'hourglass:b'),
    play('b', 1010, 'banana:c+shield'),
    play('c', 1005, 'mushroom'),
  ]
  const fxA = effects(specialDuel, 'a')
  const fxB = effects(specialDuel, 'b')
  const fxC = effects(specialDuel, 'c')
  assert.equal(fxB.hourglass, false)
  assert.equal(fxB.shielded, true)
  assert.equal(fxB.incomingHits.length, 1)
  assert.equal(fxB.incomingHits[0].source.participant_id, 'a')
  assert.equal(fxB.incomingHits[0].kind, 'hourglass')
  assert.equal(fxA.hourglass, true)
  assert.equal(fxA.reboundHourglass, true)
  assert.equal(fxA.reflected, true)
  assert.equal(fxA.reflectedHits.length, 1)
  assert.equal(fxA.reflectedHits[0].target.participant_id, 'b')
  assert.equal(fxC.banana, true)
  assert.equal(fxC.reboundBanana, false)
  assert.equal(fxC.incomingHits[0].source.participant_id, 'b')
  assert.equal(fxC.mushroom, true)

  // Skip automatique si 0 joker en réserve (D119, D161)
  assert.equal(hasAnyJokerAvailable([win], ['a', 'b']), true)
  const emptyHistory = [
    [play('a', 0, 'bet'), play('b', 0, 'bet')],
    [play('a', 0, 'half'), play('b', 0, 'half')],
    [play('a', 0, 'attack:b'), play('b', 0, 'attack:a')],
  ]
  assert.equal(hasAnyJokerAvailable(emptyHistory, ['a', 'b']), false)

  // Avatar selfie (D119)
  assert.equal(isSelfieAvatarId('selfie_a1b2c3d4e5f6'), true)
  assert.equal(isSelfieAvatarId('david'), false)
  const selfieAvatar = getAvatarById('selfie_a1b2c3d4e5f6')
  assert.ok(selfieAvatar && selfieAvatar.imageUrl.endsWith('/avatars/selfies/selfie_a1b2c3d4e5f6.jpg'))
  const encoded = encodeNicknameWithAvatar('Tristan', 'selfie_a1b2c3d4e5f6')
  assert.equal(encoded, '[#selfie_a1b2c3d4e5f6]Tristan')
  const idInfo = getParticipantIdentity({ nickname: encoded, avatar_id: 'selfie_a1b2c3d4e5f6' })
  assert.equal(idInfo.displayName, 'Tristan')
  assert.equal(idInfo.characterName, null)
  assert.equal(idInfo.avatarId, 'selfie_a1b2c3d4e5f6')
})

test('17. Jokers — indices des packs sans bonne réponse ni métadonnées musicales', () => {
  const hints = JSON.parse(fs.readFileSync('src/jokerHints.json','utf8'))
  const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]+/g,' ').trim()
  for (const file of fs.readdirSync('packs').filter(f => f.endsWith('.json'))) {
    const {questions} = JSON.parse(fs.readFileSync(path.join('packs',file),'utf8'))
    for (const q of questions) {
      const hint = hints[q.body]
      if (!hint) continue // Format générique si le texte a changé
      for (const secret of [q.choices.find(c => c.is_correct)?.body, q.reveal_artist, q.reveal_title]) {
        if (!secret || !normalize(secret)) continue
        assert.ok(!(' ' + normalize(hint) + ' ').includes(' ' + normalize(secret) + ' '), file + ' — ' + hint)
      }
    }
  }
})

test('18. Fusée 5 s, leader et bouclier indépendant (D118, D161)', async () => {
  const { BLOCK_MS, leaderOf, inventory, effects } = await import('../src/jokers.ts')
  assert.equal(BLOCK_MS, 5000)
  const round = ['a','b','c','d','e'].map((participant_id,i) => ({
    id: String(5-i), participant_id, score: 1020-i, text_answer:null,
  }))
  assert.equal(leaderOf([round]), 'a')
  assert.equal(leaderOf([round, [...round].reverse()]), 'a')
  const shots = round.map((p,i) => ({...p,text_answer:['half+shield','bet+shield','attack:a','attack:e','pass'][i]}))
  assert.equal(effects(shots,'a').action,'half')
  assert.equal(effects(shots,'a').blockMs,0)
  assert.equal(effects(shots,'b').action,'bet')
  assert.equal(effects(shots,'b').blockMs,0)
  assert.equal(inventory([shots],'a').shield,false)
  assert.equal(inventory([shots],'a').half,0)
  assert.equal(inventory([shots],'b').bet,false)
  assert.equal(effects(shots,'c').blockMs,5000)
  assert.equal(effects(shots,'c').reflected,true)
  assert.equal(effects(shots,'d').blockMs,0)
  assert.equal(effects(shots,'e').blockMs,5000)
  assert.equal(effects(shots,'e').reflected,false)
})

test('Blind test · catalogue, niveaux, historique et extraits indisponibles', async () => {
  const { defaults, drawMix, validSettings, levels, families, musicHint } = await import('../src/blind/mix.ts')
  const catalog = JSON.parse(fs.readFileSync('src/blind/catalog.json', 'utf8'))
  assert.ok(catalog.length >= 2000 && catalog.length <= 3500, 'Catalogue resserré autour des playlists (~90–100 artistes)')
  assert.equal(new Set(catalog.map(t => t.audio)).size, catalog.length)
  assert.equal(new Set(catalog.map(t => t.id)).size, catalog.length)
  for (const t of catalog) {
    assert.ok(t.audio.startsWith('https://audio-ssl.itunes.apple.com/'))
    assert.match(t.cover, /^https:\/\/is\d+-ssl\.mzstatic\.com\/.*600x600bb/)
    assert.ok(!['Take Five', 'Feeling Good', 'Don’t Stop Believin’'].includes(t.title))
    assert.ok(t.family !== 'all' && families[t.family])
    assert.match(musicHint(t), /années \d{4}$/)
  }
  for (const change of [{ count: 31 }, { count: 1.5 }, { family: 'constructor' }, { seconds: 0 }, { scoring: 'oral', jokers: true }]) {
    assert.equal(validSettings({ ...defaults, ...change }), false)
  }
  const foldArtist = (s) => s.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')
  for (const level of Object.keys(levels)) {
    for (const family of Object.keys(families)) {
      const pool = family === 'all' ? catalog : catalog.filter(t => t.family === family)
      const eligibleArtists = new Set(pool.map(t => foldArtist(t.artist))).size
      const count = family === 'all' ? 30 : Math.min(30, eligibleArtists - 1)
      const settings = { ...defaults, count, level, family }
      const recent = []
      for (let i = 0; i < 2; i++) {
        let failed
        const mix = await drawMix(catalog, settings, recent, async t => {
          if (!failed) failed = t.id
          return failed !== t.id
        })
        assert.equal(mix.length, count)
        assert.equal(new Set(mix.map(m => m.song.artist)).size, count)
        assert.equal(new Set(mix.map(m => m.song.title)).size, count)
        for (const { song, choices } of mix) {
          assert.ok(!recent.includes(song.id) && song.id !== failed)
          assert.ok(family === 'all' || family === song.family)
          assert.equal(new Set(choices.map(c => c.body)).size, 4)
          assert.equal(choices.length, 4)
          assert.deepEqual(choices.filter(c => c.is_correct).map(c => c.body),
            [level === 'easy' ? song.artist : song.title])
          if (level === 'hard') {
            for (const c of choices) assert.ok(catalog.some(t => t.artist === song.artist && t.title === c.body))
          }
          recent.push(song.id)
        }
      }
    }
  }
  await assert.rejects(() => drawMix(catalog, defaults, [], async () => false))
})

test('Blind test · un seul 50/50 en Winner takes all, barème Joker conservé', async () => {
  const { inventory, betScore } = await import('../src/jokers.ts')
  const history = [[{ id: 'a', participant_id: 'a', score: 1000 }, { id: 'b', participant_id: 'b', score: 0 }]]
  assert.equal(inventory(history, 'a', true).half, 1)
  assert.equal(inventory(history, 'a').half, 2)
  assert.equal(betScore(1000, 1000), 2000)
  assert.equal(betScore(1000, 3000), 1500)
})

test('Podium · figures par place, pancartes, photo-finish, palettes, remontée et égalité orale (D130, D131, D163)', async () => {
  const { optionsFor, signsFor, signLabelFor, reactions, photoFinishGap, swings } = await import('../src/celebrations.ts')
  const keys = rank => optionsFor(rank, true).map(([key]) => key)
  assert.ok(keys(1).includes('champagne'))
  assert.ok(keys(1).includes('shades'))
  assert.ok(!optionsFor(1, false).some(([key]) => key === 'champagne'))
  assert.ok(optionsFor(1, false).some(([key]) => key === 'shades'))
  assert.ok(keys(2).includes('umbrella'))
  assert.ok(keys(2).includes('heist'))
  assert.ok(keys(3).includes('rocket'))
  assert.ok(keys(3).includes('ladder'))
  assert.deepEqual(keys(15), ['clap', 'hearts', 'pie'])
  // Pancartes pré-écrites par rang (zéro saisie libre, validation stricte par place)
  assert.ok(signsFor(1).some(([key]) => key === 'ez'))
  assert.equal(signLabelFor(1, 'ez'), 'Trop facile 😎')
  assert.equal(signLabelFor(2, 'ez'), null)
  assert.equal(signLabelFor(2, 'rigged'), 'C’était truqué !')
  assert.equal(signLabelFor(3, 'podium'), 'L’essentiel c’est le podium')
  assert.equal(signLabelFor(12, 'refund'), 'Remboursez !')
  // Réactions enrichies
  const reactionKeys = reactions.map(([key]) => key)
  assert.ok(reactionKeys.includes('clap') && reactionKeys.includes('horn') && reactionKeys.includes('pie'))
  // Photo-finish & égalité
  assert.deepEqual(photoFinishGap([{ rank: 1, score: 1050 }, { rank: 2, score: 1000 }]), { kind: 'close', gap: 50 })
  assert.deepEqual(photoFinishGap([{ rank: 1, score: 1000 }, { rank: 2, score: 1000 }]), { kind: 'tie', gap: 0 })
  assert.equal(photoFinishGap([{ rank: 1, score: 1500 }, { rank: 2, score: 1000 }]), null)
  assert.equal(photoFinishGap([{ rank: 1, score: 0 }, { rank: 2, score: 0 }]), null)
  // Chaque thème de src/themes.ts dispose d'une palette de scène dédiée dans PODIUM_PALETTES
  const themesSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/themes.ts'), 'utf8')
  const themeBlock = themesSrc.match(/const THEMES: Record<string, UniverseTheme> = \{([\s\S]*?)\n\}/)?.[1] ?? ''
  const paletteBlock = themesSrc.match(/const PODIUM_PALETTES: Record<string, PodiumPalette> = \{([\s\S]*?)\n\}/)?.[1] ?? ''
  const themeIds = [...themeBlock.matchAll(/^\s{2}([a-z0-9_]+):/gm)].map(m => m[1])
  const paletteIds = new Set([...paletteBlock.matchAll(/^\s{2}([a-z0-9_]+):/gm)].map(m => m[1]))
  assert.ok(themeIds.length >= 18, `Au moins 18 thèmes attendus (${themeIds.length})`)
  for (const id of themeIds) {
    assert.ok(paletteIds.has(id), `Palette de podium manquante dans src/themes.ts pour l'univers « ${id} »`)
  }
  const rows = [
    { id: 'a', score: 2000, earned: 1000 },
    { id: 'b', score: 1500, earned: 0 },
    { id: 'c', score: 1200, earned: -500 },
  ]
  const { up, down } = swings(rows)
  assert.equal(up.delta, 2)
  assert.equal(down.delta, -2)
  const oral = swings([{ id: 'a', score: 1000, earned: 1000 }, { id: 'b', score: 1000, earned: 0 }], true)
  assert.equal(oral.up.delta, 1)
  assert.equal(oral.down, undefined)
})

test('Bots · délais, reconnaissance, priorités et stock de Jokers', async () => {
  const { decision, botPick, botAction } = await import('../src/bots.ts')
  const casual = decision('casual', { pick: 1, delay: -50, certainty: 1, tactic: 'half' })
  const pro = decision('competitive', { delay: 50000, tactic: 'attack' })
  assert.equal(casual.delay, 2900)
  assert.equal(casual.certainty, 0.7)
  assert.equal(pro.delay, 3900)
  const options = [{ is_correct: true }, { is_correct: false }]
  assert.equal(botPick(casual, options, false, () => 0), options[1])
  assert.equal(botPick(casual, options, true, () => 0), options[0])
  assert.equal(botPick(casual, options, true, () => 0.99), options[1])
  const stock = { attack: true, half: 1 }
  assert.equal(botAction(casual, stock, 'bob'), 'half')
  assert.equal(botAction(pro, stock, 'bob'), 'attack:bob')
  assert.equal(botAction(pro, {}, 'bob'), 'pass')
  assert.equal(botAction(pro, { banana: 1 }, 'bob'), 'banana:bob')
})

test('Blind test oral · droits, rebond, score unique, remise à zéro et podium', async () => {
  const { initialOral, moveOral } = await import('../src/blind/oral.ts')
  let state = initialOral(2)
  const act = (me, action, name) => {
    state = moveOral(state, me, action, name)
    assert.ok(state)
  }
  act('r', 'referee', 'Arbitre')
  assert.equal(moveOral(state, 'r', 'start'), null)
  assert.equal(moveOral(state, 'x', 'referee', 'Autre'), null)
  act('a', 'join', 'Ana')
  act('b', 'join', 'Bob')
  act('b', 'leave')
  assert.equal(moveOral(state, 'b', 'leave'), null)
  act('b', 'join', 'Bob')
  assert.equal(moveOral(state, 'a', 'start'), null)
  act('r', 'start')
  assert.equal(moveOral(state, 'r', 'buzz'), null)
  act('b', 'buzz')
  assert.equal(moveOral(state, 'a', 'buzz'), null)
  assert.equal(moveOral(state, 'b', 'accept'), null)
  act('r', 'refuse')
  assert.equal(moveOral(state, 'b', 'buzz'), null)
  act('a', 'buzz')
  act('r', 'accept')
  assert.equal(moveOral(state, 'r', 'accept'), null)
  assert.deepEqual(state.players.map(p => p.score), [1000, 0])
  act('r', 'next')
  act('b', 'buzz')
  act('r', 'refuse')
  act('a', 'buzz')
  act('r', 'refuse')
  assert.equal(state.phase, 'reveal')
  act('r', 'next')
  assert.equal(state.phase, 'result')
  assert.deepEqual(state.players.map(p => p.score), [1000, 0])
})

test('Sécurité (D137, D138) · le navigateur n’écrit jamais avec la clé publique', () => {
  const files = fs.readdirSync('src', { recursive: true })
    .map((f) => path.join('src', String(f)))
    .filter((f) => /\.tsx?$/.test(f) && !f.startsWith(path.join('src', 'app', 'api')))
  for (const file of files) {
    const writes = fs.readFileSync(file, 'utf8')
      .match(/supabase\s*\.from\(['"]quiz_\w+['"]\)\s*\.(?:insert|update|upsert|delete)\(/g)
    assert.equal(writes, null, file + ' : passer par le serveur ou studioDb()')
  }
  for (const route of ['host-auth', 'solo-auth'])
    assert.doesNotMatch(fs.readFileSync(`src/app/api/${route}/route.ts`, 'utf8'), /DEFAULT_HOST_PASSWORD/)
  for (const name of ['20261222120000_quiz_anon_rights', '20261222180000_quiz_server_scoring']) {
    const sql = fs.readFileSync(`supabase/migrations/${name}.sql`, 'utf8')
    const tables = [...sql.matchAll(/public\.(\w+)/g)].map((m) => m[1])
    assert.ok(tables.length > 0 && tables.every((t) => t.startsWith('quiz_')), 'tables DraftMaster intouchées')
  }
})

test('Temps de réponse (D138) · le serveur relève un temps impossible, jamais un temps honnête', () => {
  // Formule de src/liveAnswers.ts, dont les imports sans extension ne se chargent pas ici
  const source = fs.readFileSync('src/liveAnswers.ts', 'utf8')
  const tolerance = Number(source.match(/CLOCK_TOLERANCE_MS = (\d+)/)[1])
  const body = source.match(/export function boundedElapsed[^{]+\{([\s\S]*?)\n\}/)[1]
  const bounded = new Function('claimed', 'since', 'CLOCK_TOLERANCE_MS', body)
  assert.equal(bounded(4000, 5200, tolerance), 4000, 'affichage un peu en retard : temps du téléphone')
  assert.equal(bounded(0, 20_000, tolerance), 20_000 - tolerance, 'instantané annoncé après 20 s : relevé')
  assert.equal(bounded(-5000, null, tolerance), 0, 'temps négatif ramené à 0')
  assert.equal(bounded(7000, null, tolerance), 7000, 'solo : temps de l’écran')
})

test('Tri et favoris du Studio (D165) · favoris en premier, chronologique et alphabétique sans emojis de tête', async () => {
  const {
    normalizePackTitleForSort,
    sortQuizSets,
    isPackSortMode,
  } = await import('../src/packSort.ts')

  assert.equal(normalizePackTitleForSort('🔮 Quiz 2027 — Ce qui nous attend'), 'Quiz 2027 — Ce qui nous attend')
  assert.equal(normalizePackTitleForSort('🗓️ Rétro 2020–2025'), 'Rétro 2020–2025')
  assert.equal(normalizePackTitleForSort('Rétro 2026'), 'Rétro 2026')
  assert.equal(isPackSortMode('alpha_asc'), true)
  assert.equal(isPackSortMode('invalid'), false)

  const sample = [
    { id: '1', name: 'Rétro 2026', created_at: '2026-10-24T20:00:00Z' },
    { id: '2', name: '🔮 Quiz 2027', created_at: '2026-12-24T13:00:00Z' },
    { id: '3', name: 'Années 2000', created_at: '2026-12-20T14:00:00Z' },
    { id: '4', name: 'Années 90', created_at: '2026-12-20T13:00:00Z' },
    { id: '5', name: '🗓️ Rétro 2020–2025', created_at: '2026-12-31T14:00:00Z' },
  ]

  // Chronologique décroissant sans favoris
  assert.deepEqual(
    sortQuizSets(sample, 'chrono_desc', new Set()).map((s) => s.id),
    ['5', '2', '3', '4', '1']
  )

  // Chronologique croissant sans favoris
  assert.deepEqual(
    sortQuizSets(sample, 'chrono_asc', new Set()).map((s) => s.id),
    ['1', '4', '3', '2', '5']
  )

  // Alphabétique croissant (numérique : 90 avant 2000, emojis ignorés : Quiz avant Rétro)
  assert.deepEqual(
    sortQuizSets(sample, 'alpha_asc', new Set()).map((s) => s.id),
    ['4', '3', '2', '5', '1']
  )

  // Alphabétique décroissant
  assert.deepEqual(
    sortQuizSets(sample, 'alpha_desc', new Set()).map((s) => s.id),
    ['1', '5', '2', '3', '4']
  )

  // Favoris toujours en premier, triés entre eux selon le critère actif
  const favs = new Set(['1', '2'])
  assert.deepEqual(
    sortQuizSets(sample, 'chrono_desc', favs).map((s) => s.id),
    ['2', '1', '5', '3', '4']
  )
  assert.deepEqual(
    sortQuizSets(sample, 'alpha_asc', favs).map((s) => s.id),
    ['2', '1', '4', '3', '5']
  )
  assert.deepEqual(
    sortQuizSets(sample, 'alpha_desc', favs).map((s) => s.id),
    ['1', '2', '5', '3', '4']
  )
})
