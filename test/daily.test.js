import test from 'node:test'
import assert from 'node:assert/strict'
import { newProfile, spacing } from '../src/game.js'
import { dailyBattle, dailyRecord, dayKey, resultText, score } from '../src/daily.js'

process.env.TZ = 'Europe/Berlin'
const today = new Date(2026, 11, 30)
const eve = new Date(2026, 11, 31)

test('local midnight changes the challenge, even on short and long days', () => {
  for (const [month, day, hours] of [
    [2, 29, 23],
    [9, 25, 25],
  ]) {
    const start = new Date(2026, month, day)
    const next = new Date(2026, month, day + 1)
    assert.equal(next - start, hours * 3600000)
    assert.equal(dayKey(start), dayKey(new Date(+next - 1)))
    assert.notEqual(dayKey(start), dayKey(next))
  }
  assert.equal(dayKey(eve), 20261231)
  assert.notEqual(dayKey(eve), dayKey(new Date(2027, 0, 1)))
})

// Force the last hit so even a poor route reveals all six encounters.
function route(date, side, fps, choice) {
  const game = dailyBattle(date)
  const waves = [],
    offers = []
  for (let wave = 1; wave <= 6; wave++) {
    assert.equal(game.wave, wave)
    waves.push([
      game.attackSide,
      game.lootSide,
      game.variant,
      game.maxHealth,
      game.attack,
      game.multiplier,
      structuredClone(game.tiles),
    ])
    game.target = game[side] * spacing
    for (let frame = 0; frame < fps * (choice ? 5 : 2); frame++) game.advance(1 / fps)
    game.health = 1
    game.x = game.attackSide * spacing
    game.fire()
    while (game.status === 'clear') game.advance(1 / fps)
    if (game.status === 'draft') {
      offers.push(game.choices)
      game.choose(game.choices[choice])
    }
  }
  assert.equal(game.status, 'won')
  assert.equal(game.money, 0)
  assert.equal(new Set(offers.flat()).size, 9)
  assert.ok(!offers.flat().includes('harvest'))
  return { kit: game.kit, zone: game.zone, waves, offers }
}

test('frame rate, bridge charges, gates, attacks and perk choices cannot reroll the day', () => {
  const first = route(today, 'lootSide', 30, 0)
  assert.deepEqual(route(today, 'bridgeSide', 120, 2), first)
  const next = route(eve, 'lootSide', 30, 0)
  assert.notDeepEqual(next.waves, first.waves)
  assert.notDeepEqual(next.offers, first.offers)
})

test('the daily rule does not follow a fixed four-day rotation', () => {
  const rules = Array.from({ length: 28 }, (_, i) => dailyBattle(new Date(2026, 11, i + 1)).daily.rule)
  assert.ok(rules.some((rule, i) => i >= 4 && rule !== rules[i - 4]))
})

test('fixed equipment and no campaign rewards on defeat', () => {
  const events = []
  const game = dailyBattle(eve, (event) => events.push(event))
  assert.equal(game.team, 9)
  assert.equal(game.power, 1)
  assert.equal(game.interval, 0.165)
  assert.ok(game.has('crit'))
  game.earn(100)
  game.hurt(99)
  assert.equal(game.status, 'lost')
  assert.equal(game.money, 0)
  assert.ok(!events.includes('coins'))
})

test('the result counts completed waves and distinguishes a boss win', () => {
  const game = dailyBattle(eve)
  Object.assign(game, { wave: 6, boss: true, peak: 60, team: 0, status: 'lost', health: game.maxHealth / 2 })
  assert.equal(score(game), 6600)
  assert.equal(resultText(game), 'Neon Raid · 31.12. · 5/5 Wellen · 6.600 Punkte')
  Object.assign(game, { status: 'won', health: 0, team: 30 })
  assert.equal(resultText(game), 'Neon Raid · 31.12. · 5/5 Wellen + Boss · 8.900 Punkte')
})

test('attempts and best score persist separately from campaign and other days', () => {
  const save = JSON.stringify({ ...newProfile(), level: 21, squad: 10, speed: 9, power: 7 })
  const store = new Map([['neon-raid-v1', save]])
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    configurable: true,
  })
  const day = dayKey(today)
  for (const points of [6200, 4100]) {
    dailyRecord(day, (record) => record.attempts++)
    dailyRecord(day, (record) => (record.best = Math.max(record.best, points)))
  }
  assert.deepEqual(dailyRecord(day), { attempts: 2, best: 6200 })
  assert.deepEqual(dailyRecord(dayKey(eve)), { attempts: 0, best: 0 })
  assert.equal(store.get('neon-raid-v1'), save)
})
