let context
export function unlock() {
  context ??= new AudioContext()
  if (context.state === 'suspended') context.resume()
}

const notes = {
  break: [198, 99, 396],
  wave: [350, 525],
  warning: [220, 220, 220],
  dodge: [600, 900, 1200],
  boost: [440, 880],
  coins: [1100, 1400],
  emp: [80, 160, 320, 640],
  draft: [330, 494, 660],
  shield: [659, 988],
  block: [440, 220],
  revive: [330, 660, 990],
  gate: [523, 659, 784],
  bonus: [740, 988, 1175],
  buy: [494, 659, 988],
  start: [330, 440, 660],
  lose: [220, 165, 110, 82],
  win: [392, 494, 587, 784, 988, 1175],
  strike: [89, 53],
  hit: [100, 73],
  shot: [235],
  pop: [151],
  boss: [130, 98, 130, 98],
}
export function sound(event) {
  if (!context || !notes[event]) return
  const soft = event === 'shot' || event === 'pop'
  const duration = soft ? 0.065 : 0.2
  notes[event].forEach((hz, i) => {
    const tone = context.createOscillator(),
      gain = context.createGain()
    const time = context.currentTime + i * (event === 'win' ? 0.105 : 0.073)
    tone.type = soft ? 'triangle' : 'sine'
    tone.frequency.setValueAtTime(hz, time)
    if (soft || event === 'hit') tone.frequency.exponentialRampToValueAtTime(45, time + duration)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(soft ? 0.034 : 0.105, time + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration)
    tone.connect(gain).connect(context.destination)
    tone.start(time)
    tone.stop(time + duration)
  })
}
