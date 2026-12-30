import {
  Battle,
  buy,
  cost,
  newProfile,
  districts,
  bosses,
  upgrades,
  skins,
  share,
  spacing,
  sides,
  perks,
  kits,
  lastLevel,
  recordWin,
} from './game.js'
import { dailyBattle, dailyRecord, dayKey, resultText, score } from './daily.js'
import { duelHash, readDuel, standing, verdict } from './duel.js'
import { partyMode } from './party-ui.js'
import { createView } from './view.js'
import { sound, unlock } from './sound.js'

const $ = (selector) => document.querySelector(selector)
const coin = '<svg><use href="#coin"/></svg>'
const saveKey = 'neon-raid-v1'
const profile = newProfile()
try {
  Object.assign(profile, JSON.parse(localStorage.getItem(saveKey)))
} catch {}
profile.unlocked = Math.max(profile.level, profile.unlocked)
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(profile))
  } catch {}
}
function play(name) {
  if (profile.sound) sound(name)
}
const dialog = $('dialog')
let mode = 'home',
  game,
  time = 0,
  pointer
let toast, resultTimer
const number = (n) => String(n).padStart(2, '0')
$('#guide').innerHTML =
  sides
    .map(
      (side) =>
        `<button data-lane="${side}"><span></span><b class="pips" aria-hidden="true"></b><i></i></button>`,
    )
    .join('') + '<div class="rail"><i></i></div>'
const pads = [...document.querySelectorAll('#guide button')]
await Promise.all([document.fonts.load('900 24px Barlow'), document.fonts.load('italic 900 48px Raid')])
const view = createView()
view.skin(profile.skin)
$('#skins').onclick = () => {
  const choices = skins
    .map(({ name, color, level }, i) => {
      const locked = level > profile.unlocked
      const state = locked ? 'Level ' + level : profile.skin === i ? 'Aktiv' : 'Wählen'
      return `<button class="skin" data-id="${i}" ${locked ? 'disabled' : ''}>
      <i style="background:${color}"></i>${name}<b>${state}</b></button>`
    })
    .join('')
  openDialog('Hangar', 'Teamfarben', choices, 'Zurück', () => {})
  for (const button of document.querySelectorAll('.skin'))
    button.onclick = () => {
      profile.skin = Number(button.dataset.id)
      save()
      view.skin(profile.skin)
      dialog.close()
      announce(skins[profile.skin].name)
    }
}

function announce(label, bad = false) {
  if (game?.warning != null && !bad) return
  const node = $('#feedback')
  node.textContent = label
  node.style.color = bad ? '#ff6481' : ''
  toast?.cancel()
  toast = node.animate(
    [
      { opacity: 1, translate: '0 10px' },
      { opacity: 1, offset: 0.71 },
      { opacity: 0, translate: '0 -24px' },
    ],
    { duration: 970, fill: 'forwards' },
  )
}

function setSound() {
  $('#sound use').setAttribute('href', profile.sound ? '#volume' : '#mute')
  $('#sound').setAttribute('aria-label', profile.sound ? 'Ton aus' : 'Ton an')
}
$('#sound').onclick = () => {
  profile.sound = !profile.sound
  if (profile.sound) {
    unlock()
    play('gate')
  }
  setSound()
  save()
}
setSound()

function openDialog(tag, title, body, action, accept, back) {
  $('dialog section').innerHTML = `<small>${tag}</small><h2>${title}</h2>${body}
    <button class="action">${action}</button>${back ? '<button class="secondary">Zur Basis</button>' : ''}`
  $('dialog .action').onclick = () => {
    dialog.close()
    accept()
  }
  if (back)
    $('dialog .secondary').onclick = () => {
      dialog.close()
      home()
    }
  dialog.showModal()
}
dialog.oncancel = (e) => {
  e.preventDefault()
  if (mode === 'draft') return
  if (mode === 'paused') resume()
  else if (mode === 'home') dialog.close()
  else home()
}

