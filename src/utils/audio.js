let ctx = null
let masterGain = null
let musicGain = null
let sfxGain = null
let engineOsc = null
let engineGain = null
let musicNodes = []

export function initAudio() {
  if (ctx) return
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    masterGain = ctx.createGain()
    masterGain.gain.value = 1
    masterGain.connect(ctx.destination)
    musicGain = ctx.createGain()
    musicGain.gain.value = 0.6
    musicGain.connect(masterGain)
    sfxGain = ctx.createGain()
    sfxGain.gain.value = 0.8
    sfxGain.connect(masterGain)
  } catch (e) {
    ctx = null
  }
}

export function setVolumes(music, sfx) {
  if (musicGain) musicGain.gain.value = music
  if (sfxGain) sfxGain.gain.value = sfx
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume()
}

export function startEngine() {
  if (!ctx) initAudio()
  if (!ctx) return
  resumeAudio()
  if (engineOsc) return
  engineOsc = ctx.createOscillator()
  engineOsc.type = 'sawtooth'
  engineGain = ctx.createGain()
  engineGain.gain.value = 0.08
  engineOsc.connect(engineGain)
  engineGain.connect(sfxGain)
  engineOsc.frequency.value = 80
  engineOsc.start()
}

export function updateEngine(speed, maxSpeed) {
  if (!engineOsc) return
  const ratio = Math.min(1, Math.abs(speed) / Math.max(1, maxSpeed))
  engineOsc.frequency.value = 80 + ratio * 220
  engineGain.gain.value = 0.06 + ratio * 0.12
}

export function stopEngine() {
  if (engineOsc) {
    try { engineOsc.stop() } catch (e) {}
    engineOsc.disconnect()
    engineOsc = null
  }
}

function beep(freq, dur, type = 'square', gain = 0.2) {
  if (!ctx) initAudio()
  if (!ctx) return
  resumeAudio()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  g.gain.value = gain
  o.connect(g)
  g.connect(sfxGain)
  o.start()
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur)
  o.stop(ctx.currentTime + dur)
}

export function playCoin() { beep(880, 0.12, 'sine', 0.25) }
export function playCrash() {
  if (!ctx) initAudio()
  if (!ctx) return
  resumeAudio()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'square'
  o.frequency.value = 120
  g.gain.value = 0.3
  o.connect(g); g.connect(sfxGain)
  o.start()
  o.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.3)
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
  o.stop(ctx.currentTime + 0.35)
}
export function playNitro() { beep(440, 0.08, 'sawtooth', 0.15); setTimeout(() => beep(660, 0.12, 'sawtooth', 0.15), 80) }
export function playClick() { beep(600, 0.05, 'triangle', 0.12) }

export function startMusic() {
  if (!ctx) initAudio()
  if (!ctx) return
  resumeAudio()
  stopMusic()
  // simple arpeggio loop
  const notes = [261.63, 329.63, 392, 523.25, 392, 329.63]
  let i = 0
  const loop = () => {
    if (!ctx) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'triangle'
    o.frequency.value = notes[i % notes.length]
    g.gain.value = 0.05
    o.connect(g); g.connect(musicGain)
    o.start()
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22)
    o.stop(ctx.currentTime + 0.25)
    i++
    musicNodes.push(setTimeout(loop, 250))
  }
  loop()
}

export function stopMusic() {
  musicNodes.forEach(clearTimeout)
  musicNodes = []
}
