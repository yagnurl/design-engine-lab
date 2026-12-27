import { seeded } from '../../lab/motion'

const RATE = 22050
// One short loop per record, all made up here: [beats a minute, root note, scale].
const SONGS: [number, number, number[]][] = [
  [84, 57, [0, 3, 5, 7, 10]],
  [72, 53, [0, 2, 3, 7, 8]],
  [104, 60, [0, 2, 4, 7, 9]],
  [118, 55, [0, 2, 4, 7, 9]],
  [66, 50, [0, 3, 5, 7, 10]],
]

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

function compose(i: number) {
  const [bpm, root, scale] = SONGS[i]
  const random = seeded(31 + i)
  const beat = 60 / bpm
  const data = new Float32Array(Math.round(RATE * beat * 16))
  /** A plucked note; its tail wraps round, so the loop has no seam. */
  const pluck = (at: number, note: number, loud: number, decay: number) => {
    const f = hz(note)
    for (let k = 0; k < RATE * decay * 4; k++) {
      const t = k / RATE
      const envelope = Math.min(1, t / 0.008) * Math.exp(-t / decay)
      const tone = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 6)
      data[(Math.round(at * RATE) + k) % data.length] += tone * envelope * loud
    }
  }
  let step = 2
  for (let n = 0; n < 32; n++) {
    step = Math.max(0, Math.min(9, step + Math.round(random() * 4 - 2)))
    if (n % 8 === 7 || (random() < 0.22 && n % 4)) continue
    pluck((n * beat) / 2, root + 12 * Math.floor(step / 5) + scale[step % 5], 0.17, beat * 0.45)
  }
  for (let n = 0; n < 16; n += 2) {
    const low = [0, 0, 3, 3, 2, 2, 4, 0][n / 2]
    pluck(n * beat, root - 24 + scale[low], 0.3, beat * 0.9)
    for (const third of [0, 2, 4]) pluck((n + 1) * beat, root - 12 + scale[(low + third) % 5], 0.045, beat * 0.7)
  }
  // Dust in the groove.
  for (let k = 0; k < data.length; k++) data[k] += (random() - 0.5) * 0.008 + (random() > 0.9996 ? (random() - 0.5) * 0.5 : 0)
  return data
}

/** Plays the loop under the needle; its speed follows the record, so a hand bends it. */
export function createTurntableSound() {
  let context: AudioContext | undefined
  let source: AudioBufferSourceNode | undefined
  const buffers = new Map<number, AudioBuffer>()
  const stop = () => {
    source?.stop()
    source = undefined
  }
  return {
    /** Browsers only allow sound after a touch, so this is called from one. */
    wake() {
      context ??= new AudioContext()
      void context.resume()
    },
    play(i: number) {
      stop()
      if (!context) return
      let buffer = buffers.get(i)
      if (!buffer) {
        const data = compose(i)
        buffer = context.createBuffer(1, data.length, RATE)
        buffer.copyToChannel(data, 0)
        buffers.set(i, buffer)
      }
      source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(context.destination)
      source.start()
    },
    speed(rate: number) {
      if (source && context) source.playbackRate.setTargetAtTime(Math.max(0.001, Math.min(3, Math.abs(rate))), context.currentTime, 0.02)
    },
    stop,
    dispose() {
      stop()
      void context?.close()
    },
  }
}