function help() {
  openDialog(
    'Neon Raid',
    'So spielst du',
    `
    <p>Zieh unten mit dem Daumen. Zwischen zwei Spuren teilst du deine Feuerkraft.</p>
    <article><b>+1</b><span>Sammle Bots, Schilde und Münzen. Vier Bots aus Toren füllen die Punkte und starten Schnellfeuer.</span></article>
    <article><b>⊕</b><span>Dein Team feuert automatisch. Stoppe die Horde und weiche roten Feldern aus.</span></article>
    <article><b>×2</b><span>Lade die Brücke für neue Bots. Bei 99 Bots löst du eine Schockwelle aus.</span></article>
    <p>Ausweichen verdoppelt den Schaden der nächsten vier Angriffssalven.</p>`,
    'Los geht’s',
    start,
  )
}

function preview(game) {
  const { attack, loot } = game.nextLanes || { attack: game.attackSide, loot: game.lootSide }
  return (
    `<div class="next"><small>${game.nextLanes ? 'Als Nächstes' : 'Startspuren'}</small>` +
    sides
      .map((s) => (s === attack ? '<b>Angriff</b>' : s === loot ? '<b>Beute</b>' : '<b>Brücke</b>'))
      .join('') +
    '</div>'
  )
}

function draft(opening = false) {
  mode = 'draft'
  pointer = null
  toast?.cancel()
  $('#feedback').textContent = ''
  const cards = (opening ? Object.keys(kits) : game.choices)
    .map((key, i) => {
      const [icon, name, description] = (opening ? kits : perks)[key]
      return `<button class="perk" data-perk="${key}" style="--delay:${i * 50}ms"><i>${icon}</i><span><b>${name}</b>${description}</span></button>`
    })
    .join('')
  const hint = standing(game) || 'Gilt bis zum Ende dieses Runs.'
  $('dialog section').innerHTML =
    `<small>${opening ? 'Level ' + number(game.level) : 'Welle ' + game.wave + ' geschafft'}</small><h2>${opening ? 'Wähle deinen Stil' : 'Wähle ein Extra'}</h2><p>${opening && game.replay ? 'Wiederholung · 35 % der Münzen' : hint}</p>${cards}${preview(game)}`
  dialog.showModal()
  const ready = performance.now() + 300
  for (const button of document.querySelectorAll('.perk')) {
    button.onclick = () => {
      if (performance.now() < ready) return
      dialog.close()
      mode = 'running'
      play('buy')
      if (opening) {
        game.equip(button.dataset.perk)
        announce(kits[game.kit][1])
      } else game.choose(button.dataset.perk)
      last = performance.now()
      updateHud()
    }
  }
}

const seconds = (t) => t.toFixed(1).replace('.', ',') + ' s'
function campaign() {
  let elite = profile.level > 12
  function page() {
    const stages = districts
      .map((name, i) => {
        const missions = [1, 2, 3]
          .map((n) => {
            const level = (elite ? 12 : 0) + i * 3 + n
            const best = profile.records[level]
            const locked = level > profile.unlocked
            return `<button data-stage="${level}" class="${level === profile.level ? 'chosen' : ''}" ${locked ? 'disabled' : ''}>
          ${number(level)}<small>${best ? seconds(best) : locked ? 'Gesperrt' : 'Start'}</small>
        </button>`
          })
          .join('')
        return `<h3>${name}</h3><div class="missions">${missions}</div>`
      })
      .join('')
    openDialog(
      Object.keys(profile.records).length + ' / ' + lastLevel + ' geschafft',
      'Kampagne',
      `<button class="chapter">${elite ? '‹' : '›'} ${elite ? 'Elite · 13 – 24' : 'Standard · 01 – 12'}</button>${stages}`,
      'Zurück',
      () => {},
    )
    $('.chapter').onclick = () => {
      elite = !elite
      page()
    }
    for (const button of document.querySelectorAll('[data-stage]'))
      button.onclick = () => {
        profile.level = Number(button.dataset.stage)
        save()
        home()
      }
  }
  page()
}
$('.stage').onclick = campaign

