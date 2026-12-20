let ctx: AudioContext | null = null

export function isSoundOn() {
  try {
    return localStorage.getItem('xm.sound') !== 'off'
  } catch {
    return true
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem('xm.sound', on ? 'on' : 'off')
  } catch {
    /* sem storage */
  }
}

const SOUNDS = {
  move: [420, 0.06, 'square'],
  capture: [220, 0.1, 'square'],
  check: [880, 0.15, 'triangle'],
  end: [523, 0.4, 'sine'],
} as const

// Sons sintetizados (Web Audio) para não depender de arquivos.
export function playSound(kind: keyof typeof SOUNDS) {
  if (!isSoundOn()) return
  try {
    ctx ??= new AudioContext()
    const [freq, dur, type] = SOUNDS[kind]
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.value = freq
    g.gain.setValueAtTime(0.15, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + dur)
  } catch {
    /* aparelho sem áudio: segue sem som */
  }
}
