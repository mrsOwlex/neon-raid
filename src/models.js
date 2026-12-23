import * as T from 'three'

// Bake the flat shading into each model once, then draw the whole squad in one pass.
function model(draw) {
  const vertices = [],
    colors = [],
    indices = []
  function box(x, y, z, w, h, d, paint, bevel = 0, tilt = 0) {
    const n = bevel ? 3 : 1
    const cube = new T.BoxGeometry(w, h, d, n, n, n)
    const p = cube.attributes.position
    const base = vertices.length / 3
    const color = new T.Color(paint)
    const radius = Math.min(bevel, w * 0.48, h * 0.48, d * 0.48)
    const half = new T.Vector3(w / 2, h / 2, d / 2)
    const edge = half.clone().subScalar(radius)
    const point = new T.Vector3()
    const normal = new T.Vector3()
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i)
      normal.fromBufferAttribute(cube.attributes.normal, i)
      if (radius) {
        for (const k of ['x', 'y', 'z']) {
          if (Math.abs(point[k]) < half[k] * 0.8) point[k] = Math.sign(point[k]) * edge[k]
        }
        const inner = point.clone().clamp(edge.clone().negate(), edge)
        normal.copy(point).sub(inner).normalize()
        point.copy(inner).addScaledVector(normal, radius)
      }
      vertices.push(
        x + point.x * Math.cos(tilt) - point.y * Math.sin(tilt),
        y + point.x * Math.sin(tilt) + point.y * Math.cos(tilt),
        z + point.z,
      )
      const lit = 0.63 + normal.y * 0.42 - normal.x * 0.19 - normal.z * 0.14
      colors.push(color.r * lit, color.g * lit, color.b * (lit + 0.13))
    }
    for (const id of cube.index.array) indices.push(id + base)
    cube.dispose()
  }
  draw(box)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  return geometry
}

export function robot(enemy = false, boss = false, skin, zone = 0) {
  return model((box) => {
    const armor = enemy ? (boss ? ['#ff2547', '#ab37fc', '#ff5212', '#01e4ac'][zone] : '#ff2547') : skin.color
    const trim = enemy ? '#ff7047' : skin.light
    const suit = '#151835',
      metal = '#353a63'
    const front = enemy ? 1 : -1
    box(0, 0.52, 0, 0.54, 0.56, 0.4, armor, 0.085)
    box(0, 0.29, 0, 0.56, 0.13, 0.43, suit)
    box(0, 0.82, 0, 0.38, 0.16, 0.32, suit)
    box(0, 1.08, 0, 0.77, 0.59, 0.65, armor, 0.145)
    box(0, 1.05, front * 0.292, 0.69, 0.32, 0.14, suit, 0.06)
    box(0, 1.07, -front * 0.32, 0.46, 0.075, 0.025, trim)
    box(0, 1.37, 0, 0.22, 0.025, 0.42, trim)
    for (const s of [-1, 1]) {
      box(s * 0.4, 1.02, 0, 0.09, 0.23, 0.22, metal, 0.03)
      box(s * 0.41, 0.64, 0, 0.24, 0.31, 0.41, armor, 0.08)
      box(s * 0.43, 0.5, front * 0.19, 0.22, 0.2, 0.3, suit, 0.04)
      box(s * 0.16, 1.065, front * 0.37, 0.21, 0.066, 0.02, enemy ? '#fff145' : '#89ffff', 0, s * 0.23)
      box(s * 0.155, 0.16, 0, 0.245, 0.31, 0.285, suit, 0.035)
      box(s * 0.155, 0.09, front * 0.05, 0.26, 0.17, 0.38, armor, 0.04)
      if (boss) {
        box(s * 0.48, 1.33, 0, 0.16, 0.52, 0.23, '#ffd43d', 0.045, -s * (0.43 + zone * 0.3))
        if (zone > 0) box(s * 0.32, 1.44, 0.15, 0.13, 0.32, 0.13, trim, 0.04, -s * 0.43)
        if (zone === 2) box(s * 0.69, 1.02, 0, 0.18, 0.39, 0.19, '#ffb32a', 0.04, -s * 0.12)
        if (zone === 3) box(s * 0.78, 0.87, -0.08, 0.12, 0.92, 0.19, '#87ffe4', 0.03, -s * 0.21)
        box(s * 0.58, 0.67, 0, 0.43, 0.48, 0.59, metal, 0.08)
        box(s * 0.59, 0.7, 0.32, 0.28, 0.22, 0.2, '#ff5533')
        box(s * 0.59, 0.7, 0.43, 0.17, 0.15, 0.035, '#fff291')
      }
    }
    if (!enemy) {
      box(0, 0.59, 0.245, 0.43, 0.45, 0.21, suit, 0.05)
      box(0, 0.61, 0.36, 0.28, 0.24, 0.045, '#265baf')
      box(0, 0.65, 0.39, 0.2, 0.055, 0.02, '#7fffff')
      box(0.425, 0.61, -0.41, 0.2, 0.22, 0.76, metal, 0.035)
      box(0.425, 0.64, -0.83, 0.14, 0.12, 0.19, '#79ffff')
    } else {
      box(0, 0.59, 0.2, 0.32, 0.23, 0.05, suit)
      box(0, 0.59, 0.24, 0.16, 0.14, 0.04, '#ffe871')
    }
  })
}