function shopCards() {
  return Object.entries(upgrades)
    .map(([key, { name, effect }]) => {
      const price = cost(profile, key)
      const max = profile[key] >= 10
      return `<button class="upgrade" data-key="${key}" title="${effect}" aria-label="${name}, Stufe ${profile[key] + 1}, ${max ? 'Maximum' : effect + ', ' + price + ' Münzen'}">
      <small>Lv.${profile[key] + 1}</small><img src="/${key}.svg" alt=""><b>${name}</b>
      <span class="price ${price > profile.money ? 'expensive' : ''}">${max ? 'MAX' : coin + price}</span>
    </button>`
    })
    .join('')
}

function showShop() {
  $('#money').textContent = profile.money
  $('#shop').innerHTML = shopCards()
}
function purchase(e) {
  const key = e.target.closest('button')?.dataset.key
  if (!key) return
  const report = (label) => {
    if (dialog.open) $('#receipt').textContent = label
    else announce(label)
  }
  if (profile[key] >= 10) return report('Maximum erreicht')
  if (!buy(profile, key)) return report('Noch ' + (cost(profile, key) - profile.money) + ' Münzen nötig')
  unlock()
  play('buy')
  save()
  if (mode === 'home') game = new Battle(profile)
  showShop()
  if (dialog.open) {
    $('#workshop').innerHTML = shopCards()
    $('#wallet').textContent = profile.money
  }
  report(upgrades[key].effect)
}
$('#shop').onclick = purchase

function home() {
  clearTimeout(resultTimer)
  mode = 'home'
  dialog.close()
  toast?.cancel()
  $('#feedback').textContent = ''
  game = new Battle(profile)
  view.reset()
  view.resize(true, game.zone)
  document.body.classList.remove('playing')
  $('#info use').setAttribute('href', '#help')
  $('#info').setAttribute('aria-label', 'Spielanleitung')
  $('.stage').innerHTML = `<b>Level ${number(profile.level)}</b><span></span>${districts[game.zone]} ›`
  $('.balance use').setAttribute('href', '#coin')
  showShop()
}

function stats(record) {
  return `<p>★ Rekord ${record.best.toLocaleString('de-DE')} · ${record.attempts} ${record.attempts === 1 ? 'Versuch' : 'Versuche'}</p>`
}

const party = partyMode({ home, openDialog, launch, onEvent, preview })

function showDaily(duel = null) {
  const now = new Date()
  const run = dailyBattle(duel?.date ?? now, onEvent)
  run.daily.duel = duel
  const { day, label, name, rule } = run.daily
  const [icon, kit, description] = kits[run.kit]
  openDialog(
    (day === dayKey(now) ? 'Heute' : 'Gestern') + ' · ' + label + ' · ' + bosses[run.zone],
    duel ? 'Schlag ' + duel.points.toLocaleString('de-DE') + ' Punkte' : name,
    `<article><b>${perks[rule][0]}</b><span>${duel ? name + ' · ' : ''}${perks[rule][2]}</span></article>
     <article><b>${icon}</b><span>${kit} · ${description}</span></article>
     <p>Alle starten mit ${run.team} Bots. Die Werkstatt bleibt zu.</p>
     ${stats(dailyRecord(day))}${preview(run)}
     ${duel ? '' : '<button id="party">Partyrunde</button>'}`,
    'Starten',
    () => {
      if (dayKey(now) !== dayKey(new Date())) return duel ? openLink() : showDaily()
      dailyRecord(day, (record) => record.attempts++)
      launch(run)
    },
    true,
  )
  if (!duel) $('#party').onclick = () => {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    party.show()
  }
}
$('#today').onclick = () => showDaily()

function start() {
  profile.tutorial = false
  save()
  banked = 0
  launch(new Battle(profile, onEvent))
}

