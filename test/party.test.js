import test from 'node:test'
import assert from 'node:assert/strict'
import { Party } from '../src/party.js'
import { standing } from '../src/duel.js'

const eve = new Date(2026, 11, 31, 23, 59)
const names = ['Pico', 'Zora', 'Flux']
const reload = (party) => Party.restore(JSON.stringify(party))

test('one turn each, chasing the best completed run instead of the previous one', () => {
  const party = new Party(names, eve)
  assert.equal(party.next, 'Pico')
  assert.equal(standing(party.run()), '')
  party.finish(1400, [1200])
  assert.equal(party.next, 'Zora')
  party.finish(90, [])
  assert.equal(party.next, 'Flux')
  assert.equal(standing(party.run()), 'Ziel W1 · 1.200')
  party.finish(800, [])
  assert.equal(reload(party).done, true)
  assert.deepEqual(party.rematch().names, ['Zora', 'Flux', 'Pico'])
})

test('equal scores share a place and skip the next rank', () => {
  const party = new Party(names, eve)
  for (const points of [300, 90, 300]) party.finish(points, [])
  assert.deepEqual(party.ranking.map(({ name, rank }) => [name, rank]), [
    ['Pico', 1], ['Flux', 1], ['Zora', 3],
  ])
})

test('early podium only counts completed turns but a rematch includes everyone', () => {
  const party = new Party(names, eve)
  party.finish(800, [])
  party.finish(90, [])
  party.end()
  const restored = reload(party)
  assert.equal(restored.done, true)
  assert.equal(restored.ranking.length, 2)
  assert.deepEqual(restored.rematch().names, ['Zora', 'Pico', 'Flux'])
})

test('reload during play repeats only the unfinished turn, even after New Year', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: eve })
  const party = new Party(names)
  const first = party.run()
  party.finish(420, [])
  party.run().advance(0.1)
  t.mock.timers.tick(120000)
  const restored = reload(party)
  assert.equal(restored.next, 'Zora')
  const run = restored.run()
  assert.equal(run.daily.day, 20261231)
  assert.equal(run.daily.name, 'Silvesterfeuer')
  assert.deepEqual(run.daily.offers, first.daily.offers)
  assert.equal(run.daily.duel.points, 420)
  assert.equal(restored.rematch().run().daily.day, 20270101)
})

test('incomplete local saves cannot block startup or open an empty podium', () => {
  const valid = new Party(names, eve)
  for (const data of [
    {}, { ...valid, names: [] }, { ...valid, day: 20260231 }, { ...valid, done: true },
    { ...valid, results: [null] }, { ...valid, results: [{ points: 90 }] },
  ]) assert.equal(reload(data), null)
})
