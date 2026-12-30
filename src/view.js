import * as T from 'three'
import { robot, road, divider, reel, plank, cube } from './models.js'
import { skins, spacing } from './game.js'
import { paintSky } from './sky.js'

function texture(draw) {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 216
  draw(c.getContext('2d'))
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return map
}

function panel(label, blue, hue = 0) {
  return texture((c) => {
    const tint = blue ? '#13edff' : '#ffce37'
    const grad = c.createLinearGradient(0, 0, 0, 216)
    grad.addColorStop(0, blue ? '#00ceff' : '#ffb900')
    grad.addColorStop(0.72, blue ? '#0071e9' : '#ff6300')
    grad.addColorStop(1, blue ? '#164399' : '#bd3723')
    c.fillStyle = grad
    c.strokeStyle = tint
    c.lineWidth = 12
    c.beginPath()
    c.roundRect(7, 7, 370, 202, 18)
    c.fill()
    c.stroke()
    c.fillStyle = '#ffffff2b'
    c.beginPath()
    c.moveTo(12, 14)
    c.lineTo(370, 14)
    c.lineTo(370, 60)
    c.lineTo(12, 116)
    c.fill()
    c.fillStyle = 'white'
    for (const x of [19, 357]) c.fillRect(x, 36, 8, 144)
    c.textAlign = 'center'
    c.lineWidth = 11
    c.lineJoin = 'round'
    c.font = label.length > 2 ? '900 128px Barlow' : '900 179px Barlow'
    c.strokeStyle = blue ? '#003c87' : '#a63917'
    const shapes = {
      shield: 'M192 30 L265 58 V97 Q260 150 192 188 Q124 150 119 97 V58 Z M192 60 V149 Q230 123 235 96 V77 Z',
      speed: 'M179 29 H261 L208 91 H259 L145 195 L171 124 H127 Z',
      coin: 'M192 29 L266 68 V149 L192 189 L118 149 V68 Z M192 55 L142 82 V135 L192 162 L242 135 V82 Z M206 66 L158 117 H187 L178 150 L223 99 H197 Z',
    }
    if (shapes[label]) {
      const path = new Path2D(shapes[label])
      c.stroke(path)
      c.fill(path, 'evenodd')
    } else {
      c.strokeText(label, 192, 171)
      c.fillText(label, 192, 164)
    }
    if (hue) {
      c.filter = 'hue-rotate(' + hue + 'deg)'
      c.drawImage(c.canvas, 0, 0)
    }
  })
}

