import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, buy, cost, newProfile, district, recordWin, share, spacing, sides } from '../src/game.js'

function move(game, side, seconds) {
  game.target = spacing * side
  for (let n = 0; n < seconds * 60; n++) game.advance(1 / 60)
}

const steady = () => 0.38
const battle = () => new Battle(newProfile(), () => {}, steady)

test('four moving gates give timed rapid fire, charging doubles the current team', () => {
  const game = battle()
  move(game, game.lootSide, 1.8)
  assert.equal(game.team, 11)
  assert.ok(game.boost > 2.3 && game.boost <= 2.4)
  move(game, game.bridgeSide, 1.4)
  assert.equal(game.team, 22)
  move(game, game.attackSide, 3)
  assert.equal(game.status, 'draft')
  assert.equal(game.health, 0)
})

test('there is no safe area beyond the horde, even on the loot track', () => {
  const events = []
  const game = new Battle(newProfile(), (event) => events.push(event), steady)
  move(game, game.lootSide, 20)
  assert.equal(game.status, 'lost')
  assert.equal(game.team, 0)
  assert.equal(events.filter((x) => x === 'lose').length, 1)
  assert.equal(game.money, 16)
})

test('a warned lane stays locked when the player dodges', () => {
  const game = battle()
  game.wave = game.waves + 1
  game.nextWave()
  move(game, game.attackSide, 2.2)
  assert.equal(game.warning, game.attackSide)
  move(game, game.bridgeSide, 1.2)
  assert.equal(game.warning, null)
  assert.equal(game.team, 7)
  move(game, game.attackSide, 3)
  assert.ok(game.team < 7)
})

test('splitting evenly between horde and multiplier gives both a 16% bonus', () => {
  const game = battle()
  game.x = (spacing * (game.attackSide + game.bridgeSide)) / 2
  game.fire()
  assert.ok(Math.abs(game.maxHealth - game.health - 3.5 * 1.16) < 1e-8)
  assert.equal(game.charge, (0.58 * 0.165) / 1.8)
  for (let step = -100; step <= 100; step++) {
    const total = sides.reduce((sum, s) => sum + share((step * spacing) / 100, s), 0)
    assert.ok(Math.abs(total - 1) < 1e-8)
  }
})

test('upgrades persist across battles and respect the available balance', () => {
  const p = newProfile()
  assert.equal(buy(p, 'squad'), true)
  assert.equal(p.money, 20)
  assert.equal(cost(p, 'squad'), 50)
  assert.equal(buy(p, 'speed'), false)
  assert.equal(p.money, 20)
  assert.equal(new Battle(p).team, 9)
})

test('a run pauses for three distinct perks, then moves the enemy and resets perks on death', () => {
  const g = battle()
  const original = g.attackSide
  move(g, g.attackSide, 6.6)
  assert.equal(g.status, 'draft')
  assert.equal(new Set(g.choices).size, 3)
  const before = g.time
  move(g, 0, 10)
  assert.equal(g.time, before)
  g.choose(g.choices[0])
  assert.notEqual(g.attackSide, original)
  assert.equal(new Set([g.attackSide, g.lootSide, g.bridgeSide]).size, 3)
  assert.equal(g.perks.length, 1)
  move(g, g.lootSide, 25)
  assert.equal(g.status, 'lost')
  assert.equal(battle().perks.length, 0)
})

test('clear all waves and boss, award the full payout once, keep the fastest time', () => {
  const g = battle()
  for (let i = 0; i < 60 * 90 && g.status !== 'won'; i++) {
    if (g.status === 'draft') {
      const id = g.choices.includes('wing')
        ? 'wing'
        : g.choices.find((id) => !['harvest', 'magnet'].includes(id))
      g.choose(id)
    }
    const charge = g.earned < g.wave && !g.boss && g.distance > 7 && g.team < 65
    const desired = charge ? g.bridgeSide : g.attackSide
    const safe = [desired, g.attackSide, g.lootSide, g.bridgeSide].find((s) => !g.danger.includes(s))
    g.target = spacing * safe
    g.advance(1 / 60)
  }
  assert.equal(g.status, 'won')
  assert.equal(g.perks.length, 3)
  assert.equal(g.progress, 1)
  move(g, -1, 5)
  assert.equal(g.money, 93)
  assert.ok(g.team <= 99)
  const p = newProfile()
  assert.equal(recordWin(p, 1, g.time), true)
  assert.equal(p.level, 2)
  assert.equal(recordWin(p, 1, g.time + 1), false)
  assert.equal(p.records[1], g.time)
  recordWin(p, 24, 90)
  assert.equal(p.level, 24)
  recordWin(p, 1, 1)
  assert.equal(p.unlocked, 24)
})