function launch(run) {
  unlock()
  play('start')
  game = run
  view.reset()
  view.resize(false, game.zone)
  mode = 'running'
  pointer = null
  document.body.classList.add('playing')
  $('#info use').setAttribute('href', '#pause')
  $('#info').setAttribute('aria-label', 'Pause')
  $('#level').textContent = game.daily?.label ?? 'LV. ' + number(game.level)
  $('#rule').textContent = game.daily?.name ?? ''
  if (game.daily) $('.balance use').setAttribute('href', '#star')
  view.render(game, time, 0)
  if (!game.daily) draft(true)
  last = performance.now()
  updateHud()
}

function onEvent(event, value) {
  view.effect(event, game, value)
  play(event)
  switch (event) {
    case 'break':
      announce(game.zone === 3 ? 'Spurtausch!' : 'Panzer gebrochen!')
      break
    case 'emp':
      announce('EMP!')
      break
    case 'pop':
      announce('Nächste Spuren')
      break
    case 'boost':
      announce('Schnellfeuer!')
      break
    case 'bonus':
      announce('+' + value + ' Bots!')
      break
    case 'block':
      announce('Block!')
      break
    case 'revive':
      announce('Zweite Chance!')
      break
    case 'coins':
      bankReward()
      break
    case 'draft':
      draft()
      break
    case 'boss':
      announce(bosses[game.zone], true)
      break
    case 'wave':
      announce('Spurwechsel!')
      break
    case 'dodge':
      announce(game.counter === 8 ? 'Perfekt! ×8' : 'Konter ×4')
      break
    case 'warning':
      announce(game.targeted ? 'Ausweichen!' : 'Rot meiden!', true)
      break
    case 'hit':
      announce('−' + value + ' Bots', true)
      break
    case 'win':
    case 'lose':
      finish(event === 'win')
      break
  }
}

let banked = 0
function bankReward() {
  profile.money += game.money - banked
  banked = game.money
  save()
}
async function shareResult({ currentTarget }) {
  const fallback = $('#shareText')
  const url = location.origin + location.pathname + duelHash(game)
  const text = resultText(game) + '\nSchlägst du mich? ' + url
  try {
    if (navigator.share) return await navigator.share({ text })
    await navigator.clipboard.writeText(text)
    currentTarget.textContent = 'Kopiert!'
  } catch (error) {
    if (error.name !== 'AbortError') fallback.textContent = text
  }
}

function finishDaily(won) {
  const { day, label, name, duel } = game.daily
  const points = score(game)
  const result = points.toLocaleString('de-DE') + ' Punkte'
  const record = dailyRecord(day, (entry) => (entry.best = Math.max(entry.best, points)))
  resultTimer = setTimeout(() => {
    openDialog(
      label + ' · ' + name,
      duel ? verdict(points, duel.points) : result,
      `${duel ? `<p>Du · ${result} gegen ${duel.points.toLocaleString('de-DE')}</p>` : ''}
       <p>${won ? bosses[game.zone] + ' besiegt!' : 'Überrannt'} · ${game.wave - 1}/${game.waves} Wellen</p>
       <p>Schaden zählt anteilig · 1.000 je Welle · 2.000 beim Boss · 1.000 für den Sieg · 10 je Bot im größten Team und am Ziel</p>
       ${stats(record)}
       <button id="share">${duel ? 'Revanche teilen' : 'Ergebnis teilen'}</button><p id="shareText"></p>`,
      'Nochmal',
      duel ? openLink : () => showDaily(),
      true,
    )
    $('#share').onclick = shareResult
  }, 650)
}

