import type { Env } from './shared'

const rand = Math.random
const effects: Record<string, [number, number, number, number?]> = {
  sand: [860, 0.19, 0.17],
  grass: [2060, 0.14, 0.09],
  wood: [320, 0.145, 0.31, 138],
  rock: [675, 0.11, 0.19, 191],
  water: [1430, 0.28, 0.18],
  chop: [618, 0.31, 0.51, 131],
  mine: [2415, 0.2, 0.21, 812],
  take: [1350, 0.13, 0.09, 416],
  build: [271, 0.39, 0.47, 91],
  eat: [1870, 0.29, 0.16],
  drink: [910, 0.26, 0.13, 304],
  hurt: [182, 0.51, 0.51, 78],
  splash: [1570, 0.59, 0.33],
  craft: [756, 0.15, 0.18, 472],
  thunder: [102, 4, 1.15, 58],
  door: [375, 0.29, 0.23, 166],
  fire: [1560, 0.45, 0.18],
  break: [1285, 0.39, 0.36],
  fish: [883, 0.45, 0.23],
  save: [730, 0.2, 0.05, 635],
  success: [613, 0.19, 0.06, 523],
}
export class Sound {
  private ctx?: AudioContext
  private main!: GainNode
  private noise!: AudioBuffer
  private beds: GainNode[] = []
  private panners: StereoPannerNode[] = []
  private nextMix = 0
  private volume = 0.55
  private chirp = 4
  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      this.main = c.createGain()
      this.main.connect(c.destination)
      this.main.gain.value = this.volume
      this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1
      for (const hz of [245, 613, 1873, 4380, 1136, 125]) {
        const s = this.source(hz),
          gain = c.createGain()
        gain.gain.value = 0
        const pan = this.stereo(rand() - 0.5)
        this.panners.push(pan)
        s.end.connect(gain).connect(pan)
        s.n.start(0, rand() * 4)
        this.beds.push(gain)
      }
    }
    void this.ctx.resume().catch(() => {})
  }
  pause() {
    void this.ctx?.suspend().catch(() => {})
  }
  setVolume(v: number) {
    this.volume = v
    if (this.ctx) this.main.gain.setTargetAtTime(v, this.ctx.currentTime, 0.025)
  }
  private stereo(p: number) {
    const node = this.ctx!.createStereoPanner()
    node.pan.value = p
    node.connect(this.main)
    return node
  }
  private source(hz: number) {
    const c = this.ctx!,
      n = c.createBufferSource(),
      end = c.createBiquadFilter()
    end.type = 'bandpass'
    end.frequency.value = hz
    n.buffer = this.noise
    n.loop = true
    n.connect(end)
    return { n, end }
  }
  private note(hz: number, to: number, duration: number, volume: number, pan = 0, delay = 0, noise = false) {
    const c = this.ctx!,
      t = c.currentTime + delay
    const gain = c.createGain()
    gain.connect(this.stereo(pan))
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + duration * 0.062)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    if (noise) {
      const s = this.source(hz)
      s.end.connect(gain)
      s.n.start(t, rand() * 4)
      s.n.stop(t + duration)
    } else {
      const osc = c.createOscillator()
      osc.frequency.setValueAtTime(hz, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + duration)
      osc.connect(gain)
      osc.start(t)
      osc.stop(t + duration)
    }
  }
  play(name: string) {
    if (!this.ctx || !effects[name]) return
    const [hz, d, v, tone] = effects[name]
    const f = 0.87 + 0.26 * rand()
    this.note(hz * f, 0, d, v, rand() * 0.3 - 0.15, 0, true)
    if (tone) this.note(tone * f, tone * f * 0.58, d, name === 'thunder' ? 0.07 : 0.049)
    if (name === 'success' || name === 'save') {
      this.note(659, 659, 0.5, 0.052, 0, 0.1)
      this.note(784, 784, 0.73, 0.041, 0.2, 0.2)
    }
    if (name === 'thunder' || name === 'eat' || name === 'water' || name === 'drink')
      this.note(hz * 0.7, 0, d * 0.66, v * 0.68, 0.38, d * 0.41, true)
  }
  /** Bearing relative to the listener, with short-range distance attenuation. */
  animal(kind: string, pan: number, distance: number) {
    if (!this.ctx || distance > 38) return
    const amp = Math.max(0, 1 - distance / 38),
      p = Math.min(0.96, Math.max(-0.96, pan))
    if (kind === 'wolf') {
      this.note(211, 0, 0.69, 0.33 * amp, p, 0, true)
      for (const hz of [131, 129, 65]) this.note(hz, hz * 0.65, 0.48, 0.036 * amp, p)
    } else if (kind === 'boar') {
      this.note(425, 0, 0.41, 0.28 * amp, p, 0, true)
      this.note(126, 191, 0.25, 0.042 * amp, p)
      this.note(174, 97, 0.23, 0.048 * amp, p, 0.15)
    } else if (kind === 'bird') {
      for (let i = 0; i < 3; i++) this.note(1640 + i * 281, 2473 - i * 132, 0.18, 0.026 * amp, p, i * 0.192)
    } else if (kind === 'deer') {
      this.note(1254, 0, 0.39, 0.11 * amp, p, 0, true)
      this.note(378, 213, 0.51, 0.037 * amp, p)
    }
  }
  update(dt: number, e: Env, sea: number, river: number, fire: number, firePan = 0, shorePan = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const t = this.ctx.currentTime
    if (t >= this.nextMix) {
      this.nextMix = t + 0.05
      const shelter = e.sheltered ? 0.52 : 1
      const v = [
        (0.037 + 0.081 * e.wind) * shelter,
        sea * (0.091 + 0.066 * Math.sin(e.time * 1.22)),
        river * 0.064,
        e.rain * 0.072 * shelter,
        fire * 0.043,
        e.underwater ? 0.22 : 0,
      ]
      this.beds.forEach((b, i) => b.gain.setTargetAtTime(v[i] * (e.underwater && i !== 5 ? 0.08 : 1), t, 0.27))
      this.panners[4].pan.setTargetAtTime(firePan * 0.82, t, 0.065)
      this.panners[1].pan.setTargetAtTime(shorePan * 0.63, t, 0.19)
      this.panners[2].pan.setTargetAtTime(shorePan * 0.76, t, 0.19)
    }
    if (e.underwater) return
    if (rand() < dt * fire * 6)
      this.note(608 + rand() * 3300, 0, 0.064, 0.123, firePan * 0.85 + rand() * 0.26 - 0.13, 0, true)
    this.chirp -= dt
    if (this.chirp < 0) {
      const day = e.daylight > 0.23,
        p = rand() * 1.8 - 0.9
      this.chirp = day ? 4 + rand() * 11 : 1 + rand() * 4
      if (e.rain < 0.5) {
        const hz = day ? 1541 + rand() * 1127 : 3880
        for (let i = 0; i < (day ? 3 : 6); i++)
          this.note(
            hz,
            hz * (day ? 1.4 - rand() * 0.66 : 1.046),
            day ? 0.19 : 0.079,
            day ? 0.023 : 0.009,
            p,
            i * (day ? 0.176 : 0.112)
          )
      }
    }
  }
}
