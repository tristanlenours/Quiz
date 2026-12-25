import test from 'node:test'
import assert from 'node:assert/strict'
import { allSubjects, defaults, maximum, perSubject, validSettings, validRecent } from '../src/quizMix/settings.ts'
import { animals, ask, buildScene, colors, drawScenes, levels as views, placeIds, readRef, steps } from '../src/observation/scene.ts'
import { getChoiceRevealMs, sceneLeadMs, SCENE_CLOSE_MS, SCENE_INTRO_MS } from '../src/constants.ts'
import { draw } from '../src/app/api/quiz-mix/draw.ts'
import { culture } from '../src/app/api/quiz-mix/culture.ts'
import { puzzles } from '../src/app/api/quiz-mix/logic.ts'
import { computeDuelSummary, DEFI_MAX_PLAYERS, defiGameId, isDefiGame, roundOutcome } from '../src/defi.ts'
import { isJokerGame } from '../src/jokers.ts'

function deal(settings, recent = []) {
  assert.ok(validSettings(settings))
  const rounds = draw(settings, recent, culture, puzzles)
  assert.equal(rounds.length, settings.count)
  assert.equal(new Set(rounds.map(q => q.id)).size, rounds.length)
  assert.equal(new Set(rounds.map(q => q.body)).size, rounds.length)
  for (const q of rounds) {
    assert.equal(q.choices.length, 4)
    assert.equal(q.choices.filter(c => c.is_correct).length, 1)
    assert.equal(new Set(q.choices.map(c => c.body.trim().toLowerCase())).size, 4)
    assert.ok(q.choices.every(c => c.body.trim()))
  }
  return rounds
}

test('D141 · banque, niveau, historique et équilibrage de chaque sélection', () => {
  const bodies = new Set()
  for (const level of ['normal', 'hard']) {
    for (const topic of allSubjects) {
      assert.equal(culture[level][topic].length, perSubject)
      for (const [body] of culture[level][topic]) {
        assert.ok(!bodies.has(body) && body.trim(), body)
        bodies.add(body)
      }
      const settings = { ...defaults('culture_mix'), level, topics: [topic], count: perSubject / 2 }
      const recent = deal(settings).map(q => q.id)
      assert.ok(deal(settings, recent).every(q => !recent.includes(q.id)))
    }
    for (let mask = 1; mask < 2 ** allSubjects.length; mask++) {
      const topics = allSubjects.filter((_, i) => mask & (1 << i))
      const settings = { ...defaults('culture_mix'), topics, level }
      for (let count = 2; count <= maximum(settings); count++) {
        const rounds = deal({ ...settings, count })
        const sizes = topics.map(t => rounds.filter(q => q.topic === t).length)
        assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1)
        for (const [i, q] of rounds.entries()) {
          assert.ok(topics.includes(q.topic))
          assert.ok(culture[level][q.topic].some(([body, answer]) => body === q.body && answer === q.choices.find(c => c.is_correct).body))
          if (i && topics.length > 1) assert.notEqual(rounds[i-1].topic, q.topic)
        }
      }
    }
  }
  assert.equal(bodies.size, 144)
})

test('D142 · paliers croissants, explications et variantes sans doublons', t => {
  const settings = defaults('logic_mix')
  const ids = deal(settings).map(q => q.id)
  assert.ok(deal(settings, ids).every(q => !ids.includes(q.id)))
  for (let count = 2; count <= 30; count++) {
    const rounds = deal({ ...settings, count })
    assert.equal(rounds[0].topic, 1)
    assert.equal(rounds.at(-1).topic, 5)
    assert.equal(new Set(rounds.map(q => q.topic)).size, Math.min(5, count))
    assert.ok(rounds.every((q,i) => q.explanation && (!i || q.topic >= rounds[i-1].topic)))
  }
  for (const value of [0, 0.26, 0.4, 0.51, 0.7, 0.99]) {
    const rand = t.mock.method(Math, 'random', () => value)
    const rounds = deal({ ...settings, count: 30 })
    const letter = rounds.find(q => q.body.startsWith('Combien de A'))
    const word = letter.body.split('« ')[1].split(' »')[0]
    assert.equal(+letter.choices[0].body, word.match(/A/g).length)
    rand.mock.restore()
  }
})

test('D143 · refuser les paramètres incohérents avant la création', () => {
  const base = defaults('culture_mix')
  for (const bad of [{ kind: 'blind_mix' }, { level: 'easy' }, { level: '__proto__' },
    { topics: ['history','history'] }, { topics: [] }, { topics: ['other'] },
    { topics: ['sport'], count: 13 }, { count: 1 }, { count: 31 }, { count: 2.5 },
    { seconds: '20' }, { jokers: 1 }, { kind: 'logic_mix' }]) {
    assert.ok(!validSettings({ ...base, ...bad }))
  }
  for (const invalid of [null, 42, [42], ['a'.repeat(41)], Array(257).fill('a')]) assert.ok(!validRecent(invalid))
})

