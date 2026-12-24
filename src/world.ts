import { random } from './land'
import { newPlayer } from './motion.ts'
import { bag, count, make, plans, wear } from './items.ts'
import { clamp, uid, type Piece, type Drop, type Env } from './shared.ts'
export const defaults = {
  quality: 2,
  distance: 280,
  shadow: 1,
  sens: 1,
  fov: 72,
  volume: 0.44,
  bob: true,
  lens: true,
  fps: false,
  minutes: 30,
  frameLimit: 0,
}
export type Settings = typeof defaults
function getSettings(): Settings {
  const out = { ...defaults }
  try {
    const raw = JSON.parse(localStorage.getItem('wr.settings') || '{}')
    if ([0, 30, 60, 90, 120].includes(raw.frameLimit)) out.frameLimit = raw.frameLimit
    for (const k of ['fps', 'bob', 'lens'] as const) if (typeof raw[k] === 'boolean') out[k] = raw[k]
    for (const [k, [min, max]] of Object.entries({
      quality: [0, 2],
      distance: [120, 500],
      shadow: [0, 2],
      sens: [0.2, 3],
      fov: [55, 100],
      volume: [0, 1],
      minutes: [5, 120],
    })) {
      if (Number.isFinite(raw[k]))
        Object.assign(out, {
          [k]: clamp(['sens', 'volume'].includes(k) ? raw[k] : Math.round(raw[k]), min, max),
        })
    }
  } catch {}
  return out
}
export const settings: Settings = getSettings()
export { save, read, erase, list, exportWorld, importWorld } from './storage'
export const weathers = ['晴朗', '多云', '阴天', '小雨', '暴雨', '雷暴', '浓雾']
const climate = [
  [0.06, 0, 0, 0.2],
  [0.43, 0, 0.02, 0.35],
  [0.95, 0, 0.13, 0.57],
  [0.82, 0.37, 0.23, 0.52],
  [1, 0.83, 0.46, 0.85],
  [1, 1, 0.5, 1],
  [0.3, 0, 1, 0.19],
]
export function create(name: string, seed: number) {
  const inv = bag()
  inv[6] = make('berry', 3, 8)
  inv[7] = make('bandage')
  inv[8] = make('water', 2)
  return {
    version: 1,
    id: uid(),
    name,
    seed,
    date: Date.now(),
    p: newPlayer(),
    bag: inv,
    slot: 0,
    pieces: [] as Piece[],
    drops: [] as Drop[],
    changes: {} as Record<string, number>,
    t: 8,
    sec: 0,
    weather: 0,
    weatherIndex: 0,
    forecast: 10.6,
    wind: 0.2,
    rain: 0,
    fog: 0,
    cloud: 0.06,
    flash: 0,
    notes: [] as string[],
    visited: [] as string[],
    signal: false,
    repaired: false,
    tuning: 0,
    signalTime: 0,
    light: false,
    home: '',
    grave: null as { x: number; z: number } | null,
    way: null as { x: number; z: number } | null,
    milestones: [] as string[],
    pinned: -1,
  }
}
export type World = ReturnType<typeof create>
export const format = (t: number) =>
  String(Math.floor(t) % 24).padStart(2, '0') + ':' + String(Math.floor(t * 60) % 60).padStart(2, '0')
