import { dayKey, score } from './daily.js'

export function duelHash(game) {
  // Cleared waves always score multiples of ten. Even 6,980 fits in two base-36 digits.
  const splits = game.daily.splits.map((points) => (points / 10).toString(36)).join('')
  return `#d1-${game.daily.day}-${splits}-${String(score(game)).padStart(4, '0')}`
}

export function readDuel(hash, now = new Date()) {
  const match = /^#d1-(\d{8})-((?:[0-9a-z]{2}){0,5})-(\d{4})$/.exec(hash)
  if (!match) return null
  const [, day, encoded, points] = match
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (dayKey(date) !== Number(day)) date.setDate(date.getDate() - 1)
  if (dayKey(date) !== Number(day)) return null

  const splits = (encoded.match(/../g) ?? []).map((pair) => parseInt(pair, 36) * 10)
  if (splits.some((value, i) => value < (i + 1) * 1000 || value > (i + 1) * 1000 + 1980)) return null
  return { date, splits, points: Number(points) }
}

export function standing(game) {
  if (!game.daily?.duel) return ''
  const { duel, splits } = game.daily
  const wave = splits.length
  if (!wave && duel.splits.length) return 'Ziel W1 · ' + duel.splits[0].toLocaleString('de-DE')
  const delta = wave ? splits.at(-1) - (duel.splits[wave - 1] ?? duel.points) : score(game) - duel.points
  const gap = Math.abs(delta).toLocaleString('de-DE')
  const lead = delta === 0 ? 'Gleichstand' : gap + (delta > 0 ? ' vorn' : ' hinten')
  return (wave ? 'W' + wave : 'Ziel') + ' · ' + lead
}

export function verdict(points, target) {
  if (points === target) return 'Gleichstand'
  return points > target ? 'Duell gewonnen!' : 'Duell verloren'
}
