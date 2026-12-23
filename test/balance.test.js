import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile, spacing, sides } from '../src/game.js'

// React twice per second and pick the first perk. No knowledge of upcoming gates.
function run(seed, level, dodge) {
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const game = new Battle({ ...newProfile(), level }, undefined, random)
  game.equip('scout')
  let wave = 0
  let start = 0
  for (let frame = 0; frame < 60 * 150; frame++) {
    if (game.status === 'won' || game.status === 'lost') return game
    if (game.status === 'draft') game.choose(game.choices[0])
    if (game.wave !== wave) {
      wave = game.wave
      start = frame
    }
    if (frame % 30 === 0) {
      let side = game.attackSide
      if (!game.boss && frame - start < 90) side = game.lootSide
      else if (!game.boss && game.earned < wave && game.distance > 10 && game.team < 66)
        side = game.bridgeSide
      if (dodge && game.attack < 0.85 && game.danger.includes(side))
        side = [game.attackSide, game.lootSide, game.bridgeSide].find((s) => !game.danger.includes(s))
      game.target = side * spacing
    }
    game.advance(1 / 60)
  }
  assert.fail('run did not finish in 150 seconds')
}

test('the first level rewards dodging without routinely filling the team', () => {
  const seeds = Array.from({ length: 32 }, (_, i) => 3791 + i * 271)
  const dodge = seeds.map((seed) => run(seed, 1, true))
  const stay = seeds.map((seed) => run(seed, 1, false))
  const wins = (runs) => runs.filter((game) => game.status === 'won').length
  assert.ok(wins(dodge) >= 24)
  assert.ok(wins(dodge) > wins(stay) + 5)
  assert.ok(dodge.filter((game) => game.peak === 99).length < 16)
})

test('all second-phase boss patterns leave a safe lane even on dividers', () => {
  for (const level of [1, 4, 7, 10]) {
    const game = new Battle({ ...newProfile(), level }, undefined, () => 0.38)
    game.wave = 6
    game.nextWave()
    game.phaseChange()
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      game.x = x * spacing
      for (let beat = 0; beat < 4; beat++) {
        game.telegraph()
        assert.equal(sides.filter((side) => !game.danger.includes(side)).length, 1)
      }
    }
  }
})
