import test from 'node:test'
import assert from 'node:assert/strict'
import { spacing } from '../src/game.js'
import { dailyBattle, score } from '../src/daily.js'
import { duelHash, readDuel, standing, verdict } from '../src/duel.js'

const eve = new Date(2026, 11, 31)
const tomorrow = new Date(2027, 0, 1)

test('a shared run keeps exact scores before each draft and the final defeat', () => {
  const run = dailyBattle(eve)
  const expected = []
  for (let wave = 1; wave <= 5; wave++) {
    run.health = 1
    run.x = run.attackSide * spacing
    run.fire()
    assert.equal(run.status, 'clear')
    expected.push(score(run))
    run.advance(1)
    if (run.status === 'draft') run.choose(run.choices[0])
  }
  run.hurt(999)
  const hash = duelHash(run)
  assert.match(hash, /^#d1-20261231-[0-9a-z]{10}-\d{4}$/)
  for (const now of [eve, tomorrow]) {
    const duel = readDuel(hash, now)
    assert.equal(duel.date.getTime(), eve.getTime())
    assert.deepEqual(duel.splits, expected)
    assert.equal(duel.points, score(run))
    assert.equal(dailyBattle(duel.date).daily.name, 'Silvesterfeuer')
  }
})

test('an immediate loss has no splits and can be challenged', () => {
  const run = dailyBattle(eve)
  run.hurt(999)
  assert.deepEqual(readDuel(duelHash(run), eve), { date: eve, splits: [], points: 90 })
})

test('invalid, obsolete, expired and future links fall back to home', () => {
  for (const hash of [
    '', '#d0-20261231--0090', '#d1-20261231--0090<script>', '#d1-20261231--0090%20',
    '#d1-20261231-xx-1234', '#d1-20261231-3-1234', '#d1-20261231-343434343434-1000',
    '#d1-20261231--123', '#d1-20261232--0090', '#d1-20261229--0090', '#d1-20270101--0090',
  ]) assert.equal(readDuel(hash, eve), null, hash)
})

test('standings compare matching waves even when the final score is higher', () => {
  const run = dailyBattle(eve)
  run.daily.duel = { splits: [1200, 2500], points: 2600 }
  run.daily.splits.push(1240)
  assert.equal(standing(run), 'W1 · 40 vorn')
  run.daily.splits.push(2410)
  assert.equal(standing(run), 'W2 · 90 hinten')
  run.daily.splits[1] = 2500
  assert.equal(standing(run), 'W2 · Gleichstand')
  run.daily.splits.push(3500)
  assert.equal(standing(run), 'W3 · 900 vorn')
})

test('the duel result depends on points, including a draw', () => {
  assert.equal(verdict(5460, 1767), 'Duell gewonnen!')
  assert.equal(verdict(510, 5460), 'Duell verloren')
  assert.equal(verdict(1767, 1767), 'Gleichstand')
})
