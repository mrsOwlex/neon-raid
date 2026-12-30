export const lastLevel = 24
export const districts = ['Sonnenhafen', 'Ionenturm', 'Glutbucht', 'Polarlicht']
export const bosses = ['Titan', 'Vektor', 'Inferno', 'Phantom']
export const skins = [
  { level: 1, name: 'Azure', color: '#2286ff', light: '#2deaff' },
  { level: 4, name: 'Plasma', color: '#b268ff', light: '#ffaff9' },
  { level: 7, name: 'Solar', color: '#ff951a', light: '#fff278' },
  { level: 10, name: 'Mint', color: '#00d19e', light: '#a3fff8' },
  { level: 13, name: 'Nova', color: '#e1eaff', light: '#fe56dc' },
]
export const upgrades = {
  squad: { name: 'Team', effect: '+2 beim Start', price: 30 },
  power: { name: 'Schaden', effect: '+20 % pro Treffer', price: 40 },
  speed: { name: 'Feuerrate', effect: '+12 % Tempo', price: 35 },
}

export function newProfile() {
  return {
    level: 1,
    unlocked: 1,
    records: {},
    money: 50,
    skin: 0,
    squad: 0,
    speed: 0,
    power: 0,
    sound: true,
    tutorial: true,
  }
}
export function cost(profile, key) {
  return Math.round((upgrades[key].price * (1 + profile[key] * 0.7)) / 5) * 5
}
export function buy(profile, key) {
  const price = cost(profile, key)
  if (profile.money < price || profile[key] >= 10) return false
  profile.money -= price
  profile[key]++
  return true
}

export function recordWin(profile, level, seconds) {
  const next = Math.min(lastLevel, level + 1)
  profile.level = next
  profile.unlocked = Math.max(profile.unlocked, next)
  const best = profile.records[level]
  if (best && best <= seconds) return false
  profile.records[level] = seconds
  return true
}

export const district = (level) => Math.floor((level - 1) / 3) % districts.length
export const spacing = 3.25
export const sides = [-1, 0, 1]

// A squad halfway across a divider puts half its strength on each side.
export function share(x, side) {
  return Math.max(0, 1 - Math.abs(x / spacing - side))
}

export const kits = {
  scout: ['◆', 'Sammler', 'Jedes Bot-Tor lädt die Brücke um bis zu 8 %.'],
  ace: ['↯', 'Draufgänger', 'Weich im letzten Moment aus und feuere acht Kontersalven.'],
  medic: ['✚', 'Mechaniker', 'Nach jeder Welle kommen drei Bots dazu.'],
}
export const perks = {
  pulse: ['✦', 'Impulskern', '+25 % Schaden für jeden Bot.'],
  turbo: ['⚡', 'Turbo', '25 % höheres Feuertempo.'],
  armor: ['⬡', 'Schutzfeld', 'Ein Schild zu Beginn jeder Welle und zwei sofort.'],
  wing: ['✚', 'Verstärkung', 'Mindestens 12 Bots dazu, bis zu einem halben Team.'],
  double: ['×2', 'Zwillinge', 'Jedes blaue Tor gibt doppelt so viele Bots.'],
  harvest: ['◆', 'Goldrausch', 'Doppelte Münzen. Münztore geben Schnellfeuer.'],
  fury: ['↯', 'Dauerfeuer', 'Schnellfeuer hält doppelt so lange.'],
  crit: ['◎', 'Volltreffer', 'Jede vierte Salve trifft doppelt und stößt Gegner zurück.'],
  link: ['⇄', 'Doppelfokus', 'Zwischen zwei Spuren wirken beide bis zu 60 % stärker.'],
  magnet: ['✧', 'Magnet', 'Zieht 35 % der Bots und Münzen von Nachbarspuren an.'],
  blast: ['✹', 'Orbitalschlag', 'Jede neue Welle startet mit 25 % weniger Leben.'],
  revive: ['♥', 'Zweite Chance', 'Rettet dein halbes Spitzenteam, mindestens 18 Bots. Einmalig.'],
}

