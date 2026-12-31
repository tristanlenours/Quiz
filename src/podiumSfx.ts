// Bruitages Web Audio légers pour le podium TV uniquement (D26, D163).
// Zéro fichier externe : synthèse douce avec repli silencieux si l'audio est bloqué.

let sharedCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!sharedCtx) sharedCtx = new AudioCtx()
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {})
    }
    return sharedCtx
  } catch {
    return null
  }
}

export function unlockPodiumAudio() {
  getAudioContext()
}

function tone(
  ctx: AudioContext,
  freq: number,
  start: number,
  duration: number,
  options: {
    type?: OscillatorType
    gain?: number
    endFreq?: number
  } = {}
) {
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = options.type ?? 'triangle'
  osc.frequency.setValueAtTime(freq, start)
  if (options.endFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.endFreq), start + duration)
  }
  const peak = options.gain ?? 0.08
  g.gain.setValueAtTime(0.0001, start)
  g.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, duration * 0.25))
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(g)
  g.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

function noiseBurst(
  ctx: AudioContext,
  start: number,
  duration: number,
  options: {
    gain?: number
    filterType?: BiquadFilterType
    freq?: number
    endFreq?: number
  } = {}
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration))
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = options.filterType ?? 'bandpass'
  filter.frequency.setValueAtTime(options.freq ?? 1600, start)
  if (options.endFreq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, options.endFreq), start + duration)
  }
  const g = ctx.createGain()
  const peak = options.gain ?? 0.07
  g.gain.setValueAtTime(0.0001, start)
  g.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, duration * 0.2))
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  src.connect(filter)
  filter.connect(g)
  g.connect(ctx.destination)
  src.start(start)
  src.stop(start + duration + 0.02)
}

export function playPodiumFanfare(enabled: boolean) {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime + 0.04
    const notes = [523.25, 659.25, 783.99, 1046.5]
    notes.forEach((f, i) => {
      tone(ctx, f, now + i * 0.09, i === notes.length - 1 ? 0.34 : 0.14, {
        type: 'triangle',
        gain: i === notes.length - 1 ? 0.085 : 0.06,
      })
    })
  } catch {}
}

