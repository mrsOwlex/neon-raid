import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

// Install a complete game version atomically, including Vite's hashed output.
const files = readdirSync('dist', { recursive: true })
  .filter((name) => /\.(js|css|svg|png|woff2|webmanifest)$/.test(name))
  .map((name) => '/' + name.replaceAll('\\', '/'))
const version = files.filter((name) => name.startsWith('/assets/')).join('-')
const worker = readFileSync('src/service-worker.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  'const cacheName=' +
    JSON.stringify('neon-raid-' + version) +
    '\n' +
    'const files=' +
    JSON.stringify(['/', ...files]) +
    '\n' +
    worker,
)