function pick(list, random) {
  return list[Math.floor(random() * list.length)]
}

export class Battle {
  constructor(profile, emit = () => {}, random = Math.random, daily) {
    this.daily = daily
    this.level = profile.level
    this.zone = daily?.zone ?? district(profile.level)
    this.emit = emit
    this.random = random
    this.team = 7 + profile.squad * 2
    this.peak = this.team
    this.replay = !!profile.records[this.level]
    this.power = 1 + profile.power * 0.2
    this.interval = 0.165 / (1 + profile.speed * 0.12)
    this.waves = 5
    this.wave = 1
    this.money = 0
    this.gross = 0
    this.x = this.target = 0
    this.time = this.road = this.shot = this.volleys = 0
    this.charge = this.earned = this.streak = this.boost = 0
    this.shield = this.recruit = 0
    this.counter = 0
    this.dodges = 0
    this.perks = []
    this.tiles = []
    this.nextWave()
  }

  equip(id) {
    this.kit = id
  }

  planLanes() {
    const attack = pick(
      sides.filter((s) => s !== this.attackSide),
      this.random,
    )
    const loot = pick(
      sides.filter((s) => s !== attack),
      this.random,
    )
    return { attack, loot, bridge: -attack - loot }
  }

  nextWave() {
    this.status = 'fight'
    // Variable numbers of gates, charges and strikes must never reroll a later wave.
    this.gates = this.daily?.stream(this.wave, 1) ?? this.random
    this.charges = this.daily?.stream(this.wave, 2) ?? this.random
    this.strikes = this.daily?.stream(this.wave, 3) ?? this.random
    this.boss = this.wave > this.waves
    const n = this.level - 1
    const threat = 1 + n * (this.wave === 1 ? 0.18 : 0.365)
    this.variant = this.boss
      ? 'boss'
      : this.wave === 1
        ? 'swarm'
        : pick(['swarm', 'rush', 'armor', 'swarm'], this.random)
    this.size = this.boss ? 1 : Math.min(62, 23 + this.wave * 6 + n)
    const typeHP = { boss: 1, swarm: 1, rush: 0.83, armor: 1.26 }
    const base = [0, 210, 405, 680, 960, 1250, 3980][this.wave]
    this.maxHealth = threat * base * typeHP[this.variant] * (0.92 + 0.16 * this.random())
    this.health = this.maxHealth * (this.has('blast') ? 0.75 : 1)
    this.distance = this.boss ? 32 : 22
    this.speed =
      (this.boss ? 1.48 : this.variant === 'rush' ? 3.14 : this.variant === 'armor' ? 1.91 : 2.33) +
      Math.min(0.5, n * 0.028)
    this.breaches = 0
    this.pattern = 0
    this.secondPhase = false
    this.stagger = 0
    this.extraWarning = null
    this.warning = null
    this.warningTime = this.zone === 2 ? 1.05 : 1.35
    this.attack = this.boss ? 2.45 : 2.8 + this.random() * 1.2
    const lanes = this.nextLanes || this.planLanes()
    this.nextLanes = null
    this.attackSide = lanes.attack
    this.lootSide = lanes.loot
    this.bridgeSide = lanes.bridge
    if (this.has('armor')) this.shield = Math.min(6, this.shield + 1)
    this.multiplier = this.random() < 0.19 ? 3 : 2
    this.arrival = 0
    this.tiles = this.daily ? [] : this.tiles.filter((tile) => tile.z > -3)
    this.spawnZ = -5.4
    this.fillTrack()
    if (this.wave > 1) this.emit(this.boss ? 'boss' : 'wave')
  }

