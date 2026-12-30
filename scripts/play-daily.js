import { dailyBattle } from '../src/daily.js'
import { sides, spacing } from '../src/game.js'

function play(date, style, lootFrames = 90) {
  const reaction = style === 'retry' ? 15 : 30
  const game = dailyBattle(date)
  let seed = game.daily.day
  function pick(list) {
    seed = (seed * 48271) % 2147483647
    return list[Math.floor((seed / 2147483647) * list.length)]
  }
  let wave, start
  for (let frame = 0; frame < 150 * 60; frame++) {
    if (game.status === 'won' || game.status === 'lost') return game
    if (game.status === 'draft') {
      const priorities =
        style === 'retry'
          ? ['blast', 'crit', 'pulse', 'turbo', 'wing']
          : ['wing', 'crit', 'pulse', 'turbo', 'blast']
      const best = priorities.find((id) => game.choices.includes(id))
      game.choose(style === 'random' ? pick(game.choices) : best)
    }
    if (wave !== game.wave) {
      wave = game.wave
      start = frame
    }
    if (frame % reaction === 0) {
      let side = game.attackSide
      if (style === 'random') side = pick(sides)
      if (style === 'balanced' || style === 'retry') {
        if (!game.boss && frame - start < lootFrames) side = game.lootSide
        else if (!game.boss && game.earned < wave && game.distance > 10 && game.team < 66)
          side = game.bridgeSide
        if (game.attack < 0.85 && game.danger.includes(side))
          side = [game.attackSide, game.lootSide, game.bridgeSide].find((s) => !game.danger.includes(s))
      }
      game.target = side * spacing
    }
    game.advance(1 / 60)
  }
  throw Error('Run did not finish')
}

const totals = {}
for (let i = 0; i < 120; i++) {
  const date = new Date(2026, 11, 1 + i)
  for (const style of ['random', 'attack', 'balanced']) {
    const game = play(date, style)
    for (const label of [game.daily.rule, 'all']) {
      const row = (totals[label] ??= { days: 0, random: 0, attack: 0, balanced: 0 })
      if (style === 'random') row.days++
      if (game.status === 'won') row[style]++
    }
    if (style === 'balanced' && game.status === 'lost') {
      const won = [0, 30, 60, 90, 120, 150, 180].some((frames) => play(date, 'retry', frames).status === 'won')
      if (!won) throw Error('No winning route on ' + game.daily.label)
    }
  }
}
console.table(totals)
