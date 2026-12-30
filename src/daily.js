import { Battle, kits, newProfile, perks } from './game.js'

export function dayKey(date) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
}

function stream(seed) {
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  random()
  random()
  return random
}

function dailyOffers(rule, random) {
  const pool = Object.keys(perks).filter((id) => id !== rule && id !== 'harvest')
  function draw(from) {
    const id = from[Math.floor(random() * from.length)]
    pool.splice(pool.indexOf(id), 1)
    return id
  }
  // Reserve one offensive option per draft before dealing the other cards.
  const attacks = ['pulse', 'turbo', 'wing', 'crit', 'blast']
  const guaranteed = [1, 3, 5].map(() => draw(pool.filter((id) => attacks.includes(id))))
  return guaranteed.map((id) => {
    const cards = [draw(pool), draw(pool)]
    cards.splice(Math.floor(random() * 3), 0, id)
    return cards
  })
}

export function dailyBattle(date, emit) {
  const day = dayKey(date)
  // A linear seed makes the four rules repeat in order on consecutive dates.
  const random = stream((day * day) % 2147483647)
  const pick = (list) => list[Math.floor(random() * list.length)]
  const rule = day % 10000 === 1231 ? 'crit' : pick(['link', 'armor', 'double', 'turbo'])
  const daily = {
    day,
    splits: [],
    label: date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
    rule,
    name: rule === 'crit' ? 'Silvesterfeuer' : perks[rule][1],
    zone: Math.floor(random() * 4),
    offers: dailyOffers(rule, stream(day + 100000000)),
    stream: (wave, channel) => stream(day * 100 + wave * 10 + channel),
  }
  const level = { link: 5, crit: 5, turbo: 6, double: 6, armor: 8 }[rule]
  function onEvent(event, value) {
    if (event === 'pop') daily.splits.push(score(game))
    emit?.(event, value)
  }
  const game = new Battle({ ...newProfile(), level, squad: 1 }, onEvent, random, daily)
  game.equip(pick(Object.keys(kits)))
  game.applyPerk(rule)
  return game
}

export function score(game) {
  const cleared = (game.wave - 1) * 1000
  const damage = Math.floor((1 - game.health / game.maxHealth) * (game.boss ? 2000 : 1000))
  const bonus = game.status === 'won' ? 1000 : 0
  return cleared + damage + bonus + (game.peak + game.team) * 10
}

export function resultText(game) {
  const boss = game.status === 'won' ? ' + Boss' : ''
  return `Neon Raid · ${game.daily.label} · ${game.wave - 1}/${game.waves} Wellen${boss} · ${score(game).toLocaleString('de-DE')} Punkte`
}

export function dailyRecord(day, changes) {
  const key = 'neon-raid-day-' + day
  const record = { attempts: 0, best: 0 }
  try {
    Object.assign(record, JSON.parse(localStorage.getItem(key)))
    if (changes) {
      changes(record)
      localStorage.setItem(key, JSON.stringify(record))
    }
  } catch {}
  return record
}
