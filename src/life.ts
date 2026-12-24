import * as T from 'three'
import { Forms, grainMaterial } from './organic'
import { height, water, noise } from './land'
import { itemShape } from './hands'
import { Forager, type GrazingPatch } from './foraging'
import type { Env, Drop } from './shared'

const rand = Math.random,
  sin = Math.sin,
  cos = Math.cos
const species = [
  'rabbit',
  'bird',
  'fish',
  'deer',
  'bird',
  'boar',
  'rabbit',
  'deer',
  'fish',
  'wolf',
  'bird',
  'rabbit',
  'fish',
  'boar',
  'deer',
  'wolf',
  'fish',
  'bird',
]
function animal(kind: string) {
  const f = new Forms(),
    bones: T.Bone[] = []
  function bone(x = 0, y = 0, z = 0) {
    const b = new T.Bone()
    b.position.set(x, y, z)
    if (bones.length) bones[0].add(b)
    f.joint = bones.length
    bones.push(b)
  }
  bone()
  const fish = kind === 'fish',
    bird = kind === 'bird',
    rabbit = kind === 'rabbit',
    deer = kind === 'deer',
    boar = kind === 'boar',
    wolf = kind === 'wolf'
  const c = fish ? 0x598479 : bird ? 0xe8dfcd : rabbit ? 0xb09a81 : deer ? 0xb97544 : boar ? 0x694b37 : 0x89847c
  const pale = boar ? 0x966d52 : 0xe7d4b5,
    dark = 0x322823
  if (bird || fish) {
    f.profile(
      c,
      [
        [0, 0, -0.32, 0, 0],
        [0, 0, -0.16, 0.04, 0.045],
        [0, 0, 0, 0.08, 0.095],
        [0, 0.01, 0.13, 0.065, 0.06],
        [0, 0.01, 0.22, 0, 0],
      ],
      pale
    )
    f.egg(c, 0, 0, -0.27, fish ? 0.014 : 0.084, fish ? 0.091 : 0.011, 0.083)
    if (bird) {
      f.egg(c, 0, 0.071, 0.163, 0.056, 0.061, 0.075)
      f.rod(0xffae31, [0, 0.06, 0.21], [0, 0.05, 0.31], 0.018, 0.005)
      for (const s of [-1, 1]) f.rod(0xd3863b, [s * 0.03, -0.044, 0], [s * 0.03, -0.113, -0.042], 0.008, 0.004)
    } else {
      f.egg(0x497264, 0, 0.063, -0.081, 0.012, 0.054, 0.048, -0.55)
      for (let i = 0; i < 11; i++)
        for (const s of [-1, 1]) {
          const z = 0.022 * sin(i * 6) - 0.095 + 0.016 * i
          f.egg(
            0x334837,
            s * (0.073 - 0.22 * Math.abs(z)),
            0.034 + 0.006 * sin(i * 4),
            z,
            0.008,
            0.006,
            0.006,
            0,
            5
          )
        }
    }
    for (const s of [-1, 1]) {
      f.egg(dark, s * 0.048, bird ? 0.081 : 0.032, bird ? 0.19 : 0.137, 0.009, 0.01, 0.01)
      bone(0, 0, 0)
      f.egg(
        fish ? 0xce8049 : 0xb1b9bd,
        s * (bird ? 0.224 : 0.084),
        0.01,
        0,
        bird ? 0.23 : 0.043,
        0.018,
        0.099,
        0,
        8
      )
      if (bird)
        for (let i = 0; i < 5; i++)
          f.egg(0x404952, s * (0.49 - i * 0.022), 0, 0.051 - i * 0.036, 0.18 - i * 0.014, 0.012, 0.026, 0, 6)
    }
  } else {
    const h = deer ? 0.82 : boar ? 0.449 : rabbit ? 0.274 : 0.586,
      y = h + (deer ? 0.53 : boar ? 0.012 : rabbit ? 0.221 : 0.188)
    const bulk = boar ? 1.3 : wolf ? 0.89 : 1
    f.profile(
      c,
      [
        [0, h, -0.65, 0, 0],
        [0, h, -0.54, 0.177, 0.19],
        [0, h, -0.413, 0.221, 0.237 * bulk],
        [0, h - 0.013, -0.11, 0.197, 0.222 * bulk],
        [0, h + 0.01, 0.283, 0.227, 0.288 * bulk],
        [0, h, 0.444, 0.186, 0.234],
        [0, h, 0.551, 0, 0],
      ],
      pale,
      16,
      0.056
    )
    if (boar) {
      f.strand(
        dark,
        [
          [0, h + 0.08, -0.545],
          [0, h + 0.165, -0.66],
          [0.066, h + 0.115, -0.697],
          [0, h + 0.056, -0.679],
        ],
        0.016
      )
      f.egg(0x4e372b, 0, h + 0.301, 0.247, 0.102, 0.099, 0.243, -0.21)
      for (let j = 0; j < 42; j++) {
        const x = 0.058 * sin(j * 72),
          z = 0.39 - j * 0.011
        f.rod(
          j % 3 ? 0x433126 : 0x543628,
          [x, h + 0.282, z],
          [x, h + 0.338 + z * 0.205 + 0.021 * sin(j), z - 0.083],
          0.019,
          0.002,
          5
        )
      }
    } else if (wolf) {
      f.strand(
        0x665e55,
        [
          [0, h + 0.084, -0.455],
          [0, h - 0.04, -0.693],
          [0, h - 0.233, -0.865],
          [0, h - 0.216, -0.985],
        ],
        0.085,
        10
      )
      f.egg(0xa59883, 0, h - 0.217, -0.994, 0.073, 0.083, 0.124, -0.27)
      f.egg(0x655f58, 0, h + 0.132, -0.077, 0.161, 0.087, 0.46, -0.03)
    } else f.egg(pale, 0, h - 0.039, -0.621, 0.087, 0.098, 0.119, -0.64)
    if (deer)
      for (const s of [-1, 1])
        for (let i = 0; i < 17; i++) {
          const z = -0.41 + i * 0.04,
            x = 0.201 - 0.021 * (i % 2) + 0.009 * cos(i * 3)
          f.egg(
            0xf1d6a2,
            s * x,
            h + 0.077 + 0.049 * (i % 2) + 0.021 * cos(i * 7),
            z,
            0.012,
            0.014 + 0.005 * sin(i),
            0.015,
            0,
            6
          )
        }
    bone(0, h, 0.34)
    f.rod(c, [0, h, 0.308], [0, y, 0.597], 0.202, 0.114, 16, 0.045)
    f.egg(boar ? c : pale, 0, h + (y - h) * 0.416, 0.539, 0.122, deer ? 0.26 : 0.115, 0.089, 0.43)
    f.profile(
      c,
      [
        [0, y, 0.41, 0, 0],
        [0, y, 0.56, 0.152, 0.16],
        [0, y, 0.698, 0.133, 0.137],
        [0, y - 0.049, 0.767, 0.104, 0.086],
        [0, y - 0.074, 0.887, 0.072, 0.061],
        [0, y - 0.059, 0.91, 0, 0],
      ],
      pale,
      14,
      0.026
    )
    if (boar) {
      f.rod(0x6a4237, [0, y - 0.05, 0.751], [0, y - 0.034, 0.965], 0.122, 0.091, 14)
      f.egg(0x9b6552, 0, y - 0.032, 0.959, 0.105, 0.077, 0.024)
    } else f.egg(dark, 0, y - 0.046, 0.88, 0.065, 0.042, 0.034)
    for (const s of [-1, 1]) {
      if (boar) {
        f.egg(dark, s * 0.046, y - 0.028, 0.982, 0.019, 0.026, 0.011)
        f.strand(
          0xe4d4b4,
          [
            [s * 0.082, y - 0.118, 0.816],
            [s * 0.127, y - 0.08, 0.862],
            [s * 0.138, y - 0.045, 0.869],
          ],
          0.018
        )
        f.rod(0xe4d4b4, [s * 0.138, y - 0.045, 0.869], [s * 0.149, y + 0.017, 0.844], 0.018, 0.001)
      }
      if (wolf) {
        f.egg(pale, s * 0.103, y - 0.026, 0.642, 0.062, 0.072, 0.128, -0.15, 10, 0.157)
        f.egg(0x4b4541, s * 0.082, y + 0.069, 0.675, 0.063, 0.026, 0.082, 0.091)
        f.vertical(
          0x655d51,
          [
            [s * 0.083, y + 0.063, 0.576, 0.084, 0.073],
            [s * 0.126, y + 0.178, 0.564, 0.052, 0.067],
            [s * 0.172, y + 0.285, 0.536, 0, 0],
          ],
          8
        )
        f.egg(0xa66052, s * 0.14, y + 0.179, 0.608, 0.031, 0.059, 0.013, -0.24, 8, 0.03, -s * 0.4)
        for (let i = 0; i < 9; i++) {
          const z = 0.564 - i * 0.022
          f.egg(
            i % 2 ? 0x98928a : 0x877f75,
            s * (0.142 + 0.021 * sin(i)),
            y - 0.068,
            z,
            0.043,
            0.084,
            0.1,
            -0.68,
            7,
            0.195
          )
        }
      } else {
        f.egg(c, s * 0.13, y + 0.164, 0.54, 0.064, rabbit ? 0.32 : 0.148, 0.045, -0.3, 9, 0, -s * 0.53)
        f.egg(
          0xca8972,
          s * 0.139,
          y + 0.175,
          0.575,
          0.037,
          rabbit ? 0.247 : 0.097,
          0.018,
          -0.3,
          7,
          0,
          -s * 0.53
        )
      }
      f.egg(0x33231b, s * 0.125, y + 0.034, 0.696, 0.023, 0.022, 0.028)
      f.egg(wolf ? 0xbf8b32 : 0x160f0d, s * 0.139, y + 0.036, 0.704, 0.013, 0.017, 0.021)
      f.egg(0xf7ebcb, s * 0.148, y + 0.044, 0.714, 0.004, 0.005, 0.005, 0, 6)
      if (deer) {
        f.strand(
          0xb8986d,
          [
            [s * 0.08, y + 0.096, 0.62],
            [s * 0.18, y + 0.225, 0.576],
            [s * 0.271, y + 0.318, 0.467],
            [s * 0.265, y + 0.425, 0.314],
          ],
          0.017
        )
        f.rod(0xd4b389, [s * 0.265, y + 0.425, 0.314], [s * 0.227, y + 0.55, 0.265], 0.018, 0.002)
        f.rod(0xd0a272, [s * 0.18, y + 0.225, 0.576], [s * 0.205, y + 0.369, 0.706], 0.017, 0.004)
        f.rod(0xd0a272, [s * 0.271, y + 0.318, 0.467], [s * 0.267, y + 0.511, 0.516], 0.016, 0.002)
      }
    }
    for (const s of [-1, 1])
      for (const j of [-1, 1]) {
        const x = 0.127 * s,
          z = 0.363 * j,
          l = h * 0.486,
          knee = z - j * 0.066
        bone(x, h, z)
        f.egg(c, x, h * 0.868, z, 0.103, h * 0.299 + 0.035, 0.134, -0.22 * j)
        f.rod(c, [x, h, z], [x, l, knee], 0.092, 0.046)
        bone(x, l, knee)
        f.egg(c, x, l, knee, 0.049, 0.06, 0.052)
        f.rod(wolf ? pale : c, [x, l, knee], [x, 0.049, z], 0.041, 0.031)
        f.egg(wolf || rabbit ? pale : dark, x, 0.038, z + 0.028, 0.048, 0.053, 0.071)
      }
  }
  const g = f.geometry(true)
  return { g, bones, scale: rabbit ? 0.354 : deer ? 1.18 : boar ? 1.21 : 1 }
}
export const windupSeconds = 0.65
const impactSeconds = 0.24
export type Predator = 'wolf' | 'boar'
export interface Animal {
  kind: string
  mesh: T.SkinnedMesh
  hp: number
  age: number
  wait: number
  yaw: number
  flee: number
  damage: number
  pushX: number
  pushZ: number
  step: number
  last: number
  home: T.Vector3
  voice: number
  speed: number
  avoid: number
  retreat: number
  windup: number
  ground: number
  forage?: Forager
}

