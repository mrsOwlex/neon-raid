// The distant coast stays still as the 3D bridge moves beneath the squad.
export function paintSky(canvas, horizon, district) {
  const scale = Math.min(devicePixelRatio, 2)
  const w = innerWidth,
    h = innerHeight,
    sea = h * horizon
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  let seed = 1201 + district
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function gradient(y, bottom, colors) {
    const grad = c.createLinearGradient(0, y, 0, bottom)
    colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v))
    rect(0, y, w, bottom - y, grad)
  }
  function halo(x, y, r, color) {
    const halo = c.createRadialGradient(x, y, 0, x, y, r)
    halo.addColorStop(0, color)
    halo.addColorStop(1, 'transparent')
    rect(x - r, y - r, 2 * r, 2 * r, halo)
  }
  gradient(0, sea, ['#101135', '#262066', '#6539ad', '#d453aa', '#ff977b'])
  for (let i = 0; i < w / 3; i++) {
    const x = rand() * w,
      y = rand() * sea,
      s = rand() ** 3 * 1.7 + 0.3
    rect(x, y, s, s, '#fff9')
    if (s > 1.92) {
      rect(x - 3, y + 0.5, 8, 1, '#fff9')
      rect(x + 0.5, y - 3, 1, 8, '#fff9')
      halo(x, y, 9, '#ffb3ffb0')
    }
  }
  const r = Math.min(h * 0.116, w * 0.23),
    center = sea - r * 0.14
  c.globalCompositeOperation = 'screen'
  halo(w / 2, center, 3.8 * r, '#ff5e39')
  c.save()
  c.beginPath()
  c.arc(w / 2, center, r, 0, Math.PI * 2)
  c.clip()
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    c.rect(0, center - r + (i * r) / 8, w, (r / 8) * (1 - Math.max(0, i - 2) * 0.067) + 0.2)
  }
  c.clip()
  gradient(center - r, center + r * 0.3, ['#fffaae', '#ffca44', '#ff3c56'])
  c.restore()
  for (let i = 0; i < 38; i++) {
    rect(rand() * w, sea * (0.59 + rand() * 0.41), w * rand() * 0.19, rand() * 3, '#ffaf982b')
  }
  c.globalCompositeOperation = 'source-over'
  for (let layer = 0; layer < 3; layer++) {
    const color = ['#a14a9e', '#512d84', '#201d56'][layer]
    for (let x = -30; x < w; ) {
      const size = sea * (0.035 + rand() * 0.085) * (1 + layer * 0.45)
      const distance = Math.min(1, (Math.abs(x + size / 2 - w / 2) / w) * 3)
      const height = sea * (0.08 + rand() ** 2 * 0.46) * distance
      const y = sea - height
      rect(x, y, size, height + 1, color)
      rect(x + size * 0.22, y - size * 0.19, size * 0.65, size * 0.22, color)
      rect(x + size * 0.5, y - size * 0.6, 1, size * 0.64, color)
      rect(x + size * 0.5 - 1, y - size * 0.6, 3, 2, '#ff8585')
      const neon = rand() < 0.5 ? '#ff509c' : '#28caff'
      if (rand() < 0.4) rect(x + 1, y + 1, 2, height * 0.65, neon)
      for (let j = 3; j < height; j += 5) {
        if (rand() < 0.55) rect(x + size * 0.36, y + j, size * 0.48, 1.8, neon + '8c')
      }
      x += size * (0.84 + rand() * 0.75)
    }
  }
  gradient(sea, h, ['#bb65b8', '#3856ae', '#1a3883', '#0e2151', '#080e29'])
  c.globalCompositeOperation = 'screen'
  halo(w / 2, sea, h * 0.42, '#fa7639')
  for (let i = 0; i < w * 4; i++) {
    const d = rand() ** 1.9,
      y = sea + d * (h - sea),
      x = rand() * w
    const light = Math.abs(x - w / 2) < r * (0.8 + rand()) ? '#ff9348' : rand() < 0.52 ? '#ff4db4' : '#39baff'
    c.globalAlpha = rand() ** 3 * 0.62 * (1 - d)
    rect(x, y, (5 + rand() * 42) * (0.3 + d * 3), rand() * 2.2 + 0.65, light)
  }
  canvas.style.filter = 'hue-rotate(' + [0, 38, -28, 76][district % 4] + 'deg)'
}