function finish(won) {
  mode = 'result'
  toast?.cancel()
  $('#feedback').textContent = ''
  if (game.daily?.party) {
    party.finish(game)
    resultTimer = setTimeout(party.show, 650)
    return
  }
  if (game.daily) return finishDaily(won)
  const final = won && game.level === lastLevel
  const unlocked =
    won && game.level === profile.unlocked && skins.find((item) => item.level === game.level + 1)
  const record = won && recordWin(profile, game.level, game.time)
  bankReward()
  const title = final ? 'Alle Brücken frei!' : won ? 'Brücke frei!' : 'Überrannt'
  const result = won
    ? bosses[game.zone] + ' besiegt · ' + game.team + ' Bots übrig'
    : game.boss
      ? 'Der Boss hat dich erwischt.'
      : 'Welle ' + game.wave + ' von ' + game.waves
  const message = final
    ? '24 von 24 geschafft. Schlägst du deine Bestzeiten?'
    : unlocked
      ? 'Neue Teamfarbe · ' + unlocked.name
      : won
        ? 'Weiter zu Level ' + number(profile.level)
        : 'Werkstatt'
  const timing = won ? `<p>${record ? '★ Bestzeit' : 'Zeit'} · ${seconds(game.time)}</p>` : ''
  resultTimer = setTimeout(() => {
    const workshop = `<p class="wallet">${coin}<b id="wallet">${profile.money}</b> (+${game.money})</p>
        <div id="workshop">${shopCards()}</div><p id="receipt">Upgrades bleiben nach dem Tod.</p>`
    openDialog(
      'Level ' + number(game.level) + ' · ' + districts[game.zone],
      title,
      `<p>${result}</p>${timing}<p>${message}</p>${workshop}`,
      final ? 'Kampagne' : won ? 'Weiter' : 'Neuer Run',
      final
        ? () => {
            home()
            campaign()
          }
        : start,
      true,
    )
    $('#workshop').onclick = purchase
  }, 650)
}

function pause() {
  if (mode !== 'running') return
  mode = 'paused'
  pointer = null
  const active = [game.kit, ...game.perks]
    .map(
      (key) =>
        `<article><b>${(kits[key] || perks[key])[0]}</b><span>${(kits[key] || perks[key])[1]} · ${(kits[key] || perks[key])[2]}</span></article>`,
    )
    .join('')
  openDialog(
    game.daily?.name ?? 'Level ' + number(game.level),
    'Pause',
    `<p>Ziehe unten zum Steuern. Zwischen den Spuren teilst du deine Feuerkraft.</p>${active}`,
    'Weiterspielen',
    resume,
    true,
  )
  if (game.daily?.party) {
    $('dialog .secondary').textContent = 'Zur Übergabe'
    $('dialog .secondary').onclick = party.show
  }
}
function resume() {
  last = performance.now()
  mode = 'running'
  dialog.close()
}

$('#info').onclick = () => (mode === 'home' ? help() : pause())
$('#start').onclick = () => (profile.tutorial ? help() : start())
const steer = (side) => {
  game.target = Math.max(-1, Math.min(1, side)) * spacing
}
function select(e) {
  const width = Math.min(innerWidth * 0.96, innerHeight * 0.7)
  steer(((e.clientX - innerWidth * 0.5) * 3) / width)
}
window.addEventListener('pointerdown', (e) => {
  if (mode !== 'running' || e.target.closest('header,dialog') || !e.isPrimary) return
  pointer = { id: e.pointerId, x: e.clientX, side: game.target / spacing }
})
window.addEventListener('pointermove', (e) => {
  if (mode !== 'running' || pointer?.id !== e.pointerId) return
  const movement = e.clientX - pointer.x
  if (Math.abs(movement) > 4) pointer.drag = true
  if (pointer.drag) steer(pointer.side + movement / (Math.min(innerWidth, innerHeight * 0.72) * 0.27))
})
window.addEventListener('pointerup', (e) => {
  if (pointer?.id !== e.pointerId) return
  if (mode === 'running' && !pointer.drag) select(e)
  pointer = null
})
window.addEventListener('pointercancel', () => {
  pointer = null
})
for (const pad of pads)
  pad.onclick = (e) => {
    if (e.detail === 0) steer(Number(pad.dataset.lane))
  }
