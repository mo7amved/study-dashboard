// A short, soft two-note chime made with the Web Audio API (no audio files needed).
let ctx = null
export function playChime() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AC) return
    ctx = ctx || new AC()
    if (ctx.state === 'suspended') ctx.resume()
    const now = ctx.currentTime
    ;[660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, now + i * 0.22)
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.22 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.6)
      osc.connect(gain).connect(ctx.destination)
      osc.start(now + i * 0.22)
      osc.stop(now + i * 0.22 + 0.65)
    })
  } catch { /* sound is optional */ }
}
