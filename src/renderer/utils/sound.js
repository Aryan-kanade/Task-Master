// Classic ding notification sound player
let audioCtx = null

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  return audioCtx
}

export function playDing() {
  try {
    const ctx = getCtx()
    const t = ctx.currentTime

    // Classic two-tone bell
    const freqs = [880, 1760, 2640]
    const gains = [0.5, 0.3, 0.1]

    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t)

      gain.gain.setValueAtTime(gains[i], t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(t)
      osc.stop(t + 1.2)
    })
  } catch (e) {
    console.warn('Sound failed:', e)
  }
}

export function playComplete() {
  try {
    const ctx = getCtx()
    const t = ctx.currentTime
    // Rising two-note "done" sound
    const notes = [523, 783] // C5, G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, t + i * 0.18)
      gain.gain.setValueAtTime(0.4, t + i * 0.18)
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.18 + 0.8)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t + i * 0.18)
      osc.stop(t + i * 0.18 + 0.8)
    })
  } catch(e) {}
}