  fillTrack() {
    while (this.spawnZ > -49) {
      const roll = this.gates()
      const kind =
        roll < 0.55
          ? 'one'
          : roll < 0.72
            ? 'two'
            : roll < 0.83 && !this.daily
              ? 'coin'
              : roll < 0.93
                ? 'speed'
                : 'shield'
      this.tiles.push({ z: this.spawnZ, side: this.lootSide, kind })
      this.spawnZ -= 3.9 + this.gates() * 1.7
    }
  }

  get danger() {
    if (this.warning === null) return []
    return this.extraWarning === null ? [this.warning] : [this.warning, this.extraWarning]
  }

  telegraph() {
    const aim = Math.round(this.x / spacing)
    this.warning = aim
    this.extraWarning = null
    this.late = false
    if (this.boss) {
      const beat = this.pattern++
      // Titan squeezes toward an edge. Vektor alternates between the edges and center.
      if (this.zone === 0 && (this.secondPhase || beat % 2 === 1))
        this.extraWarning = aim === 0 ? this.attackSide || 1 : 0
      if (this.zone === 1) {
        if (this.secondPhase) {
          this.warning = 0
          this.extraWarning = beat % 2 === 0 ? -1 : 1
        } else if (beat % 2 === 0) {
          this.warning = -1
          this.extraWarning = 1
        } else this.warning = 0
      }
      // Inferno sweeps across the deck. Phantom follows the squad even after teleporting.
      if (this.zone === 2) {
        this.warning = [-1, 0, 1, 0][beat % 4]
        if (this.secondPhase) this.extraWarning = [0, 1, 0, -1][beat % 4]
      }
      if (this.zone === 3 && this.secondPhase)
        this.extraWarning = aim === this.attackSide ? this.bridgeSide : this.attackSide
    }
    this.targeted = this.danger.some((side) => share(this.x, side) >= 0.5)
    this.emit('warning')
  }

  phaseChange() {
    this.secondPhase = true
    this.warning = null
    this.attack = 1.65
    this.pattern = 0
    this.stagger = 0.85
    this.emit('break')
    if (this.zone === 3) {
      const old = this.attackSide
      this.attackSide = this.bridgeSide
      this.bridgeSide = old
      this.arrival = 0
    }
  }

  get progress() {
    return (this.wave - this.health / this.maxHealth) / (this.waves + 1)
  }

  has(id) {
    return this.perks.includes(id)
  }

  draft() {
    this.status = 'draft'
    if (this.daily) {
      this.choices = this.daily.offers[(this.wave - 1) / 2]
      return this.emit('draft')
    }
    const pool = Object.keys(perks).filter(
      (key) =>
        !this.has(key) && !(key === 'wing' && this.team > 93) && !(key === 'armor' && this.shield >= 5),
    )
    this.choices = []
    while (this.choices.length < 3) {
      const chosen = pick(pool, this.random)
      pool.splice(pool.indexOf(chosen), 1)
      this.choices.push(chosen)
    }
    const direct = ['pulse', 'turbo', 'wing', 'crit', 'blast']
    if (!this.choices.some((id) => direct.includes(id)))
      this.choices[0] = pick(
        pool.filter((id) => direct.includes(id)),
        this.random,
      )
    this.emit('draft')
  }

  choose(id) {
    if (this.status !== 'draft' || !this.choices.includes(id)) return
    this.applyPerk(id)
    this.wave++
    this.nextWave()
  }

  applyPerk(id) {
    this.perks.push(id)
    if (id === 'armor') this.shield = Math.min(6, this.shield + 2)
    if (id === 'wing') this.reinforce(Math.max(12, Math.ceil(this.team / 2)), 'bonus')
    if (id === 'pulse') this.power *= 1.25
    if (id === 'turbo') this.interval /= 1.25
  }

  get bridgeGain() {
    return Math.min(this.team * (this.multiplier - 1), this.multiplier === 3 ? 18 : 12, 99 - this.team)
  }