export function createView() {
  const renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#world'),
    alpha: true,
    antialias: true,
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1, 0.1, 152)
  scene.fog = new T.FogExp2('#cf70be', 0.012)
  const batches = []
  const matrix = new T.Object3D()
  const shaded = new T.MeshBasicMaterial({ vertexColors: true })
  const flat = (color, opacity = 1) =>
    new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
  const sign = (map) => new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.1 })
  function batch(geometry, count, material = shaded) {
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.count = 0 // Bridge panels can be created midway through a frame.
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    scene.add(mesh)
    batches.push(mesh)
    function add(x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
      matrix.position.set(x, y, z)
      matrix.scale.set(sx, sy, sz)
      matrix.rotation.set(rx, ry, rz)
      matrix.updateMatrix()
      mesh.setMatrixAt(mesh.count++, matrix.matrix)
    }
    add.replace = (geometry) => {
      mesh.geometry.dispose()
      mesh.geometry = geometry
    }
    return add
  }

  const deck = batch(road, 24),
    edge = batch(divider, 42)
  const ally = batch(robot(false, false, skins[0]), 100),
    foe = batch(robot(true), 70),
    giant = batch(robot(true, true), 1)
  const shadow = batch(new T.CircleGeometry(1, 16), 180, flat('#0d0a2b', 0.52))
  const board = batch(plank, 66),
    wheel = batch(reel, 1)
  const plane = new T.PlaneGeometry()
  const plus = batch(plane, 20, sign(panel('+1', true)))
  const loot = {
    one: plus,
    two: batch(plane, 20, sign(panel('+2', true, -28))),
    speed: batch(plane, 20, sign(panel('speed', true, 68))),
    shield: batch(plane, 20, sign(panel('shield', true, -55))),
    coin: batch(plane, 20, sign(panel('coin', false, 15))),
  }
  const times = batch(plane, 3, sign(panel('×2', false)))
  const bridgePanels = new Map([['×2', times]])
  function bridgePanel(label) {
    if (!bridgePanels.has(label))
      bridgePanels.set(label, batch(plane, 3, sign(panel(label, false, label === 'EMP' ? 155 : -24))))
    return bridgePanels.get(label)
  }
  const light = texture((c) => {
    c.scale(1.78, 1)
    const grad = c.createRadialGradient(108, 108, 0, 108, 108, 108)
    grad.addColorStop(0, 'white')
    grad.addColorStop(1, '#ffffff00')
    c.fillStyle = grad
    c.fillRect(0, 0, 216, 216)
  })
  const glow = (color, count) => {
    const mat = sign(light)
    mat.color.set(color)
    mat.blending = T.AdditiveBlending
    mat.depthWrite = false
    mat.alphaTest = 0
    return batch(plane, count, mat)
  }
  const beam = glow('#009cff', 26),
    flare = glow('#ff650e', 18)
  const laser = flat('#ff8c17', 0.8)
  const shot = batch(cube, 320, flat('#fffedc')),
    trail = batch(cube, 320, laser)
  const counterTrail = batch(cube, 320, flat('#30ffe9', 0.9))
  const bridgeTrail = batch(cube, 320, flat('#275bff', 0.82))
  const sparks = batch(cube, 340, flat('#ffcc47')),
    bits = batch(cube, 340, flat('#28ffff'))
  const damage = flat('#ff003b', 0.57)
  const warning = batch(plane, 2, damage)
  const stripe = batch(cube, 54, flat('#ff2347'))
  const fill = batch(cube, 2, flat('#fff882')),
    bar = batch(cube, 2, flat('#371636'))
  const white = flat('#fff8e4', 0.8)
  const ring = batch(new T.RingGeometry(0.9, 1, 38), 24, white)
  const shield = batch(new T.SphereGeometry(1, 16, 10), 1, flat('#00f1ff', 0.21))
  const rocket = glow('#ff1334', 8)
  const muzzle = glow('#ffb438', 16)
  const chevron = batch(cube, 40, flat('#f97c9e'))
  const shard = batch(cube, 240, flat('#ff3351'))
  const stream = batch(cube, 100, flat('#71fffe', 0.6))
  const counter = document.querySelector('#count')
  const point = new T.Vector3()
  let bullets = [],
    particles = [],
    rings = [],
    shake = 0,
    flash = 0,
    home = true,
    zone = 0

  function resize(idle = home, district = zone) {
    home = idle
    if (zone !== district) giant.replace(robot(true, true, null, district))
    zone = district
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2300000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.position.set(0, home ? 7.3 : 11.2, home ? 17 : 15)
    camera.rotation.x = home ? -0.248 : -0.38
    camera.updateProjectionMatrix()
    // Widen the playfield on portrait phones while keeping the full bridge visible.
    camera.projectionMatrix.elements[0] = Math.min(home ? 3.2 : 3.22, (2.7 * h) / w)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    paintSky(document.querySelector('#sky'), home ? 0.258 : 0.112, zone)
  }

  function burst(x, z, cyan, n, red = false, height = 1) {
    for (let i = 0; i < n; i++)
      particles.push({
        x,
        y: height,
        z,
        cyan,
        red,
        life: 0.34 + Math.random() * 0.42,
        dx: (Math.random() - 0.5) * 8,
        dy: Math.random() * 6,
        dz: (Math.random() - 0.5) * 9,
      })
    if (particles.length > 220) particles.splice(0, particles.length - 220)
  }

  function effect(event, game, value) {
    const enemyX = game.attackSide * spacing
    const bridgeX = game.bridgeSide * spacing
    function shock(x, z, size) {
      rings.push({ x, z, size, age: 0 })
    }
    if (event === 'shot') {
      flash = 0.08
      if (game.daily?.rule === 'crit' && value.crit && value.attack) {
        burst(enemyX, -game.distance, false, 50, true, 4)
        burst(enemyX - 2.4, -game.distance - 2, true, 48, false, 3)
        burst(enemyX + 2.4, -game.distance - 2, false, 48, false, 3)
        shock(enemyX, -game.distance, 4)
      }
      const volley = (side, strength, end) => {
        if (strength <= 0) return
        const n = Math.max(1, Math.round(Math.min(13, game.team) * strength))
        for (let j = 0; j < n; j++) {
          const offset = (Math.random() - 0.5) * 2.1
          bullets.push({
            x: game.x + offset,
            z: -Math.random() * 1.7,
            end,
            goal: side * spacing + offset * 0.8,
            crit: value.crit,
            counter: value.counter,
            bridge: side === game.bridgeSide,
          })
        }
      }
      volley(game.attackSide, value.attack, game.distance)
      volley(game.bridgeSide, value.bridge, 10 + game.charge * 19)
    }
    if (event === 'break') {
      shock(enemyX, -game.distance, 7)
      burst(enemyX, -game.distance, false, 90, true)
      shake = 0.34
    }
    if (event === 'emp') {
      shock(game.x, 0, 18)
      burst(enemyX, -game.distance, true, 80)
      shake = 0.28
    }
    if (event === 'dodge') {
      shock(game.x, 0, 2.4)
      burst(game.x, 0, true, 24)
    }
    if (event === 'strike') {
      shock(value * spacing, 0, 3.8)
      burst(value * spacing, 0, false, 48, true)
    }
    if (['gate', 'bonus', 'shield', 'boost', 'block', 'revive', 'coins'].includes(event)) {
      burst(game.x, 0, event !== 'coins', event === 'bonus' ? 62 : 14)
      shock(game.x, 0, event === 'bonus' ? 4 : 1.55)
    }
    if (event === 'bonus') {
      shock(bridgeX, -12, 5)
      burst(bridgeX, -11, false, 76)
    }
    if (event === 'pop' || event === 'win') {
      shake = event === 'win' ? 0.48 : 0.17
      shock(enemyX, -game.distance, game.boss ? 8 : 4)
      burst(enemyX, -game.distance, false, event === 'win' ? 122 : 56, true)
    }
    if (event === 'hit') {
      shake = 0.28
      burst(game.x, 0, false, 32)
    }
  }

  function effects(dt) {
    rings = rings.filter((r) => {
      r.age += dt * 2.7
      if (r.age >= 1) return false
      const radius = r.size * (1 - (1 - r.age) ** 3)
      ring(r.x, 0.2, r.z, radius, radius, 1, 0, -Math.PI / 2)
      return true
    })
    bullets = bullets.filter((b) => {
      const travel = dt * 56
      b.x += (b.goal - b.x) * Math.min(1, travel / Math.max(0.001, b.end + b.z))
      b.z -= travel
      if (b.z < -b.end) {
        burst(b.x, b.z, false, b.crit ? 7 : 2)
        return false
      }
      const dx = (b.goal - b.x) / Math.max(0.02, b.end + b.z)
      const yaw = -Math.atan(dx)
      const s = b.crit || b.counter ? 0.21 : 0.092
      shot(b.x, 1, b.z, s, s, 1.25, yaw)
      const streak = b.bridge ? bridgeTrail : b.counter ? counterTrail : trail
      streak(b.x, 1, b.z + 0.13, s * 1.72, s * 1.45, 1.85, yaw)
      return true
    })
    particles = particles.filter((p) => {
      p.life -= dt
      p.x += dt * p.dx
      p.y += dt * p.dy
      p.dy -= dt * 15
      p.z += dt * p.dz
      if (p.life < 0 || p.y < 0) return false
      const size = p.life * (p.red ? 0.53 : 0.23)
      const draw = p.red ? shard : p.cyan ? bits : sparks
      draw(p.x, p.y, p.z, size, size * 1.6, size, p.x, p.z)
      return true
    })
  }

  function drawLanes(g, t, rise) {
    const shift = home ? 0 : g.road % 6
    for (let i = -2; i < 21; i++) {
      const z = shift - i * 6
      deck(0, 0, z)
      if (i >= 2) for (const side of [-1, 1]) edge(1.65 * side, 0, -6 * i + 1)
      if (i >= 0 && i < 10) {
        for (const side of [-1, 1]) beam(5.22 * side, 1.04, z + 2.78, 1.52, 1.1, 1)
      }
    }
    const first = home ? 6.6 : 6.25
    const x = home ? 3.33 : spacing * g.bridgeSide
    if (home) {
      for (let i = 0; i < 12; i++) {
        const z = -first - i * 4.25
        plus(-3.33, 1.02, z, 2.88, 1.58, 1, 0, -0.24)
        shadow(-3.33, 0.034, z, 1.54, 0.56, 1, 0, -Math.PI / 2)
      }
    } else {
      for (const tile of g.tiles) {
        if (tile.taken || tile.z > 6) continue
        const xx = tile.side * spacing,
          z = tile.z
        const k = Math.max(0.08, Math.min(1, 1.3 - z * 0.2))
        const tilt = Math.max(0, Math.min(1, (z + 4) / 3))
        loot[tile.kind](xx, (0.76 - 0.74 * tilt) * k + 0.05, z, 2.51, 1.38 * k, 1, 0, -0.42 - tilt * 1.14)
        shadow(xx, 0.034, z, 1.43, 0.56, 1, 0, -Math.PI / 2)
        if (z < 0 && z > -14) beam(xx, 0.48, z + 0.1, 3.6, 1.4, 1)
      }
      for (let j = 0; j < 7; j++) {
        const z = (g.road % 4.8) - j * 4.8
        for (const s of [-1, 1])
          chevron(g.attackSide * spacing + s * 0.42, 0.056, z, 0.12, 0.036, 1.14, s * 0.91)
      }
      for (let j = 0; j < 30; j++) {
        const z = ((t * (g.boost > 0 ? 37 : 16) + j * 8.01) % 48) - 38
        const side = j % 2 ? 1 : -1
        stream(side * (5.6 + ((j * 19) % 26) * 0.32), 0.25 + (j % 5), z, 0.04, 0.04, g.boost > 0 ? 3.5 : 0.85)
      }
    }
    const end = first + 3.1 + g.charge * 19
    const flow = home ? 0 : g.road % 0.7
    for (let i = home ? 2 : -11; i < end / 0.7 + 3; i++) board(x, 0, -i * 0.7 + flow, 1, rise, 1)
    wheel(x, 1.22 * rise, -end - 1.1, 1, rise, 1, Math.PI / 2, 0, g.charge * 20 + g.road * 0.9)
    const panel = home ? times : bridgePanel(g.bridgeLabel)
    if (home) {
      panel(x, 1.48, -first, 2.9, 1.65, 1, 0, -0.24)
      flare(x, 1.05, -first - 0.8, 4.6, 3.8, 1)
    } else {
      const cycle = (g.road + 3.1) % 9
      for (let j = 0; j < 2; j++) {
        const z = cycle - 9 * j - 1
        const k = Math.min(1, (8 - z) / 3, (11 + z) / 2.5) * rise
        if (k <= 0) continue
        const tilt = Math.max(0, Math.min(1, (z + 6) / 3))
        panel(x, (1.4 - tilt * 0.92) * rise, z, 2.68 * k, 1.55 * k, 1, 0, -0.28 - tilt * 1.29)
      }
      const front = -end + 0.3
      flare(x, 1.12, front - 0.5, 3.6, 2.7 * rise, 1)
      bar(x, 2.66, front, 2.86, 0.24 * rise, 0.11)
      fill(x - 1.4 + 1.4 * g.charge, 2.66, front + 0.08, 2.8 * g.charge, 0.16 * rise, 0.07)
    }
    for (const side of g.danger) {
      const x = side * spacing
      const z = -g.distance * Math.min(1, g.attack / g.warningTime)
      rocket(x, 1.3, z, 3.7, 3.7, 1)
      stripe(x, 1.35, z, 0.48, 0.48, 1.45)
      shot(x, 1.36, z, 0.3, 0.3, 1.6)
      damage.opacity = 0.4 + Math.sin(t * 22) * 0.2
      warning(x, 0.52, -7, 3.25, 28, 1, 0, -Math.PI / 2)
      for (let j = 0; j < 12; j++)
        for (const s of [-1, 1]) {
          stripe(x + s * 0.61, 0.54, 5 - j * 2, 0.21, 0.05, 1.48, s * 0.96)
        }
    }
  }

  function drawTeam(g, t, rise) {
    if (!g.team) {
      counter.style.visibility = 'hidden'
      return
    }
    counter.style.visibility = 'visible'
    if (g.shield) shield(g.x, 0.48, 0, 2.22, 1.72, 2.12)
    if (flash > 0 && !home) muzzle(g.x, 1, -1.23, 3.5, flash * 21, 1)
    const count = g.team
    const scale = home ? Math.min(1.12, 4.45 / Math.sqrt(count)) : Math.min(0.83, 3.11 / Math.sqrt(count))
    const cols = Math.ceil(Math.sqrt(count * 1.35))
    const rows = Math.ceil(count / cols)
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / cols)
      const width = Math.min(cols, count - row * cols)
      const offset = (i % cols) - (width - 1) / 2
      const x = g.x + offset * scale * (home ? 0.96 : 0.92)
      const z =
        (row - (rows - 1) / 2) * scale * 0.91 + offset ** 2 * 0.04 * scale + 0.05 * Math.sin(i + t * 6)
      const surface = home
        ? 0
        : rise * 0.4 * T.MathUtils.clamp((1.64 - Math.abs(x - g.bridgeSide * spacing)) / 0.38, 0, 1)
      const y = surface + 0.04 + Math.abs(Math.sin(t * (home ? 2.8 : 12) + i * 2)) * (home ? 0.07 : 0.15)
      ally(x, y, z, scale, scale, scale, (g.x - g.target) * 0.044)
      shadow(x, 0.04 + surface, z, scale * 0.54, scale * 0.4, 1, 0, -Math.PI / 2)
    }
    point.set(g.x, scale * 1.65 + (home ? 0 : 0.32), -(rows - 1) * scale * 0.5).project(camera)
    counter.style.left = (point.x * 0.5 + 0.5) * 100 + '%'
    counter.style.top = (0.5 - point.y * 0.5) * 100 + '%'
    counter.classList.toggle('max', g.team === 99)
    const num = counter.querySelector('b')
    if (+num.textContent !== g.team) num.textContent = g.team
  }

  function drawEnemies(g, t) {
    if (g.status !== 'fight') return
    const center = home ? 0 : g.attackSide * spacing
    const enter = home ? 0 : 15 * (1 - g.arrival) ** 3
    const n = home ? 23 : Math.ceil((g.size * g.health) / g.maxHealth)
    if (g.boss || home) {
      const z = home ? -21 : -g.distance - enter
      const s = home ? 3.5 : 2.68
      giant(
        center,
        0.18 + Math.sin(t * 4) * 0.16,
        z,
        s,
        s,
        s,
        Math.sin(t * 3) * 0.08,
        Math.sin(t * 5) * 0.045 - 0.4 * g.stagger,
      )
      shadow(center, 0.04, z, 2.8, 1.6, 1, 0, -Math.PI / 2)
      for (const x of [-1, 1]) flare(center + x * s * 0.16, s * 1.12, z + 1.4, 1.35, 0.8, 1)
      if (g.secondPhase) {
        for (let i = 0; i < 5; i++) {
          const a = t * 3 + (i * 2 * Math.PI) / 5
          rocket(center + Math.cos(a) * 2.1, 2.1 + Math.sin(a) * 0.6, z + Math.sin(a) * 2.1, 1.3, 1.3, 1)
        }
      }
      if (g.boss) return
    }
    const columns = home ? 4 : g.variant === 'armor' ? 3 : 4
    for (let j = 0; j < n; j++) {
      const row = Math.floor(j / columns)
      const num = Math.min(columns, n - row * columns)
      const x = center + ((j % columns) - (num - 1) / 2) * 0.8 + Math.sin(j * 4) * 0.09
      const z = -enter - (home ? 10 : g.distance) - row * 0.97 - Math.cos(j * 2.7) * 0.23
      const y = 0.06 + 0.14 * Math.abs(Math.sin(t * 10 + j))
      const scale = g.variant === 'armor' && !home ? 1.06 : 0.84
      foe(x, y, z, scale, scale, scale, Math.sin(t * 6 + j) * 0.11, 0, Math.sin(t * 10 + j) * 0.07)
      shadow(x, 0.045, z, 0.48, 0.36, 1, 0, -Math.PI / 2)
    }
  }

  function render(g, t, dt) {
    for (const mesh of batches) mesh.count = 0
    flash = Math.max(0, flash - dt)
    shake = Math.max(0, shake - dt)
    camera.position.x = shake * (Math.random() - 0.5)
    camera.updateMatrixWorld()
    const rise = home ? 1 : g.status === 'clear' ? Math.max(0.01, g.wait / 0.82) : 1 - (1 - g.arrival) ** 3
    drawLanes(g, t, rise)
    drawEnemies(g, t)
    drawTeam(g, t, rise)
    laser.color.set(g.boost > 0 ? 0x00edff : 0xff9a22)
    effects(dt)
    for (const mesh of batches) mesh.instanceMatrix.needsUpdate = true
    renderer.render(scene, camera)
  }
  return {
    resize,
    render,
    effect,
    skin(id) {
      ally.replace(robot(false, false, skins[id]))
    },
    reset() {
      bullets = []
      particles = []
      rings = []
      shake = 0
      flash = 0
    },
  }
}