export const road = model((box) => {
  box(0, -0.4, 0, 10.8, 0.78, 6, '#24244c')
  box(0, -0.05, 0, 9.95, 0.1, 5.96, '#484574')
  for (const s of [-1, 1]) box(s * 1.65, 0.008, 0, 0.065, 0.012, 2.7, '#aaa7d2')
  for (const s of [-1, 1]) {
    box(s * 4.79, 0.02, 0, 0.09, 0.02, 6, '#99adf6')
    box(s * 4.3, 0.01, 0, 0.025, 0.02, 6, '#252742')
    box(s * 5.22, 0.16, 0, 0.45, 0.52, 5.97, '#514f89')
    box(s * 5.22, 0.44, 0, 0.48, 0.075, 5.96, '#171939')
    box(s * 5.22, 0.49, 0, 0.24, 0.05, 5.85, '#ff589f')
    box(s * 5.22, 0.55, 2.78, 0.52, 0.95, 0.42, '#20274c')
    box(s * 5.22, 1.04, 2.78, 0.5, 0.13, 0.42, '#6cfcff')
    box(s * 5.22, 0.29, 2.55, 0.29, 0.49, 0.05, '#33e7ff')
    box(s * 4.56, 0.022, 0, 0.12, 0.025, 1.3, '#f97dcd')
    for (let j = 0; j < 3; j++) box(s * (3.25 + j * 0.24), 0.025, 2.55, 0.13, 0.025, 0.26, '#7878ae')
  }
})

export const plank = model((box) => {
  box(0, 0.18, 0, 2.8, 0.34, 0.65, '#ef6a1a', 0.06)
  box(0, 0.36, 0, 2.72, 0.05, 0.51, '#ffb537')
  for (const s of [-1, 1]) box(s * 1.1, 0.38, 0, 0.14, 0.08, 0.68, '#743648')
})
export const reel = model((box) => {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    box(Math.sin(a) * 0.78, Math.cos(a) * 0.78, 0, 0.44, 0.28, 2.8, i % 2 ? '#ff9023' : '#ffb739', 0.04, -a)
  }
  box(0, 0, 0, 1.34, 1.34, 2.75, '#ad4426', 0.4)
  for (const s of [-1, 1]) box(0, 0, s * 1.4, 0.74, 0.74, 0.08, '#ffcd63', 0.23)
})
export const divider = model((box) => {
  box(0, 0.14, 0, 0.14, 0.28, 5.97, '#181c48')
  box(0, 0.31, 0, 0.11, 0.08, 5.95, '#54deff')
})
export const cube = new T.BoxGeometry()
