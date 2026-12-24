import * as T from 'three'
import { height, sites } from './land'
import { clamp } from './shared'
import type { World } from './world'

export const stationDial = (w: World) => 22 + (Math.abs(Math.imul(w.seed, 7131) ^ 0xa73d) % 61)
export function strength(w: World) {
  const d = Math.abs(w.tuning - stationDial(w))
  return w.repaired ? Math.round(100 * clamp(0.05 + 0.95 * Math.exp(-d * d * 0.017), 0, 1)) : 0
}
export function tuningDisplay(w: World) {
  const meter = document.getElementById('strength'),
    lamp = document.getElementById('dial'),
    send = document.querySelector<HTMLButtonElement>('[data-act="transmit"]')
  if (!meter || !lamp || !send) return
  const pct = strength(w)
  lamp.style.left = w.tuning + '%'
  meter.style.setProperty('--signal', pct + '%')
  document.getElementById('reading')!.textContent = '刻度 ' + w.tuning + '　 · 　信号强度 ' + pct + '%'
  send.disabled = pct < 87
  send.textContent = pct >= 87 ? '发送求救信号' : '继续调谐'
}
export class Beacon {
  private group = new T.Group()
  private globe = new T.Mesh(
    new T.SphereGeometry(0.31, 10, 8),
    new T.MeshBasicMaterial({ color: 0xff6021, toneMapped: false })
  )
  private led = new T.Mesh(
    new T.BoxGeometry(0.38, 0.165, 0.048),
    new T.MeshBasicMaterial({ color: 0xb7ffa1, toneMapped: false })
  )
  private glow = new T.Sprite(
    new T.SpriteMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0,
      color: 0xff5118,
    })
  )
  constructor(scene: T.Scene) {
    const m = sites.find((p) => p.kind === 'radio')!
    const data = new Uint8Array(64 * 64 * 4)
    for (let i = 0; i < 4096; i++) {
      const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32
      data.set([255, 255, 255, Math.round(255 * Math.exp(-r * r * 6))], i * 4)
    }
    const t = new T.DataTexture(data, 64, 64)
    t.needsUpdate = true
    this.glow.material.map = t
    this.group.position.set(m.x, height(m.x, m.z), m.z)
    this.led.position.set(0.33, 1.26, 2.42)
    this.globe.position.y = 25.01
    this.glow.position.copy(this.globe.position)
    this.glow.scale.set(6.2, 6.2, 1)
    this.group.add(this.globe, this.led, this.glow)
    scene.add(this.group)
    this.group.visible = false
  }
  update(w: World) {
    this.group.visible =
      w.repaired && Math.hypot(w.p.x - this.group.position.x, w.p.z - this.group.position.z) < 455
    if (!this.group.visible) return
    const phase = w.sec % 3
    const pulse = w.signal
      ? phase < 0.16 || (phase > 0.33 && phase < 0.49) || (phase > 0.66 && phase < 0.82)
      : phase < 0.4
    this.glow.material.opacity = pulse ? 0.97 : 0
    this.globe.material.color.set(pulse ? 0xffffdc : 0xa93b24)
  }
  dispose() {
    this.group.removeFromParent()
    this.led.geometry.dispose()
    this.led.material.dispose()
    this.globe.geometry.dispose()
    this.globe.material.dispose()
    this.glow.material.map?.dispose()
    this.glow.material.dispose()
  }
}