const limit = (v: number) => Math.max(-1, Math.min(1, v))
function stance(a: Animal, near: boolean) {
  const { mesh: m, speed, kind: k, step } = a,
    b = m.skeleton.bones,
    s = m.scale.x
  const rabbit = k === 'rabbit',
    idle = speed < 0.19
  const stride = Math.min(1, speed * 0.76),
    leap = Math.max(0, sin(step))
  const body = b[0],
    neck = b[1]
  body.position.y =
    a.damage > 0
      ? 0.14 * sin((Math.PI * a.damage) / impactSeconds)
      : idle
        ? 0.006 * sin(a.age * 4)
        : rabbit
          ? 0.14 * leap
          : -0.024 * Math.abs(sin(step))
  body.rotation.z = 0.025 * sin(step) * stride
  // Draw back until the last fifth, then extend the head and shoulders.
  const progress = a.windup > 0 ? 1 - a.windup / windupSeconds : 0
  const coil = Math.sin(Math.min(progress / 0.8, 1) * Math.PI * 0.5)
  const thrust = Math.max(0, (progress - 0.8) * 5)
  body.position.y -= 0.095 * coil - 0.12 * thrust
  body.position.z = -0.11 * coil + 0.33 * thrust
  const graze =
    idle && !a.windup && a.flee <= 0 && (!!a.forage?.resting || (k !== 'wolf' && sin(a.age * 0.9) > -0.18))
  const lean = graze
    ? (k === 'deer' ? 1.64 : k === 'boar' ? 0.59 : 0.83) + 0.094 * sin(a.age * 2)
    : 0.025 + 0.057 * sin(step)
  neck.rotation.x += 0.13 * (lean + 0.32 * coil - 0.65 * thrust - neck.rotation.x)
  neck.rotation.y = 0.082 * sin(a.age * 1.35) + 0.042 * cos(a.age * 2.67)
  const yaw = m.rotation.y
  for (let j = 0; j < 4; j++) {
    const thigh = b[2 + j * 2],
      shin = b[3 + j * 2]
    const { x, y: h, z } = thigh.position
    const phase = step + (rabbit ? (j % 2 ? Math.PI : 0) : j === 0 || j === 3 ? 0 : Math.PI)
    const reach = h * 0.513 * stride * sin(phase),
      lift = h * 0.215 * stride * Math.max(0, cos(phase))
    const footZ = z + reach
    let correction = 0
    if (near) {
      const gx = m.position.x + s * (x * cos(yaw) + footZ * sin(yaw)),
        gz = m.position.z + s * (footZ * cos(yaw) - x * sin(yaw))
      correction = T.MathUtils.clamp((height(gx, gz) - m.position.y) / s, -0.17, 0.17)
    }
    const legY = h + body.position.y - lift - correction - 0.018
    const length = Math.hypot(legY, reach)
    const u = shin.position,
      lower = h + u.y
    const l1 = Math.hypot(u.y, u.z),
      l2 = Math.hypot(lower, u.z)
    const dir = Math.atan2(-reach, legY)
    const upper =
      dir + Math.sign(z) * Math.acos(limit((length * length + l1 * l1 - l2 * l2) / (2 * l1 * length)))
    const bottom =
      dir - Math.sign(z) * Math.acos(limit((length * length + l2 * l2 - l1 * l1) / (2 * l2 * length)))
    thigh.rotation.x = upper - Math.atan2(-u.z, -u.y)
    shin.rotation.x = bottom - Math.atan2(u.z, lower) - thigh.rotation.x
  }
}
function softShade() {
  const g = new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2)
  const alpha = new Float32Array(g.attributes.position.count * 4)
  alpha[3] = 0.68
  g.setAttribute('color', new T.BufferAttribute(alpha, 4))
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true })
  const batch = new T.InstancedMesh(g, m, species.length)
  batch.frustumCulled = false
  batch.count = 0
  return batch
}
export class Life {
  private mat = grainMaterial()
  // Share a small palette across the herd. No per-hit textures or changes
  // to the base material shared with nearby creatures and dropped items.
  private flash = Array.from({ length: 8 }, (_, i) => {
    const m = this.mat.clone()
    const t = (i + 1) / 8
    m.color.setRGB(1 + 1.45 * t, 1 - 0.925 * t, 1 - 0.94 * t)
    m.emissive.setRGB(0.34 * t, 0.009 * t, 0.005 * t)
    return m
  })
  private models = new Map<string, ReturnType<typeof animal>>()
  private items = new Map<string, T.BufferGeometry>()
  private ground = new Map<Drop, T.Mesh>()
  private nearbyDrops = new Set<Drop>()
  private lootCenter = new T.Vector3()
  private lootCount = -1
  private lastDrop?: Drop
  private refreshLoot = 0
  private herd: Animal[] = []
  private shade = softShade()
  private temp = new T.Object3D()
  private normal = new T.Vector3()
  private up = new T.Vector3(0, 1, 0)
  private ray = new T.Vector3()
  private tick = 0
  private cooldown = 0
  attacker: Animal | null = null
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private drops: Drop[],
    private blocked: (x: number, y: number, z: number, r: number) => boolean,
    private hurt: (amount: number, source: Predator) => void,
    private sound?: (kind: string, pan: number, distance: number) => void,
    private patch?: GrazingPatch
  ) {
    scene.add(this.shade)
  }
  private cancelStrike(a: Animal) {
    if (this.attacker === a) this.attacker = null
    a.windup = 0
  }
  private attackClear(from: T.Vector3, feet: number, distance: number) {
    if (Math.abs(feet - from.y) > 1.04) return false
    const p = this.camera.position
    const steps = Math.max(2, Math.ceil(distance / 0.14))
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      if (
        this.blocked(
          from.x + (p.x - from.x) * t,
          from.y + 0.36 + (feet - from.y) * t,
          from.z + (p.z - from.z) * t,
          0.1
        )
      )
        return false
    }
    return true
  }
  private tryStrike(a: Animal, dt: number, feet: number) {
    const kind = a.kind
    if ((kind !== 'wolf' && kind !== 'boar') || this.cooldown > 0 || (this.attacker && this.attacker !== a))
      return
    const p = this.camera.position,
      m = a.mesh,
      pos = m.position
    const dx = p.x - pos.x,
      dz = p.z - pos.z,
      d = Math.hypot(dx, dz)
    if (!a.windup) {
      if (d > 1.72 || !this.attackClear(pos, feet, d)) return
      this.attacker = a
      a.windup = windupSeconds
      a.speed = 0
      return
    }
    // Never pay out an entire warning from accumulated distant-LOD time.
    a.windup = Math.max(0, a.windup - dt)
    if (a.windup > 0) return
    this.cancelStrike(a)
    const inFront = dx * Math.sin(m.rotation.y) + dz * Math.cos(m.rotation.y) >= 0.5 * d
    const hit = d <= 1.84 && inFront && this.attackClear(pos, feet, d)
    if (hit) this.hurt(7, kind)
    this.cooldown = hit ? 2.3 : 0.6
    a.retreat = hit ? 1.17 : 0.85
    a.flee = a.retreat - 0.11
  }
  private remove(a: Animal) {
    this.cancelStrike(a)
    this.scene.remove(a.mesh)
    a.mesh.skeleton.dispose()
    this.herd.splice(this.herd.indexOf(a), 1)
  }
  private spawn(k: string, submerged = false) {
    const p = this.camera.position
    for (let i = 0; i < 8; i++) {
      const angle = rand() * 6.28,
        r = submerged ? 3 + rand() * 7 : k === 'wolf' || k === 'boar' ? 28 + rand() * 46 : 9 + rand() * 42
      const x = p.x + sin(angle) * r,
        z = p.z + cos(angle) * r,
        w = water(x, z),
        g = height(x, z)
      const y =
        k === 'bird'
          ? Math.max(w, g) + 7 + rand() * 9
          : k === 'fish'
            ? Math.max(
                g + 0.25,
                Math.min(w - 0.3, submerged ? p.y + rand() * 2.6 - 1.3 : w - 0.29 - rand() * 0.56)
              )
            : g
      if (k === 'fish' ? g > w - 0.42 : k !== 'bird' && (g <= w + 0.18 || this.blocked(x, y, z, 0.51))) continue
      if (!this.models.has(k)) this.models.set(k, animal(k))
      const { g: geo, bones, scale } = this.models.get(k)!
      const m = new T.SkinnedMesh(geo, this.mat)
      const b = bones.map((o) => {
        const v = new T.Bone()
        v.position.copy(o.position)
        return v
      })
      b[0].add(...b.slice(1))
      if (b.length === 10)
        for (let j = 3; j < 10; j += 2) {
          b[j].position.sub(b[j - 1].position)
          b[j - 1].add(b[j])
        }
      m.add(b[0])
      m.bind(new T.Skeleton(b))
      m.castShadow = true
      m.receiveShadow = true
      m.scale.setScalar(scale * (0.91 + rand() * 0.16))
      m.position.set(x, y, z)
      m.rotation.y = angle
      this.scene.add(m)
      this.herd.push({
        kind: k,
        mesh: m,
        hp: k === 'boar' ? 4 : k === 'wolf' || k === 'deer' ? 3 : 1,
        age: rand() * 48,
        wait: 0,
        yaw: angle,
        flee: 0,
        damage: 0,
        pushX: 0,
        pushZ: 0,
        step: rand() * 6,
        last: 0,
        home: m.position.clone(),
        voice: rand() * 6,
        speed: 0,
        avoid: 0,
        retreat: 0,
        windup: 0,
        ground: g,
        forage: k === 'bird' || k === 'fish' ? undefined : new Forager(Math.abs(x * 11.73 + z * 5.17) % 49),
      })
      break
    }
  }
  private shades() {
    const o = this.temp
    this.shade.count = 0
    for (const a of this.herd) {
      const { x, y, z } = a.mesh.position
      if (
        !a.mesh.visible ||
        a.kind === 'fish' ||
        (a.kind === 'bird' && y - a.ground > 0.3) ||
        a.mesh.position.distanceTo(this.camera.position) > 30
      )
        continue
      const scale = a.mesh.scale.x * (a.kind === 'bird' ? 0.46 : 1)
      o.position.set(x, y + 0.039, z)
      const n = this.normal
        .set(height(x - 0.33, z) - height(x + 0.33, z), 0.66, height(x, z - 0.33) - height(x, z + 0.33))
        .normalize()
      o.quaternion.setFromUnitVectors(this.up, n)
      o.rotateY(a.mesh.rotation.y)
      o.scale.set(0.5 * scale, 1, 0.86 * scale)
      o.updateMatrix()
      this.shade.setMatrixAt(this.shade.count++, o.matrix)
    }
    this.shade.instanceMatrix.needsUpdate = true
  }
  update(dt: number, e: Env, feet = this.camera.position.y - 1.61) {
    const p = this.camera.position
    this.cooldown -= dt
    this.tick++
    if (
      e.underwater &&
      this.tick % 11 === 0 &&
      this.herd.length < species.length + 6 &&
      this.herd.filter((a) => a.kind === 'fish' && a.mesh.position.distanceTo(p) < 13).length < 6
    )
      this.spawn('fish', true)
    if (this.tick % 8 === 1 && this.herd.length < species.length) {
      const k = species[((this.tick - 1) / 8) % species.length]
      if (this.herd.filter((a) => a.kind === k).length < species.filter((s) => s === k).length) this.spawn(k)
    }
    // 扔在遥远营地的物品只保留存档数据，走近再创建可见模型。
    if (
      this.lootCount !== this.drops.length ||
      this.lastDrop !== this.drops.at(-1) ||
      this.lootCenter.distanceToSquared(p) > 16 ||
      (this.refreshLoot -= dt) < 0
    ) {
      this.lootCenter.copy(p)
      this.refreshLoot = 1
      this.lootCount = this.drops.length
      this.lastDrop = this.drops.at(-1)
      this.nearbyDrops.clear()
      for (const d of this.drops) if ((d.x - p.x) ** 2 + (d.z - p.z) ** 2 < 64 * 64) this.nearbyDrops.add(d)
      for (const [d, m] of this.ground)
        if (!this.nearbyDrops.has(d)) {
          this.scene.remove(m)
          this.ground.delete(d)
        }
    }
    for (const d of this.nearbyDrops) {
      if (!this.ground.has(d)) {
        const id = d.stack.id
        if (!this.items.has(id)) {
          const g = itemShape(id)
          g.rotateZ(Math.PI * 0.5)
          g.computeBoundingBox()
          const c = g.boundingBox!.getCenter(new T.Vector3())
          g.translate(-c.x, 0.012 - g.boundingBox!.min.y, -c.z)
          this.items.set(id, g)
        }
        const m = new T.Mesh(this.items.get(id)!, this.mat)
        m.castShadow = m.receiveShadow = true
        m.position.set(d.x, d.y, d.z)
        if (Math.abs(height(d.x, d.z) - d.y) < 0.1) {
          const n = new T.Vector3(
            height(d.x - 0.18, d.z) - height(d.x + 0.18, d.z),
            0.36,
            height(d.x, d.z - 0.18) - height(d.x, d.z + 0.18)
          ).normalize()
          m.quaternion.setFromUnitVectors(this.normal.set(0, 1, 0), n)
        }
        m.rotateY(d.x * 14 + d.z * 17)
        this.scene.add(m)
        this.ground.set(d, m)
      } else this.ground.get(d)!.position.y = d.y
    }
    for (let i = this.herd.length - 1; i >= 0; i--) {
      const a = this.herd[i],
        m = a.mesh,
        pos = m.position,
        k = a.kind,
        dist = pos.distanceTo(p)
      if (dist > 104) {
        this.remove(a)
        continue
      }
      if (a.windup && dist > 5) this.cancelStrike(a)
      a.last += dt
      if (dist > 32 && a.last < 0.15) continue
      const t = a.last
      a.last = 0
      a.wait -= t
      a.flee -= t
      a.age += t
      a.voice -= t
      a.avoid -= t
      a.retreat -= t
      const bird = k === 'bird',
        fish = k === 'fish',
        wild = k === 'wolf' || k === 'boar'
      if (a.damage > 0) {
        this.recoil(a, t)
        if (!a.damage && a.hp <= 0) this.remove(a)
        else if (!bird && !fish) stance(a, true)
        continue
      }
      const active = bird || fish || e.daylight > 0.25 !== (k === 'wolf')
      const range = pos.distanceTo(a.home)
      const attack =
        wild &&
        dist < (k === 'wolf' && active ? 14 : 6) &&
        range < 24 &&
        a.hp > 1 &&
        Math.abs(p.y - pos.y) < 3 &&
        a.retreat <= 0 &&
        a.flee <= 0
      if (attack) this.tryStrike(a, dt, feet)
      else if (a.windup) this.cancelStrike(a)
      if (!wild && dist < (bird ? 3.1 : fish ? 2.7 : 6)) a.flee = 2.35
      if (this.sound && a.voice <= 0 && (attack || (bird && active) || (k === 'deer' && a.flee > 0))) {
        const side =
          (pos.x - p.x) * this.camera.matrixWorld.elements[0] +
          (pos.z - p.z) * this.camera.matrixWorld.elements[2]
        this.sound(k, side / Math.max(dist, 0.1), dist)
        a.voice = attack ? 3 + rand() * 4 : 16 + rand() * 19
      }
      const foraging = a.forage
      const heading = foraging?.update(
        t,
        pos,
        k,
        active && !attack && a.flee <= 0 && range < 18,
        this.blocked,
        this.patch
      )
      if (a.wait <= 0) {
        a.wait = 2 + rand() * 4
        a.yaw += rand() * 4 - 2
        // Roam on gentler ground between visits to real patches and stream banks.
        if (!bird && !fish && heading === undefined && !foraging?.resting) {
          let best = Infinity
          for (let j = 0; j < 7; j++) {
            const r = rand() * 6.28,
              x = pos.x + sin(r) * 7,
              z = pos.z + cos(r) * 7,
              y = height(x, z)
            const score =
              (a.age % 45 < 13 ? y - water(x, z) : Math.abs(y - pos.y) + noise(x * 0.23, z * 0.23)) +
              rand() * 0.5
            if (y > water(x, z) && score < best && !this.blocked(x, y, z, 0.44)) {
              best = score
              a.yaw = r
            }
          }
        }
      }
      if (a.avoid < 0 || a.windup > 0) {
        if (attack || a.flee > 0) a.yaw = Math.atan2(p.x - pos.x, p.z - pos.z) + (attack ? 0 : Math.PI)
        else if (heading !== undefined) a.yaw = heading
        else if (range > (bird ? 35 : 18)) a.yaw = Math.atan2(a.home.x - pos.x, a.home.z - pos.z)
      }
      const land = bird && a.flee < 0 && (a.age % 31 < 11 || e.daylight < 0.17) && pos.y - a.ground < 0.35
      const target =
        a.windup > 0
          ? 0
          : bird
            ? land
              ? 0
              : 4.1
            : fish
              ? a.flee > 0
                ? 1.6
                : 0.65
              : attack
                ? 3.4
                : a.flee > 0
                  ? 4.3
                  : foraging?.resting
                    ? 0
                    : foraging?.goal
                      ? 1.08
                      : active && a.wait > 1.6
                        ? 0.94
                        : 0
      const speed = (a.speed += (target - a.speed) * Math.min(1, t * (a.flee > 0 ? 9 : 5)))
      const turn = Math.atan2(sin(a.yaw - m.rotation.y), cos(a.yaw - m.rotation.y))
      const yaw = (m.rotation.y += turn * Math.min(1, t * (attack || a.flee > 0 ? 8 : 3)))
      const advance = t * speed * (bird ? 1 : Math.max(0.2, cos(turn * 0.75)))
      const x = pos.x + sin(yaw) * advance,
        z = pos.z + cos(yaw) * advance,
        y = height(x, z),
        w = water(x, z)
      a.ground = y
      if (bird) {
        const floor = Math.max(w, y) + 0.114
        const rest =
          a.flee < 0 && (a.age % 31 < 11 || e.daylight < 0.17) && y > w + 0.1 && !this.blocked(x, y, z, 0.4)
        const altitude = rest ? floor : floor + 5 + 1.24 * sin(a.age)
        pos.set(x, Math.max(floor, pos.y + T.MathUtils.clamp(altitude - pos.y, -t * 1.88, t * 3.26)), z)
      } else if (
        fish
          ? y < w - 0.41
          : y > w + 0.05 && Math.abs(y - pos.y) < 0.074 + advance * 0.68 && !this.blocked(x, y, z, 0.36)
      ) {
        const swimY = fish ? T.MathUtils.clamp(a.home.y + 0.23 * sin(a.age * 0.9), y + 0.16, w - 0.18) : y
        pos.set(x, swimY, z)
      } else if (a.avoid < 0) {
        a.yaw += 1.9
        a.avoid = 0.52
      }
      a.step += t * (bird ? 9 : fish ? 6 : k === 'rabbit' ? speed * 7.2 : 4 * speed)
      const b = m.skeleton.bones
      if (bird || fish) {
        if (fish) b[0].rotation.y = sin(a.step) * 0.21
        else {
          b[0].rotation.z = land ? 0 : limit(turn) * 0.34
          b[1].rotation.y = -(b[2].rotation.y = land ? 1.39 : 0.12)
          b[1].rotation.z = -(b[2].rotation.z = land
            ? 0.12
            : sin(a.step) * (0.31 + 0.38 * Math.max(0, sin(a.age * 1.81))))
        }
      } else stance(a, dist < 25)
    }
    this.shades()
  }
  targetDepth = Infinity
  target(maxDistance = 3.5, hunting = false): Animal | Drop | null {
    const d = this.camera.getWorldDirection(this.ray),
      v = this.normal
    let found: Animal | Drop | null = null,
      best = Math.min(3.5, maxDistance)
    const test = (o: Animal | Drop, p: T.Vector3, h: number, r: number) => {
      v.copy(p).sub(this.camera.position)
      v.y += h
      const t = v.dot(d)
      if (t > 0 && t < best && v.lengthSq() - t * t < r * r) {
        found = o
        best = t
      }
    }
    for (const a of this.herd)
      if (a.hp > 0) test(a, a.mesh.position, ['bird', 'fish', 'rabbit'].includes(a.kind) ? 0.08 : 0.64, 0.53)
    if (!hunting || !found) for (const [o, m] of this.ground) test(o, m.position, 0.073, 0.44)
    this.targetDepth = found ? best : Infinity
    return found
  }
  private recoil(a: Animal, dt: number) {
    const p = a.mesh.position
    const before = a.damage / impactSeconds
    a.damage = Math.max(0, a.damage - dt)
    const left = a.damage / impactSeconds
    a.mesh.material = left > 0 ? this.flash[Math.min(7, Math.floor(left * 12))] : this.mat
    // Integrate the same distance at every frame rate. Sweep in small steps
    // so a slow frame cannot push the animal through a door, cliff or shore.
    const travel = before * before - left * left
    const steps = Math.ceil(travel / 0.075)
    for (let i = 0; i < steps; i++) {
      const x = p.x + (a.pushX * travel) / steps
      const z = p.z + (a.pushZ * travel) / steps
      const g = height(x, z),
        w = water(x, z)
      const fish = a.kind === 'fish',
        bird = a.kind === 'bird'
      const y = bird
        ? Math.max(p.y, Math.max(g, w) + 0.114)
        : fish
          ? T.MathUtils.clamp(p.y, g + 0.16, w - 0.18)
          : g
      if (
        (fish ? g > w - 0.41 : !bird && g <= w + 0.05) ||
        Math.abs(y - p.y) > 0.14 ||
        this.blocked(x, y, z, 0.36)
      ) {
        a.pushX = a.pushZ = 0
        break
      }
      a.ground = g
      p.set(x, y, z)
    }
  }
  hit(a: Animal, power: number) {
    if (a.hp <= 0 || !this.herd.includes(a)) return false
    this.cancelStrike(a)
    a.hp -= power
    const canFight = (a.kind === 'wolf' || a.kind === 'boar') && a.hp > 1
    a.flee = canFight ? 0.85 : 4
    if (canFight) a.retreat = Math.max(a.retreat, a.flee)
    const dx = a.mesh.position.x - this.camera.position.x
    const dz = a.mesh.position.z - this.camera.position.z
    const yaw = dx || dz ? Math.atan2(dx, dz) : Math.PI + this.camera.rotation.y
    const distance = a.kind === 'boar' ? 0.78 : a.kind === 'fish' ? 0.55 : 1.04
    a.pushX = sin(yaw) * distance
    a.pushZ = cos(yaw) * distance
    a.speed = a.last = 0
    a.damage = impactSeconds
    a.mesh.material = this.flash[7]
    // Award loot immediately, but let even a one-hit animal finish the flash.
    return a.hp <= 0
  }
  fish(point?: T.Vector3) {
    if (point) {
      const found = this.herd.find(
        (a) => a.hp > 0 && a.kind === 'fish' && a.mesh.position.distanceTo(point) < 5
      )
      if (found) this.remove(found)
      return !!found || height(point.x, point.z) < water(point.x, point.z) - 0.3
    }
    const p = this.camera.position
    for (const a of this.herd)
      if (a.hp > 0 && a.kind === 'fish' && a.mesh.position.distanceTo(p) < 5) {
        this.remove(a)
        return true
      }
    for (let i = 0; i < 12; i++) {
      const x = p.x + cos(i * 0.524) * 4,
        z = p.z + sin(i * 0.524) * 4,
        w = water(x, z)
      if (height(x, z) < w - 0.24 && Math.abs(p.y - w) < 5) return true
    }
    return false
  }
  dispose() {
    this.scene.remove(this.shade)
    this.shade.geometry.dispose()
    this.shade.material.dispose()
    this.shade.dispose()
    for (const m of this.ground.values()) this.scene.remove(m)
    while (this.herd.length) this.remove(this.herd[0])
    for (const m of this.models.values()) m.g.dispose()
    for (const g of this.items.values()) g.dispose()
    this.mat.map?.dispose()
    for (const m of this.flash) m.dispose()
    this.mat.dispose()
  }
}