test('districts change every three levels', () => {
  assert.deepEqual([1, 3, 4, 7, 10, 13].map(district), [0, 0, 1, 2, 3, 0])
})

test('contact gives breathing room and high level reinforcements stay bounded', () => {
  const g = battle()
  g.distance = 2.5
  g.team = 80
  move(g, g.attackSide, 0.1)
  assert.ok(g.distance > 5)
  assert.equal(g.bridgeGain, 12)
  g.team = 99
  g.x = g.bridgeSide * spacing
  g.charge = 0.99
  const hp = g.health
  g.fire()
  assert.ok(g.health < hp)
  assert.ok(g.boost > 0)
})

test('leaving the painted lane avoids the strike and grants counter shots', () => {
  const g = battle()
  g.wave = 6
  g.nextWave()
  g.warning = 0
  g.attack = 0.3
  g.x = g.target = 0.7 * spacing
  g.advance(1 / 60)
  move(g, 0.7, 0.32)
  assert.equal(g.team, 7)
  assert.ok(g.counter > 0)
})

test('draft excludes full-team reinforcements, magnet and revive respect their rules', () => {
  const g = battle()
  g.team = 99
  g.draft()
  assert.ok(!g.choices.includes('wing'))
  g.perks = ['magnet', 'revive']
  g.x = -spacing
  g.collect({ kind: 'coin', side: 1 })
  assert.equal(g.money, 0)
  g.collect({ kind: 'shield', side: 0 })
  assert.equal(g.shield, 0)
  g.distance = 2.5
  g.warning = 1
  g.hurt(100)
  assert.ok(g.distance >= 12)
  assert.equal(g.warning, null)
})
test('starter kits create distinct routes and never carry into the next run', () => {
  const g = battle()
  g.equip('scout')
  g.x = g.lootSide * spacing
  g.collect({ kind: 'one', side: g.lootSide })
  assert.equal(g.charge, 0.08)
  assert.equal(battle().charge, 0)
})

test('bosses telegraph a safe route, stagger once and change tactics at half health', () => {
  const patterns = []
  for (const level of [1, 4, 7, 10]) {
    const g = new Battle({ ...newProfile(), level }, () => {}, steady)
    g.wave = 6
    g.nextWave()
    const before = g.attackSide
    const attacks = []
    for (let i = 0; i < 3; i++) {
      g.attack = 0.9
      g.advance(1 / 60)
      attacks.push(g.danger.join(','))
      assert.ok(g.danger.length >= 1 && g.danger.length <= 2)
      g.attack = 0
      g.shield = 1
      g.advance(1 / 60)
    }
    g.health = g.maxHealth * 0.5
    g.x = g.attackSide * spacing
    g.fire()
    assert.ok(g.stagger > 0)
    assert.equal(g.attackSide !== before, level === 10)
    const distance = g.distance
    move(g, g.attackSide, 0.3)
    assert.equal(g.distance, distance)
    patterns.push(attacks.join('/'))
  }
  assert.equal(new Set(patterns).size, 4)
})

test('minor attack overlap saves counters and collecting bots never shortens rapid fire', () => {
  const g = battle()
  g.counter = 4
  g.x = spacing * (g.attackSide * 0.01 + g.lootSide * 0.99)
  g.fire()
  assert.equal(g.counter, 4)
  g.x = g.attackSide * spacing
  g.fire()
  assert.equal(g.counter, 3)
  g.streak = 3
  g.boost = 5.5
  g.collect({ kind: 'one', side: g.attackSide })
  assert.equal(g.boost, 5.5)
})

test('replay coins round once for the whole run', () => {
  const g = new Battle({ ...newProfile(), records: { 1: 30 } })
  for (let i = 0; i < 20; i++) g.earn(1)
  assert.equal(g.money, 7)
})

test('a lethal rocket preserves the revive grace period', () => {
  const g = new Battle({ ...newProfile(), level: 7 }, () => {}, steady)
  g.wave = 6
  g.nextWave()
  g.perks = ['revive']
  g.team = 1
  g.warning = 0
  g.attack = 0.01
  g.advance(1 / 60)
  assert.equal(g.team, 18)
  assert.equal(g.attack, 3.4)
})