test('D149 · scènes : corrigé unique, dessin et question déduits de la même référence', () => {
  const seen = new Set()
  for (const level of ['easy', 'hard']) {
    const { cast, view } = views[level]
    for (let game = 0; game < 400; game++) {
      const scenes = 1 + game % placeIds.length
      const rounds = drawScenes(scenes, level, [])
      assert.equal(rounds.length, scenes * 3)
      assert.equal(new Set(rounds.map(r => r.id)).size, scenes, 'un lieu différent par scène')
      for (const [i, r] of rounds.entries()) {
        const ref = readRef(r.ref)
        assert.ok(ref, r.ref)
        assert.equal(ref.step, i % 3)
        assert.deepEqual(ask(ref), { body: r.body, choices: r.choices, caption: r.caption,
          ...(r.actor === undefined ? {} : { actor: r.actor }), ...(r.absent ? { absent: r.absent } : {}) })
        assert.equal(r.choices.length, 4, r.body)
        assert.equal(new Set(r.choices.map(c => c.body)).size, 4, r.body)
        assert.equal(r.choices.filter(c => c.is_correct).length, 1, r.body)
        assert.ok(r.body.trim() && r.caption.trim())
        assert.ok(steps[ref.step].kinds.includes(ref.kind))
        seen.add(ref.kind)

        // Le corrigé doit correspondre à ce que la TV dessine
        const scene = buildScene(ref)
        const answer = r.choices.find(c => c.is_correct).body
        assert.equal(scene.cast.length, cast)
        for (const field of ['animal', 'sweater', 'hat', 'held']) {
          assert.equal(new Set(scene.cast.map(a => a[field])).size, cast, field)
        }
        assert.equal(new Set(scene.spots).size, scene.count)
        const me = scene.cast[ref.subject]
        if (ref.kind === 'count') assert.equal(+answer, scene.count)
        if (ref.kind === 'decor') assert.ok(answer.endsWith(colors[scene.decor].label))
        if (ref.kind === 'sweater') assert.ok(answer.endsWith(colors[me.sweater].label))
        if (ref.kind === 'left') assert.ok(answer.endsWith(animals[scene.cast[0].animal].label))
        if (ref.kind === 'absent') assert.ok(!scene.cast.some(a => answer.endsWith(animals[a.animal].label)))
        if (['flip', 'sleep', 'tongue'].includes(ref.kind)) assert.equal(scene.cast[r.actor].quirk, ref.kind)

        // Le personnage montré à la 2e révélation n'est jamais le sujet de la 3e question
        if (ref.step === 2 && ['sweater', 'hat', 'holder'].includes(ref.kind)) {
          assert.notEqual(ref.subject, rounds[i - 1].actor)
        }
        const lead = ref.step === 0 ? SCENE_INTRO_MS + view * 1000 + SCENE_CLOSE_MS : 0
        assert.equal(sceneLeadMs(r.ref), lead)
        assert.equal(getChoiceRevealMs('observe_mix', r.ref), lead + 5000)
      }
    }
  }
  assert.equal(seen.size, steps.flatMap(s => s.kinds).length, 'tous les types de questions sortent')
  const recent = drawScenes(3, 'easy', []).map(r => r.id)
  assert.ok(drawScenes(3, 'easy', recent).every(r => !recent.includes(r.id)), 'lieux inédits d’abord')
})

test('D149 · réglages et références refusés, autres univers sans délai ajouté', () => {
  const base = defaults('observe_mix')
  assert.ok(validSettings(base))
  assert.equal(maximum(base), 18)
  for (const bad of [{ count: 4 }, { count: 21 }, { level: 'toString' }, { topics: ['sport'] }, { seconds: 10 }]) {
    assert.ok(!validSettings({ ...base, ...bad }))
  }
  for (const ref of [null, '', 'https://exemple.fr/pochette.jpg', 'scene:1.toString.4.gag.0:0:15',
    'scene:1.beach.4.sweater.0:0:15', 'scene:1.beach.9.gag.0:0:15', 'scene:1.beach.4.gag.7:0:15']) assert.equal(readRef(ref), null)
  for (const cover of [null, undefined, 'https://exemple.fr/600x600bb.jpg']) assert.equal(sceneLeadMs(cover), 0)
})

test('D151 · Mode Défi 1v1 : identifiant UUID v8 isolé des Jokers et résumé de duel', () => {
  const id = defiGameId()
  assert.equal(id[14], '8')
  assert.equal(DEFI_MAX_PLAYERS, 2)
  const defiGame = { id, is_training: true, play_mode: 'solo' }
  assert.ok(isDefiGame(defiGame))
  assert.ok(!isJokerGame(defiGame))
  assert.ok(!isDefiGame({ id, is_training: true, play_mode: 'live' }))
  assert.ok(!isDefiGame({ id, is_training: false, play_mode: 'solo' }))
  assert.ok(!isDefiGame({ id: crypto.randomUUID(), is_training: true, play_mode: 'solo' }))

  const winSummary = computeDuelSummary(
    ['p1', 'p2'],
    [
      { participant_id: 'p1', question_id: 'q1', choice_id: 'c1', score: 1020 },
      { participant_id: 'p2', question_id: 'q1', choice_id: 'c2', score: 0 },
      { participant_id: 'p1', question_id: 'q2', choice_id: 'c3', score: 1010 },
      { participant_id: 'p2', question_id: 'q2', choice_id: 'c3', score: 1015 },
    ],
    ['q1', 'q2']
  )
  assert.equal(winSummary.winnerId, 'p1')
  assert.equal(winSummary.margin, 1015)
  assert.equal(winSummary.players[0].correctCount, 2)
  assert.equal(winSummary.players[1].correctCount, 1)

  const tieSummary = computeDuelSummary(
    ['p1', 'p2'],
    [
      { participant_id: 'p1', question_id: 'q1', choice_id: 'c1', score: 1010 },
      { participant_id: 'p2', question_id: 'q1', choice_id: 'c1', score: 1010 },
    ],
    ['q1']
  )
  assert.equal(tieSummary.winnerId, null)
  assert.equal(tieSummary.margin, 0)
  assert.equal(roundOutcome(1020, 1010), 'win')
  assert.equal(roundOutcome(0, 1010), 'lose')
  assert.equal(roundOutcome(1010, 1010), 'tie')
})
