import test from 'node:test'
import assert from 'node:assert/strict'
import { allSubjects, defaults, maximum, perSubject, validSettings, validRecent } from '../src/quizMix/settings.ts'
import { draw } from '../src/app/api/quiz-mix/draw.ts'
import { culture } from '../src/app/api/quiz-mix/culture.ts'
import { puzzles } from '../src/app/api/quiz-mix/logic.ts'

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
  for (const level of ['easy', 'hard']) {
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
  for (const bad of [{ kind: 'blind_mix' }, { level: 'normal' }, { level: '__proto__' },
    { topics: ['history','history'] }, { topics: [] }, { topics: ['other'] },
    { topics: ['sport'], count: 13 }, { count: 1 }, { count: 31 }, { count: 2.5 },
    { seconds: '20' }, { jokers: 1 }, { kind: 'logic_mix' }]) {
    assert.ok(!validSettings({ ...base, ...bad }))
  }
  for (const invalid of [null, 42, [42], ['a'.repeat(41)], Array(257).fill('a')]) assert.ok(!validRecent(invalid))
})
