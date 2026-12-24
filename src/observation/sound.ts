/**
 * Petite musique de scène synthétisée (TV seulement) : pizzicatos sur la pointe des pieds, sifflet au
 * passage de l'intrus, ressort au salto, coup de cymbale au rideau. Aucun fichier, aucun titre connu.
 */
export function playScene(seconds: number): (() => void) | undefined {
  if (!window.AudioContext) return
  const ctx = new AudioContext()
  const out = ctx.createGain()
  out.gain.value = 0.35
  out.connect(ctx.destination)
  const start = ctx.currentTime + 0.1

  const note = (at: number, freq: number, length: number, type: OscillatorType, volume: number, slide = freq) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start + at)
    osc.frequency.exponentialRampToValueAtTime(slide, start + at + length)
    gain.gain.setValueAtTime(0.0001, start + at)
    gain.gain.exponentialRampToValueAtTime(volume, start + at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length)
    osc.connect(gain).connect(out)
    osc.start(start + at)
    osc.stop(start + at + length + 0.05)
  }

  // Do mineur, pas feutrés : basse sur les temps, réponse malicieuse à contretemps.
  const bass = [130.8, 98, 116.5, 98], tune = [523.3, 622.3, 587.3, 784, 740, 622.3, 698.5, 587.3]
  const beat = 0.42
  for (let i = 0; i * beat < seconds - 0.3; i++) {
    note(i * beat, bass[i % 4], 0.22, 'triangle', 0.5)
    if (i % 4 !== 3) note((i + 0.5) * beat, tune[(i * 3) % 8], 0.13, 'triangle', 0.24)
  }
  const gag = seconds * 0.38, flip = seconds * 0.7
  note(gag, 500, 1.6, 'sine', 0.3, 1500)
  note(gag + 1.6, 1500, 1.6, 'sine', 0.3, 420)
  note(flip, 180, 0.6, 'square', 0.12, 900)
  note(flip + 0.65, 900, 0.5, 'square', 0.1, 170)
  note(seconds, 110, 0.7, 'sawtooth', 0.35, 50)
  note(seconds, 220, 0.5, 'square', 0.15, 80)

  const timer = setTimeout(() => void ctx.close().catch(() => {}), (seconds + 1.5) * 1000)
  return () => { clearTimeout(timer); if (ctx.state !== 'closed') void ctx.close().catch(() => {}) }
}
