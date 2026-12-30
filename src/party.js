import { dailyBattle, dayKey } from './daily.js'

function dateOf(day) {
  return new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100)
}

export class Party {
  constructor(names, date = new Date()) {
    this.names = names
    this.day = dayKey(date)
    this.results = []
    this.done = false
  }

  static restore(json) {
    const { names, day, results, done } = JSON.parse(json)
    if (!Array.isArray(names) || names.length < 2 || names.length > 8) return null
    if (!names.every((name) => typeof name === 'string' && name.trim())) return null
    if (!Array.isArray(results) || results.length > names.length) return null
    if (done ? !results.length : results.length === names.length) return null

    const party = new Party(names, dateOf(day))
    if (party.day !== day) return null
    for (const result of results) {
      if (!Number.isInteger(result?.points) || !Array.isArray(result.splits)) return null
      if (!result.splits.every(Number.isInteger)) return null
      party.finish(result.points, result.splits)
    }
    if (done) party.end()
    return party
  }

  get next() {
    return this.names[this.results.length]
  }

  get sorted() {
    return [...this.results].sort((a, b) => b.points - a.points)
  }

  get ranking() {
    const sorted = this.sorted
    return sorted.map((result) => ({
      ...result,
      rank: 1 + sorted.findIndex(({ points }) => points === result.points),
    }))
  }

  run(emit) {
    const game = dailyBattle(dateOf(this.day), emit)
    game.daily.duel = this.sorted[0]
    game.daily.party = true
    return game
  }

  finish(points, splits) {
    this.results.push({ name: this.next, points, splits })
    if (this.results.length === this.names.length) this.end()
  }

  end() {
    this.done = true
  }

  rematch() {
    const played = this.sorted.reverse().map(({ name }) => name)
    return new Party([...played, ...this.names.slice(played.length)])
  }
}
