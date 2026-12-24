import { height, water } from './land'
interface Point {
  x: number
  z: number
}
type Blocked = (x: number, y: number, z: number, r: number) => boolean
export type GrazingPatch = (x: number, z: number, kind: string) => Point | undefined

/** Look for an actual crossing of the freshwater edge. Aim at the dry bank, never at open sea. */
export function bankNear(p: Point, blocked: Blocked) {
  let best = Infinity,
    target: Point | undefined
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      dx = Math.sin(a),
      dz = Math.cos(a)
    const wet = (s: number) => {
      const x = p.x + s * dx,
        z = p.z + s * dz
      const w = water(x, z)
      return w > 0 && height(x, z) < w
    }
    for (let s = 1; s < 17 && s < best + 2; s += 2) {
      if (!wet(s)) continue
      let lo = Math.max(0, s - 2),
        hi = s
      for (let j = 0; j < 5; j++) {
        const mid = (lo + hi) / 2
        if (wet(mid)) hi = mid
        else lo = mid
      }
      const d = Math.max(0, lo - 0.55),
        x = p.x + dx * d,
        z = p.z + dz * d,
        y = height(x, z)
      if (d < best && y > water(x, z) + 0.051 && y < water(x, z) + 0.7 && !blocked(x, y, z, 0.42)) {
        best = d
        target = { x, z }
      }
      break
    }
  }
  return target
}

/** Short-lived steering goals. Players can still harvest the patch after an animal has grazed. */
export class Forager {
  hunger: number
  thirst: number
  resting = 0
  goal?: Point
  activity: 'feed' | 'drink' | 'wander' = 'wander'
  private nextCheck: number
  private timeout = 0
  constructor(offset: number) {
    this.hunger = offset % 42
    this.thirst = (offset * 1.8) % 53
    this.nextCheck = (offset % 5) * 0.51
  }
  update(dt: number, p: Point, kind: string, calm: boolean, blocked: Blocked, patch?: GrazingPatch) {
    this.hunger += dt
    this.thirst += dt
    this.nextCheck -= dt
    this.timeout -= dt
    this.resting = Math.max(0, this.resting - dt)
    if (!calm || (this.goal && this.timeout < 0)) {
      this.goal = undefined
      this.activity = 'wander'
      this.resting = 0
      this.nextCheck = 2
      return
    }
    if (this.resting > 0) return
    if (!this.goal && this.nextCheck <= 0) {
      this.nextCheck = 5.1
      this.activity = 'wander'
      if (this.thirst >= 38) {
        this.goal = bankNear(p, blocked)
        if (this.goal) this.activity = 'drink'
      }
      if (!this.goal && kind !== 'wolf' && this.hunger >= 25) {
        const food = patch?.(p.x, p.z, kind)
        if (food) {
          this.goal = { x: food.x, z: food.z }
          this.activity = 'feed'
        }
      }
      this.timeout = 21
    }
    const g = this.goal
    if (!g) return
    const d = Math.hypot(g.x - p.x, g.z - p.z)
    if (d < (this.activity === 'feed' ? 0.76 : 0.38)) {
      if (this.activity === 'feed') this.hunger = 0
      else this.thirst = 0
      this.resting = 3.5
      this.goal = undefined
      this.nextCheck = 5
    }
    return Math.atan2(g.x - p.x, g.z - p.z)
  }
}
