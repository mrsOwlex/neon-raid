import { Party } from './party.js'
import { score } from './daily.js'

const key = 'neon-raid-party'
const $ = (selector) => document.querySelector(selector)
const points = (result) => result.points.toLocaleString('de-DE')

export function partyMode({ home, openDialog, launch, onEvent, preview }) {
  let party
  try {
    const saved = localStorage.getItem(key)
    if (saved) party = Party.restore(saved)
  } catch {}

  function save(round) {
    party = round
    try {
      if (party) localStorage.setItem(key, JSON.stringify(party))
      else localStorage.removeItem(key)
    } catch {}
  }

  function setup() {
    openDialog(
      '2 – 8 Personen',
      'Partyrunde',
      `<p>Ein Handy, ein Tageslauf pro Person. Euer Tagesrekord bleibt unberührt.</p>
       <div id="players"></div>
       <form id="signup">
         <input aria-label="Name" placeholder="Name" maxlength="16" autocomplete="off" enterkeyhint="next">
         <button aria-label="Name hinzufügen">+</button>
       </form>`,
      'Runde starten',
      () => {
        save(new Party(roster()))
        show()
      },
      true,
    )
    const input = $('#signup input')
    const add = $('#signup button')
    const players = $('#players')
    const roster = () => [...players.children, input].map((item) => item.value.trim()).filter(Boolean)
    function update() {
      input.disabled = players.childElementCount === 8
      const names = roster()
      const duplicate = new Set(names).size !== names.length
      add.disabled = !input.value.trim() || duplicate
      const start = $('dialog .action')
      start.disabled = names.length < 2 || duplicate
      start.textContent = duplicate ? 'Name vergeben' : 'Runde starten'
      input.placeholder = input.disabled ? 'Runde voll' : 'Name ' + (players.childElementCount + 1)
    }
    input.oninput = update
    $('#signup').onsubmit = (event) => {
      event.preventDefault()
      if (add.disabled) return
      const chip = document.createElement('button')
      chip.value = input.value.trim()
      chip.textContent = chip.value + ' ×'
      chip.onclick = () => {
        chip.remove()
        update()
        input.focus()
      }
      players.append(chip)
      input.value = ''
      update()
      input.focus()
    }
    update()
    input.focus()
  }

  function leave() {
    save(null)
    home()
  }

  function handoff() {
    const run = party.run(onEvent)
    const { names, results } = party
    const last = results.at(-1)
    const leader = run.daily.duel
    openDialog(
      `Partyrunde · ${results.length + 1} von ${names.length}`,
      'Gib das Handy an <span id="player"></span>',
      `<p>${run.daily.label} · ${run.daily.name}</p>
       <div id="scores"></div>${preview(run)}`,
      'Ich bin bereit',
      () => launch(run),
      true,
    )
    const player = $('#player')
    player.textContent = party.next
    if (player.scrollWidth > player.clientWidth) {
      player.style.fontSize = (1.55 * player.clientWidth) / player.scrollWidth + 'em'
    }
    if (last) {
      const first = '★ Platz 1 · ' + leader.name + ' · ' + points(leader)
      const previous = 'Zuletzt · ' + last.name + ' · ' + points(last)
      $('#scores').textContent = last === leader ? first : previous + '\n' + first
    }
    const ready = $('dialog .action')
    ready.disabled = true
    setTimeout(() => (ready.disabled = false), 450)
    const back = $('dialog .secondary')
    back.textContent = last ? 'Runde beenden' : 'Abbrechen'
    back.onclick = last ? confirmEnd : leave
  }

  function confirmEnd() {
    openDialog(
      'Partyrunde',
      'Jetzt beenden?',
      '<p id="endParty">Nur abgeschlossene Läufe kommen in die Wertung.</p>',
      'Zum Ergebnis',
      () => {
        party.end()
        save(party)
        show()
      },
      true,
    )
    const back = $('dialog .secondary')
    back.textContent = 'Zurück zur Übergabe'
    back.onclick = show
  }

  function podium() {
    const ranking = party.ranking
    const tie = ranking[1]?.rank === 1
    openDialog(
      `Partyrunde · ${ranking.length} von ${party.names.length} gespielt`,
      tie ? 'Geteilter Thron!' : 'Krone sitzt!',
      `<div id="podium"></div><div id="rest"></div>
       <p id="opener"></p>`,
      'Nochmal',
      () => {
        save(party.rematch())
        show()
      },
      true,
    )
    $('#opener').textContent = ranking.at(-1).name + ' fängt beim nächsten Mal an.'
    for (const result of ranking) {
      const shared = $('#podium [data-rank="' + result.rank + '"] span')
      if (shared) {
        shared.textContent += ' · ' + result.name
        continue
      }
      const row = document.createElement('div')
      row.dataset.rank = result.rank
      row.innerHTML = '<b></b><span></span><strong></strong>'
      row.querySelector('b').textContent = result.rank
      row.querySelector('span').textContent = result.name
      row.querySelector('strong').textContent = points(result)
      $(result.rank <= 3 ? '#podium' : '#rest').append(row)
    }
    $('dialog .secondary').onclick = leave
  }

  function show() {
    home()
    if (!party) setup()
    else if (party.done) podium()
    else handoff()
  }

  function finish(game) {
    party.finish(score(game), game.daily.splits)
    save(party)
  }

  return { show, finish, saved: !!party }
}
