import * as T from 'three'
import { height, water } from './land'
import { clamp } from './shared'
import type { Hands } from './hands'

/** The float and line have a single lifetime per world. A cast is cancelled on tool change. */
export class Angling {
  readonly shape = new T.Group()
  private float = new T.Group()
  private ring = new T.Mesh(
    new T.RingGeometry(0.94, 1, 36),
    new T.MeshBasicMaterial({
      color: 0xf8f4d3,
      transparent: true,
      opacity: 0.65,
      side: T.DoubleSide,
      depthWrite: false,
    })
  )
  private cord = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xffedb8, transparent: true, opacity: 0.72 })
  )
  private tip = new T.Vector3()
  private start = new T.Vector3()
  private time = 0
  private wait = 0
  private alerted = false
  point = new T.Vector3()
  active = false
  get biting() {
    return this.active && this.time >= this.wait
  }
  get window() {
    return clamp((this.wait + 2.8 - this.time) / 2.8, 0, 1)
  }
  constructor(scene: T.Scene) {
    const red = new T.MeshStandardMaterial({ color: 0xdd462b, roughness: 0.52 })
    const light = new T.MeshStandardMaterial({ color: 0xfde7aa, roughness: 0.66 })
    const buoy = new T.Mesh(new T.SphereGeometry(0.064, 14, 10), red)
    buoy.scale.y = 1.4
    const stem = new T.Mesh(new T.CylinderGeometry(0.011, 0.014, 0.29, 8), light)
    const top = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.065, 8), red)
    stem.position.y = 0.123
    top.position.y = 0.248
    this.float.add(buoy, stem, top)
    this.ring.rotation.x = -Math.PI / 2
    this.cord.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(39), 3))
    this.cord.frustumCulled = false
    this.shape.add(this.ring, this.cord, this.float)
    this.shape.visible = false
    scene.add(this.shape)
  }
  cast(camera: T.PerspectiveCamera, hands: Hands, maxRange: number) {
    const p = camera.position,
      d = camera.getWorldDirection(this.tip)
    d.y = 0
    d.normalize()
    const distance = Math.min(7, maxRange - 0.2)
    let found = false
    for (let r = 1; r <= distance; r += 0.22) {
      const x = p.x + d.x * r,
        z = p.z + d.z * r,
        y = water(x, z),
        g = height(x, z)
      if (g > p.y - 0.09) break
      if (r < 1.6 || g > y - 0.37 || Math.abs(p.y - y) > 4.6) continue
      found = true
      this.point.set(x, y, z)
    }
    if (!found) return false
    this.active = true
    this.time = 0
    this.wait = 2.3 + Math.random() * 2.7
    this.alerted = false
    this.shape.visible = true
    hands.rodTip(this.start)
    return true
  }
  stop() {
    this.active = this.shape.visible = false
  }
  update(dt: number, hands: Hands, camera: T.PerspectiveCamera, held: boolean): 'bite' | 'lost' | '' {
    if (!this.active) return ''
    this.time += dt
    if (!held || this.time > this.wait + 2.8 || camera.position.distanceTo(this.point) > 9.5) {
      this.stop()
      return 'lost'
    }
    hands.rodTip(this.tip)
    const t = this.time,
      f = clamp(t * 2.4, 0, 1),
      b = this.float.position
    b.lerpVectors(this.start, this.point, f)
    b.y +=
      4 * f * (1 - f) * 1.07 +
      Math.sin(t * 4.5) * 0.023 +
      (this.biting ? -0.072 + 0.09 * Math.sin(t * 19) : 0.026)
    this.float.rotation.z = 0.13 * Math.sin(t * 5) + (this.biting ? 0.35 * Math.cos(t * 16) : 0)
    this.ring.position.copy(this.point)
    this.ring.position.y += 0.012
    const cycle = (t * (this.biting ? 2.2 : 0.74)) % 1
    this.ring.visible = f >= 1
    this.ring.scale.setScalar(0.09 + 0.39 * cycle)
    this.ring.material.opacity = (1 - cycle) * (this.biting ? 0.85 : 0.38)
    const line = this.cord.geometry.attributes.position
    for (let i = 0; i <= 12; i++) {
      const u = i / 12
      line.setXYZ(
        i,
        T.MathUtils.lerp(this.tip.x, b.x, u),
        T.MathUtils.lerp(this.tip.y, b.y + 0.24, u) - u * (1 - u) * (this.biting ? 0.21 : 0.78),
        T.MathUtils.lerp(this.tip.z, b.z, u)
      )
    }
    line.needsUpdate = true
    if (this.biting && !this.alerted) {
      this.alerted = true
      return 'bite'
    }
    return ''
  }
  dispose() {
    this.shape.removeFromParent()
    this.shape.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
  }
}