window.addEventListener('keydown', (e) => {
  if (dialog.open) return
  if (e.code === 'Escape' || e.code === 'KeyP') {
    pause()
    return
  }
  if (mode === 'home' && e.code === 'Space' && document.activeElement === document.body) {
    e.preventDefault()
    $('#start').click()
  }
  if (mode !== 'running') return
  if (['ArrowLeft', 'KeyA'].includes(e.code)) steer(game.target / spacing - 0.5)
  if (['ArrowRight', 'KeyD'].includes(e.code)) steer(game.target / spacing + 0.5)
  if (['ArrowUp', 'KeyW', 'KeyS', 'Digit2'].includes(e.code)) steer(0)
  if (e.code === 'Digit1') steer(-1)
  if (e.code === 'Digit3') steer(1)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('resize', () => view.resize())

function updateHud() {
  const money = game.daily ? score(game) : profile.money
  if (+$('#money').textContent !== money) $('#money').textContent = money
  const lead = standing(game)
  if ($('#lead').textContent !== lead) $('#lead').textContent = lead
  $('#progress i').style.width = 100 * game.progress + '%'
  const names = { swarm: 'Horde', armor: 'Panzer', rush: 'Sprinter', boss: bosses[game.zone] }
  const wave = game.boss
    ? names.boss + (game.secondPhase ? ' · Phase 2' : '')
    : 'Welle ' + game.wave + ' / ' + game.waves + ' · ' + names[game.variant]
  if ($('#boss strong').textContent !== wave) $('#boss strong').textContent = wave
  $('#boss i').style.width = (100 * game.health) / game.maxHealth + '%'
  const buffs = [
    game.counter ? '↯ ' + game.counter : '',
    game.shield ? '⬡ ' + game.shield : '',
    game.boost > 0 ? '⚡ ' + Math.ceil(game.boost) + ' s' : '',
    kits[game.kit]?.[0],
    ...game.perks.map((id) => perks[id][0]),
  ]
    .filter(Boolean)
    .join('  ')
  if ($('#buffs').textContent !== buffs) $('#buffs').textContent = buffs
  $('.rail i').style.left = (game.x / spacing + 1) * 50 + '%'
  const plan = game.nextLanes
  const labels = {
    attack: 'Angriff',
    bridge: game.bridgeLabel + ' · ' + Math.floor(game.charge * 100) + ' %',
    loot: 'Beute',
  }
  pads.forEach((pad, i) => {
    const side = i - 1
    const weight = share(game.x, side)
    const danger = game.danger.includes(side)
    const role =
      side === (plan?.attack ?? game.attackSide)
        ? 'attack'
        : side === (plan?.bridge ?? game.bridgeSide)
          ? 'bridge'
          : 'loot'
    const label = plan
      ? '→ ' + (role === 'bridge' ? 'Brücke' : labels[role])
      : danger
        ? '⚠ ' + game.attack.toFixed(1) + ' s'
        : labels[role]
    const dots = pad.querySelector('.pips')
    const pips =
      role === 'loot' && !plan && !danger ? '●'.repeat(game.streak) + '○'.repeat(4 - game.streak) : ''
    if (dots.textContent !== pips) dots.textContent = pips
    if (pad.dataset.role !== role) pad.dataset.role = role
    pad.classList.toggle('active', weight > 0.01)
    pad.classList.toggle('danger', danger)
    if (danger) pad.style.setProperty('--timer', game.attack / game.warningTime)
    pad.classList.toggle('safe', game.warning !== null && !danger)
    pad.querySelector('i').style.width = 100 * weight + '%'
    if (pad.firstChild.textContent !== label) pad.firstChild.textContent = label
  })
}

function openLink() {
  if (mode !== 'home' && mode !== 'result') return
  home()
  const duel = readDuel(location.hash)
  if (duel) showDaily(duel)
}

if (party.saved && !readDuel(location.hash)) party.show()
else openLink()
window.addEventListener('hashchange', openLink)
document.body.classList.remove('loading')
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000)
  if (mode !== 'running' && dt < 0.032) return requestAnimationFrame(frame)
  last = now
  if (mode !== 'paused' && !dialog.open) {
    time += dt
    if (mode === 'running') {
      for (let rest = dt; rest > 0; rest -= 1 / 60) game.advance(Math.min(rest, 1 / 60))
      updateHud()
    }
    view.render(game, time, dt)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .catch((error) => console.warn('Offline-Start nicht verfügbar', error))
}