  get bridgeLabel() {
    if (this.team === 99) return 'EMP'
    return this.bridgeGain === this.team * (this.multiplier - 1)
      ? '×' + this.multiplier
      : '+' + this.bridgeGain
  }

  get chargeTime() {
    return Math.min(3.6, 1.8 + 0.55 * this.earned) + 0.018 * (this.level - 1)
  }

  reinforce(amount, event) {
    const added = Math.min(amount, 99 - this.team)
    if (!added) return
    this.team += added
    this.peak = Math.max(this.peak, this.team)
    this.emit(event, added)
  }

  earn(amount) {
    if (this.daily) return
    const previous = this.money
    this.gross += amount * (this.has('harvest') ? 2 : 1)
    this.money = this.replay ? Math.ceil(this.gross * 0.35) : this.gross
    if (this.money > previous) this.emit('coins', this.money - previous)
  }

  hurt(loss) {
    if (this.shield) {
      this.shield--
      this.emit('block')
      return
    }
    this.team = Math.max(0, this.team - loss)
    if (!this.team && this.has('revive') && !this.revived) {
      this.revived = true
      this.team = Math.max(18, Math.ceil(this.peak / 2))
      this.warning = null
      this.attack = 3.4
      this.distance = Math.max(this.distance, 12)
      this.shield = 1
      this.emit('revive')
      return
    }
    this.emit('hit', loss)
    if (!this.team) {
      this.status = 'lost'
      this.earn(12 + this.wave * 4 + Math.floor(10 * (1 - this.health / this.maxHealth)))
      this.emit('lose')
    }
  }

  focus(side) {
    const weight = share(this.x, side)
    const bonus = this.has('link') ? 1.2 : 0.32
    return weight * (1 + bonus * Math.min(weight, 1 - weight))
  }

  collect(tile) {
    const magnetic =
      this.has('magnet') &&
      Math.abs(this.x / spacing - tile.side) <= 1.25 &&
      ['one', 'two', 'coin'].includes(tile.kind)
    const weight = Math.max(magnetic ? 0.35 : 0, this.focus(tile.side))
    if (weight <= 0) return
    tile.taken = true
    if (tile.kind === 'coin') {
      if (this.has('harvest')) this.boost = Math.max(this.boost, 2)
      return this.earn(Math.ceil(6 * weight))
    }
    if (tile.kind === 'shield') {
      if (weight < 0.32) {
        tile.taken = false
        return
      }
      this.shield = Math.min(6, this.shield + 1)
      this.emit('shield')
      return
    }
    if (tile.kind === 'speed') {
      this.boost = Math.max(this.boost, weight * (this.has('fury') ? 6 : 3))
      this.emit('boost')
      return
    }
    if (this.kit === 'scout') this.charge = Math.min(0.99, this.charge + 0.08 * weight)
    this.recruit += weight * (tile.kind === 'two' ? 2 : 1) * (this.has('double') ? 2 : 1)
    const amount = Math.floor(this.recruit + 1e-8)
    this.recruit -= amount
    this.streak += amount
    if (this.team === 99 && amount) this.charge = Math.min(0.99, this.charge + 0.08 * amount)
    this.reinforce(amount, 'gate')
    if (this.streak >= 4) {
      this.streak %= 4
      this.boost = Math.max(this.boost, this.has('fury') ? 4.8 : 2.4)
      this.emit('boost')
    }
  }

