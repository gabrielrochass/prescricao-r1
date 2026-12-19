let ctx: AudioContext | null = null

function getCtx() {
  if (!ctx) ctx = new AudioContext()
  return ctx
}

/** Short pleasant "ding" for check/complete actions. */
export function playCheck() {
  try {
    const c = getCtx()
    const o = c.createOscillator()
    const g = c.createGain()
    o.connect(g)
    g.connect(c.destination)
    o.frequency.setValueAtTime(880, c.currentTime)
    o.frequency.setValueAtTime(1174, c.currentTime + 0.08)
    g.gain.setValueAtTime(0.18, c.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25)
    o.start(c.currentTime)
    o.stop(c.currentTime + 0.25)
  } catch {
    // Audio not available — silent fallback
  }
}