export function playFigureSfx(figure: string, enabled: boolean, extraDelaySec = 0) {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const t = ctx.currentTime + extraDelaySec
    switch (figure) {
      case 'champagne':
        // POP sec du bouchon + pschitt pétillant
        tone(ctx, 210, t + 1.02, 0.09, { type: 'sine', gain: 0.14, endFreq: 760 })
        noiseBurst(ctx, t + 1.04, 0.07, { filterType: 'bandpass', freq: 1400, gain: 0.12 })
        noiseBurst(ctx, t + 1.12, 0.72, { filterType: 'highpass', freq: 3200, gain: 0.055 })
        break
      case 'fireworks':
        // Deux fusées qui montent puis éclatent
        for (const offset of [0.85, 1.4]) {
          tone(ctx, 420, t + offset, 0.22, { type: 'sine', gain: 0.04, endFreq: 1480 })
          noiseBurst(ctx, t + offset + 0.22, 0.42, { filterType: 'lowpass', freq: 1900, endFreq: 260, gain: 0.095 })
        }
        break
      case 'shades':
        // Petit riff cool « Deal with it » quand les lunettes se posent
        tone(ctx, 220, t + 1.05, 0.12, { type: 'sawtooth', gain: 0.055 })
        tone(ctx, 261.63, t + 1.18, 0.12, { type: 'sawtooth', gain: 0.055 })
        tone(ctx, 329.63, t + 1.31, 0.28, { type: 'sawtooth', gain: 0.065 })
        tone(ctx, 659.25, t + 1.31, 0.22, { type: 'triangle', gain: 0.045 })
        break
      case 'umbrella':
        // Déploiement sec du parapluie
        noiseBurst(ctx, t + 0.85, 0.12, { filterType: 'bandpass', freq: 900, endFreq: 2200, gain: 0.08 })
        tone(ctx, 320, t + 0.85, 0.1, { type: 'triangle', gain: 0.06, endFreq: 620 })
        break
      case 'splash':
        // Pistolet à eau
        noiseBurst(ctx, t + 1.1, 0.45, { filterType: 'bandpass', freq: 1200, endFreq: 3400, gain: 0.07 })
        tone(ctx, 480, t + 1.1, 0.2, { type: 'sine', gain: 0.05, endFreq: 920 })
        break
      case 'heist':
        // Boing malicieux du grappin
        tone(ctx, 260, t + 1.05, 0.18, { type: 'sine', gain: 0.08, endFreq: 620 })
        tone(ctx, 620, t + 1.24, 0.22, { type: 'sine', gain: 0.07, endFreq: 340 })
        break
      case 'disco':
        // Mini arpège brillant
        [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
          tone(ctx, f, t + 0.95 + i * 0.08, 0.15, { type: 'sine', gain: 0.055 })
        })
        break
      case 'rocket':
        // Décollage montant
        noiseBurst(ctx, t + 1.18, 0.75, { filterType: 'bandpass', freq: 450, endFreq: 2400, gain: 0.085 })
        tone(ctx, 180, t + 1.18, 0.65, { type: 'sawtooth', gain: 0.04, endFreq: 860 })
        break
      case 'ladder':
        // Glissando rapide d'escabeau qui grimpe
        [330, 392, 466, 554, 659, 784].forEach((f, i) => {
          tone(ctx, f, t + 0.9 + i * 0.055, 0.09, { type: 'triangle', gain: 0.06 })
        })
        break
      case 'pie':
        // Splat de tarte à la crème
        tone(ctx, 320, t + 1.05, 0.16, { type: 'sine', gain: 0.09, endFreq: 95 })
        noiseBurst(ctx, t + 1.06, 0.18, { filterType: 'lowpass', freq: 1100, endFreq: 180, gain: 0.11 })
        break
      default:
        break
    }
  } catch {}
}

export function playReactionSfx(key: string, enabled: boolean) {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    switch (key) {
      case 'clap':
        noiseBurst(ctx, now, 0.06, { filterType: 'bandpass', freq: 1800, gain: 0.075 })
        noiseBurst(ctx, now + 0.09, 0.06, { filterType: 'bandpass', freq: 2100, gain: 0.065 })
        break
      case 'laugh':
        [540, 640, 580].forEach((f, i) => {
          tone(ctx, f, now + i * 0.07, 0.08, { type: 'triangle', gain: 0.06, endFreq: f * 0.82 })
        })
        break
      case 'hearts':
        tone(ctx, 880, now, 0.14, { type: 'sine', gain: 0.055 })
        tone(ctx, 1174.66, now + 0.07, 0.2, { type: 'sine', gain: 0.055 })
        break
      case 'horn':
        // Corne de brume festive (triple blast)
        for (const [offset, dur] of [[0, 0.1], [0.13, 0.1], [0.26, 0.34]] as const) {
          tone(ctx, 466.16, now + offset, dur, { type: 'sawtooth', gain: 0.06 })
          tone(ctx, 587.33, now + offset, dur, { type: 'sawtooth', gain: 0.05 })
        }
        break
      case 'pie':
        // Splat de tarte à la crème
        tone(ctx, 300, now, 0.14, { type: 'sine', gain: 0.09, endFreq: 85 })
        noiseBurst(ctx, now + 0.01, 0.16, { filterType: 'lowpass', freq: 1200, endFreq: 200, gain: 0.1 })
        break
      default:
        break
    }
  } catch {}
}

export function playSignSfx(enabled: boolean) {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    tone(ctx, 420, now, 0.09, { type: 'sine', gain: 0.07, endFreq: 820 })
  } catch {}
}