  fire() {
    const attack = this.focus(this.attackSide)
    const bridge = this.focus(this.bridgeSide)
    if (!attack && !bridge) return
    this.volleys++
    const crit = this.has('crit') && this.volleys % 4 === 0
    // Front ranks fire at full strength. Reserve bots add durability and covering fire.
    const strength = Math.min(this.team, 18) + 0.4 * Math.max(0, this.team - 18)
    if (crit && attack > 0) this.distance += 0.12 * attack
    const counter = this.counter > 0 && share(this.x, this.attackSide) >= 0.5
    if (counter) this.counter--
    const damage = strength * this.power * (crit ? 2 : 1) * (counter ? 2 : 1)
    this.emit('shot', { attack, bridge, crit, counter })
    if (bridge) {
      this.charge += (bridge * this.interval) / this.chargeTime
      if (this.charge >= 1) {
        this.charge = 0
        this.earned++
        if (this.team === 99) {
          this.health -= this.maxHealth * 0.24
          this.distance += 2.5
          this.boost = Math.max(this.boost, 2)
          this.emit('emp')
        } else this.reinforce(this.bridgeGain, 'bonus')
        this.multiplier = this.charges() < 0.16 ? 3 : 2
      }
    }
    this.health = Math.max(0, this.health - damage * attack)
    if (this.boss && !this.secondPhase && this.health > 0 && this.health <= this.maxHealth * 0.5)
      this.phaseChange()
    if (this.health > 0) return
    this.earn(this.boss ? 40 + 3 * this.level : 7 + this.wave)
    this.warning = null
    this.status = this.boss ? 'won' : 'clear'
    if (!this.boss) {
      this.nextLanes = this.planLanes()
      if (this.kit === 'medic') this.reinforce(3, 'gate')
    }
    this.wait = 0.82
    this.emit(this.boss ? 'win' : 'pop')
  }

  advance(dt) {
    if (this.status !== 'fight' && this.status !== 'clear') return
    this.time += dt
    this.road += dt * 10.8
    this.x += Math.sign(this.target - this.x) * Math.min(Math.abs(this.target - this.x), dt * 18)
    this.arrival = Math.min(1, this.arrival + dt * 1.65)
    for (const tile of this.tiles) {
      const before = tile.z
      tile.z += dt * 10.8
      if (before < 0 && tile.z >= 0 && this.status === 'fight') this.collect(tile)
    }
    this.tiles = this.tiles.filter((tile) => tile.z < 10)
    if (this.status === 'clear') {
      this.wait -= dt
      if (this.wait <= 0) {
        if (this.wave % 2 === 1) this.draft()
        else {
          this.wave++
          this.nextWave()
        }
      }
      return
    }
    this.spawnZ += dt * 10.8
    this.fillTrack()
    this.boost = Math.max(0, this.boost - dt)
    this.shot -= dt
    if (this.shot <= 0) {
      this.shot += this.interval * (this.boost > 0 ? 0.55 : 1)
      this.fire()
      if (this.status !== 'fight') return
    }
    if (this.stagger > 0) {
      this.stagger = Math.max(0, this.stagger - dt)
      return
    }
    this.distance = Math.max(2.5, this.distance - this.speed * dt)
    if (this.distance <= 2.5) {
      this.distance += 4
      this.boost = Math.max(this.boost, 1.1)
      this.hurt(Math.ceil(this.team * 0.14) + this.wave + 3 * this.breaches + Math.floor(this.level / 5))
      this.breaches++
      if (this.status === 'lost') return
    }
    if (this.boss || this.wave >= 2 || this.level >= 3) {
      this.attack -= dt
      if (this.attack <= this.warningTime && this.warning === null) {
        this.telegraph()
      }
      if (this.attack <= 0.4 && this.attack + dt > 0.4)
        this.late = this.danger.some((side) => share(this.x, side) >= 0.5)
      if (this.attack <= 0) {
        const exposure = Math.max(...this.danger.map((side) => share(this.x, side)))
        for (const side of this.danger) this.emit('strike', side)
        this.warning = null
        this.attack = (this.boss ? [2.9, 2.4, 1.8, 2.15][this.zone] : 3.85) + this.strikes() * 0.55
        if (exposure >= 0.5) this.hurt(Math.ceil(this.team * 0.35 * exposure) + 1)
        else if (this.targeted !== false || this.late) {
          this.dodges++
          this.counter = this.kit === 'ace' && this.late ? 8 : 4
          this.emit('dodge')
        }
      }
    }
  }
}