export const day = (t: number) => Math.floor(t / 24) + 1
export function environment(w: World, underwater = false): Env {
  const hour = w.t % 24
  return {
    hour,
    time: w.sec,
    daylight: clamp(0.52 + 0.73 * Math.sin(((hour - 6) / 12) * Math.PI), 0, 1),
    cloud: w.cloud,
    rain: w.rain,
    fog: w.fog,
    wind: w.wind,
    flash: w.flash,
    underwater,
  }
}
// Advance in short intervals on sleep so a rain front doesn't last for a whole skipped day.
export function advance(w: World, h: number, covered?: (p: Piece) => boolean) {
  let left = h
  while (left > 1e-9) {
    if (w.forecast <= w.t + 1e-9) {
      w.weatherIndex = (w.weatherIndex || 0) + 1
      const rng = random(w.seed ^ Math.imul(w.weatherIndex, 0x73a814d9))
      const type = [0, 1, 1, 2, 3, 4, 5, 6, 0, 0, 3, 1][Math.floor(rng() * 12)]
      w.weather = type === w.weather ? (type + 1) % 7 : type
      w.forecast = w.t + 1.4 + rng() * 3.2
    }
    const step = Math.min(0.25, left, w.forecast - w.t)
    w.t += step
    left -= step
    const [cloud, rain, fog, wind] = climate[w.weather]
    const lerp = 1 - Math.exp(-step * settings.minutes * 0.35)
    w.rain += (rain - w.rain) * lerp
    w.fog += (fog - w.fog) * lerp
    w.cloud += (cloud - w.cloud) * lerp
    w.wind += (wind - w.wind) * lerp
    for (const p of w.pieces) {
      if (p.kind === 'furnace' && p.fuel) p.fuel = Math.max(0, p.fuel - step)
      if (p.kind === 'fire' && p.lit) {
        p.fuel = Math.max(0, (p.fuel ?? 4) - step)
        if (!p.fuel) p.lit = false
      }
      if (p.kind === 'farm' && p.plant) {
        const wet = w.rain > 0.025 && !covered?.(p)
        const m = clamp((p.moist || 0) + (wet ? w.rain * step * 0.7 : 0), 0, 1)
        p.growth = clamp((p.growth || 0) + Math.min(step, m * 10) / 6, 0, 1)
        p.moist = Math.max(0, m - step * 0.1)
      }
      if (p.kind in plans) p.hp = Math.max(10, p.hp - step * (0.09 + w.rain * 0.65))
    }
  }
}
// The warning labels and the actual health loss share the same thresholds.
export function healthDrain(p: World['p'], causes?: string[]) {
  let rate = 0
  if (!p.oxygen) {
    rate += 7
    causes?.push('缺氧')
  }
  if (!p.food) {
    rate += 0.33
    causes?.push('饥饿')
  }
  if (!p.drink) {
    rate += 0.53
    causes?.push('脱水')
  }
  if (p.temp < 33) {
    rate += 0.4
    causes?.push('失温')
  }
  if (p.sick) {
    rate += 0.23
    causes?.push('食物中毒')
  }
  if (p.fatigue >= 100) {
    rate += 0.08
    causes?.push('过度疲劳')
  }
  return rate
}
export function survive(
  w: World,
  dt: number,
  run: boolean,
  swim: boolean,
  under: boolean,
  shelter: boolean,
  fire: boolean,
  covered?: (p: Piece) => boolean
) {
  const p = w.p,
    h = (dt * 0.4) / settings.minutes
  w.sec += dt
  advance(w, h, covered)
  p.energy = clamp(p.energy + dt * (run ? (swim ? -8 : -6) : swim ? 1 : 9 - p.fatigue / 16))
  p.fatigue = clamp(p.fatigue + h * (run ? 4.4 : 2.65))
  p.food = clamp(p.food - h * (run ? 4.5 : 2.65))
  p.drink = clamp(p.drink - h * (run ? 7 : 3.45))
  p.oxygen = clamp(p.oxygen + dt * (under ? -4.5 : 17))
  // A lit torch may be in the off hand. Resolve fuel before applying heat,
  // including the first frame after loading or moving it out of the bag.
  if (w.light) {
    const slot = w.bag[w.slot]?.id === 'torch' ? w.slot : w.bag.findIndex((s) => s?.id === 'torch')
    if (under || slot < 0 || wear(w.bag, slot, dt)) w.light = false
  }
  const torch = w.light && !swim && !fire
  const moisture = swim ? 33 : fire ? -9 : shelter ? -1.7 : w.rain > 0.05 ? w.rain * 4 : -0.65
  p.wet = clamp(p.wet + dt * (moisture - (torch ? 1.25 : 0)))
  const target =
    36.8 -
    (1 - environment(w).daylight) * 1.8 -
    Math.max(0, p.y) * 0.014 -
    p.wet * 0.041 +
    (shelter ? 2 : 0) +
    (fire ? 6 : torch ? 3.2 : 0) +
    (count(w.bag, 'coat') ? 2.6 : 0)
  const transfer = fire ? 0.09 : torch ? 0.055 : 0.015
  p.temp += (Math.min(37.2, target) - p.temp) * (1 - Math.exp(-dt * transfer))
  p.sick = clamp(p.sick - dt)
  const dmg = healthDrain(p)
  if (p.health > 0) p.health = clamp(p.health + dt * (dmg ? -dmg : p.food > 52 && p.drink > 45 ? 0.055 : 0))
}
