import { Vector3, PerspectiveCamera } from 'three'
import { clamp } from './shared.ts'
import { spawn, height, water, walkingSurface } from './land.ts'
export const newPlayer = () => ({
  ...spawn,
  y: height(spawn.x, spawn.z),
  yaw: 0,
  pitch: -0.13,
  health: 100,
  food: 87,
  drink: 91,
  energy: 100,
  temp: 36.7,
  fatigue: 8,
  wet: 0,
  oxygen: 100,
  sick: 0,
})
export type Player = ReturnType<typeof newPlayer>
export const footRadius = 0.265
type Collision = {
  freeTrunk?: (p: Player, floor: number) => boolean
  onRock?: (x: number, y: number, z: number) => boolean
  blocked: (x: number, y: number, z: number, r: number, h: number) => boolean
  floor: (x: number, y: number, z: number) => number
}
export class Motion {
  v = new Vector3()
  keys = new Set<string>()
  grounded = true
  swim = false
  under = false
  run = false
  speed = 0
  phase = 0
  eye = 1.61
  step = 0
  pushJump = false
  tired = false
  duck = false
  private stepHeight = 0
  look(p: Player, x: number, y: number, s: number) {
    p.yaw -= x * 0.002 * s
    p.pitch = clamp(p.pitch - y * 0.002 * s, -1.53, 1.53)
  }
  update(
    dt: number,
    p: Player,
    c: PerspectiveCamera,
    b: Collision,
    bob: boolean,
    play: (s: string) => void,
    hurt: (n: number) => void
  ) {
    const key = (k: string) => +this.keys.has(k),
      axis = key('KeyD') - key('KeyA'),
      dir = key('KeyW') - key('KeyS'),
      v = this.v
    if (key('ArrowLeft') || key('ArrowRight') || key('ArrowDown') || key('ArrowUp'))
      this.look(
        p,
        (key('ArrowRight') - key('ArrowLeft')) * dt * 735,
        (key('ArrowDown') - key('ArrowUp')) * dt * 555,
        1
      )
    let w = water(p.x, p.z),
      ground = b.floor(p.x, p.y + 0.06, p.z)
    let obstructed = b.blocked(p.x, p.y + 0.02, p.z, footRadius, 1.72)
    if (obstructed && b.freeTrunk?.(p, ground)) {
      ground = b.floor(p.x, p.y + 0.06, p.z)
      w = water(p.x, p.z)
      obstructed = b.blocked(p.x, p.y + 0.02, p.z, footRadius, 1.72)
    }
    this.swim = p.y < w - 1.08 && ground < w - 1.1
    const down = key('ControlLeft') || key('ControlRight') || key('KeyC')
    const duck = !this.swim && (down || obstructed)
    this.eye += (duck ? 1.03 - this.eye : 1.61 - this.eye) * Math.min(1, dt * 14)
    this.duck = !!duck
    if (p.energy < 2) this.tired = true
    if (p.energy >= 23) this.tired = false
    this.run = !!(
      (axis || dir) &&
      !duck &&
      !this.tired &&
      (key('ShiftLeft') || key('ShiftRight')) &&
      p.fatigue < 96
    )
    const s = Math.sin(p.yaw),
      co = Math.cos(p.yaw),
      speed =
        (this.swim ? (this.run ? 3.8 : 2.8) : duck ? 1.8 : this.run ? 7.1 : 4.1) /
        Math.max(1, Math.hypot(axis, dir))
    v.x += ((axis * co - dir * s) * speed - v.x) * Math.min(1, dt * 13)
    v.z += ((-dir * co - axis * s) * speed - v.z) * Math.min(1, dt * 13)
    if (this.swim) {
      v.y +=
        ((down ? -3 : key('Space') ? 4 : clamp((w - 1.23 - p.y) * 3, -0.4, 1.5)) * 1.0 - v.y) *
        Math.min(1, dt * 7)
      this.grounded = false
    } else if (this.pushJump && this.grounded && p.energy > 7 && !duck) {
      v.y = 6.6
      this.grounded = false
      p.energy -= 7
    } else v.y = Math.max(-45, v.y - 19 * dt)
    this.pushJump = false
    const h = duck ? 1.16 : 1.74,
      oldY = p.y
    const move = (x: number, z: number) => {
      if (Math.max(Math.abs(x), Math.abs(z)) > 1110) return
      const next = b.floor(x, p.y + 0.45, z),
        dy = next - p.y
      const stride = Math.abs(x - p.x) + Math.abs(z - p.z)
      if (
        dy > 0.45 ||
        (!this.swim && dy > 0.004 + stride * 1.32 && Math.abs(next - walkingSurface(x, z)) < 0.001)
      )
        return
      if (b.blocked(x, Math.max(p.y, next) + 0.025, z, footRadius, h)) return
      p.x = x
      p.z = z
      p.y = Math.max(p.y, next)
    }
    const px = p.x,
      pz = p.z
    move(p.x + v.x * dt, p.z)
    move(p.x, p.z + v.z * dt)
    let bottom = b.floor(p.x, p.y + 0.03, p.z),
      y = p.y + v.y * dt
    if (v.y > 0 && b.blocked(p.x, y + 0.015, p.z, 0.26, h)) {
      v.y = 0
      y = p.y
    }
    const d = Math.hypot(px - p.x, pz - p.z)
    // Follow a walkable descent instead of bouncing off each terrain triangle.
    // The allowance scales with the step so that very high frame rates and
    // walking off a platform cannot produce an artificial downward pull.
    const followsSlope =
      this.grounded &&
      v.y <= 0 &&
      d > 0 &&
      oldY - bottom <= d * 1.32 + 0.001 &&
      Math.abs(bottom - walkingSurface(p.x, p.z)) < 0.001
    if (y <= bottom || followsSlope) {
      if (v.y < -12 && !this.swim && w - bottom < 0.7) {
        let impact = -v.y
        if (d > 0 && Math.abs(bottom - walkingSurface(p.x, p.z)) < 0.001) {
          // The component of velocity following a downhill grade is not an
          // impact. Ignore discontinuities and keep real cliff falls damaging.
          const descent = walkingSurface(px, pz) - bottom
          if (descent > 0 && descent <= d * 1.32) impact -= Math.min(descent / dt, impact * 0.32)
        }
        if (impact > 12) hurt(Math.min(100, (impact - 12) * 5))
      }
      y = bottom
      v.y = 0
      this.grounded = true
    } else this.grounded = false
    p.y = y
    this.speed = d / Math.max(0.0001, dt)
    if (this.speed < 0.35) this.run = false
    if (this.grounded || this.swim) {
      this.phase += d * 3.4
      this.step += d
      if (this.step > 1.75) {
        this.step = 0
        play(
          y < w
            ? 'water'
            : b.onRock?.(p.x, y, p.z)
              ? 'rock'
              : y - height(p.x, p.z) > 0.08
                ? 'wood'
                : y < 3
                  ? 'sand'
                  : y > 70
                    ? 'rock'
                    : 'grass'
        )
      }
    }
    if (this.grounded && y - oldY > 0.13) this.stepHeight = Math.min(0.31, this.stepHeight + y - oldY)
    this.stepHeight *= Math.exp(-dt * 16)
    this.under = p.y + this.eye < w - 0.03
    c.position.set(
      p.x,
      p.y +
        this.eye -
        this.stepHeight +
        (bob ? Math.sin(this.phase * 1.65) * 0.021 * Math.min(this.speed / 4, 1) : 0),
      p.z
    )
    c.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    c.updateMatrixWorld()
  }
}
