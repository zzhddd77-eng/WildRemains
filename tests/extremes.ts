/** Use the real controller at fixed frame rates and the same physics substeps as Game. */
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import type { Game } from '../src/game'
import { newPlayer, Motion, footRadius, type Player } from '../src/motion'
import { walkingSurface, water } from '../src/land'
import { uid } from '../src/shared'
const noop = () => {}
export function extremes(g: Game) {
  const camera = new PerspectiveCamera()
  const advance = (p: Player, m: Motion, hz: number, scene: Pick<Game, 'floor' | 'blocked'> = g) => {
    for (let dt = 1 / hz; dt > 0.00001; dt -= 1 / 60) {
      m.update(Math.min(1 / 60, dt), p, camera, scene, false, noop, (n) => {
        p.health -= n
      })
      assert([p.x, p.y, p.z, p.health, camera.position.y].every(Number.isFinite))
      assert(p.y >= walkingSurface(p.x, p.z) - 0.00001)
    }
  }
  const rates = [10, 30, 60, 90, 144]
  let falls = 0
  const x = 9.75,
    z = 783,
    y = walkingSurface(x, z) + 2.2
  for (const kind of ['tree', 'roof', 'wall', 'floor', 'foundation', 'stairs']) {
    const tree = kind === 'tree'
    const q = { id: uid(), kind, x, z, y, rot: 0, hp: 100 }
    if (!tree) g.builder.add(q)
    const tx = tree ? -4.8 : x,
      tz = tree ? 774.3 : z
    const top = g.floor(tx, 100, tz)
    assert(top > walkingSurface(tx, tz) + 1, kind)
    for (const hz of rates)
      for (const offset of [0, 0.12, -0.12]) {
        const p = { ...newPlayer(), x: tx + offset, z: tz, y: top + 6.3 }
        const m = new Motion()
        m.grounded = false
        for (let i = 0; i < hz * 1.4; i++) advance(p, m, hz)
        assert(m.grounded && p.health < 100 && p.health > 0, kind + ' landing health ' + p.health)
        assert(Math.abs(p.y - g.floor(tx + offset, top + 0.5, tz)) < 0.01, kind + ' height ' + p.y)
        assert(!g.blocked(p.x, p.y + 0.02, p.z, footRadius, 1.72), kind + ' inside collision')
        m.keys.add('KeyD')
        m.pushJump = true
        for (let i = 0; i < hz * 0.65; i++) advance(p, m, hz)
        assert(p.x > tx + 1, kind + ' trapped')
        falls++
      }
    if (!tree) g.builder.remove(q)
  }
  console.log('PASS', falls, 'high drops, tree, roof, wall, floor, foundation, stairs and exits')
  // Find gently sloped continuous 28 m lanes on the actual seeded terrain;
  // isolate slope physics from the independent prop and structure tests.
  const terrain = { floor: (u: number, _y: number, v: number) => walkingSurface(u, v), blocked: () => false }
  let slopes = 0,
    sprints = 0,
    jumps = 0
  for (let tx = -450; tx < 450 && slopes < 6; tx += 33)
    for (let tz = -500; tz < 500 && slopes < 6; tz += 37) {
      const h = Array.from({ length: 29 }, (_, i) => walkingSurface(tx + i, tz))
      if (
        Math.abs(h[0] - h[28]) < 5 ||
        h.some((v, i) => v < water(tx + i, tz) + 1 || (i > 0 && Math.abs(h[i - 1] - v) > 0.8))
      )
        continue
      for (const hz of rates)
        for (const direction of [1, -1])
          for (const jumping of [false, true]) {
            const start = tx + (direction < 0 ? 28 : 0)
            const p = {
              ...newPlayer(),
              x: start,
              y: walkingSurface(start, tz),
              z: tz,
              yaw: (-direction * Math.PI) / 2,
            }
            const m = new Motion()
            m.keys = new Set(['KeyW', 'ShiftLeft'])
            let launches = 0
            for (let f = 0; f < hz * 3.6; f++) {
              if (
                jumping &&
                m.grounded &&
                Math.abs(p.x - start) > 0.8 &&
                f % Math.max(1, Math.floor(hz / 12)) === 0
              ) {
                m.pushJump = true
                launches++
              }
              advance(p, m, hz, terrain)
            }
            assert(direction * (p.x - start) > 21, 'slope ' + [tx, tz, hz, direction, p.x])
            assert.equal(p.health, 100, 'no spurious impact on a continuous slope')
            if (jumping) assert(launches >= 3, 'successive jumps on a slope')
            sprints++
            jumps += launches
          }
      slopes++
    }
  assert.equal(slopes, 6)
  console.log('PASS', sprints, 'up/down slope sprints and', jumps, 'repeated jumps')
  const wall = { id: uid(), kind: 'wall', x, z, y, rot: 0, hp: 100 }
  const deck = { ...wall, id: uid(), kind: 'floor' }
  g.builder.add(deck)
  g.builder.add(wall)
  const old = g.w.p
  const embedded = (g.w.p = { ...newPlayer(), x, y, z })
  const m = new Motion()
  for (const key of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) {
    m.keys = new Set([key, 'ShiftLeft'])
    m.pushJump = true
    for (let i = 0; i < 50; i++) advance(embedded, m, 60)
  }
  assert.equal(Math.hypot(embedded.x - x, embedded.z - z), 0, 'legacy overlap fixture')
  assert(g.embedded && g.unstick())
  const d = Math.hypot(embedded.x - x, embedded.z - z)
  assert(d > 0.265 && d < 0.6 && !g.embedded && !g.unstick())
  assert.equal(embedded.health, 100)
  console.log('PASS wall overlap trapped in four directions, recovered locally once, normal movement protected')
  g.w.p = old
  g.builder.remove(wall)
  g.builder.remove(deck)
}
