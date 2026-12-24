/** Sweeps across active chunks, with sampled positions used only as test fixtures.
 * Called by the field suite after installing its canvas stub. */
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { Game } from '../src/game'
import { Motion, newPlayer, footRadius } from '../src/motion'
import { random, setSeed, walkingSurface } from '../src/land'
import { create, environment } from '../src/world'
const noop = () => {}
export function checkWildMinerals() {
  const seeds = [7124, 142, 20261223, 80416]
  const rnd = random(219071),
    cam = new PerspectiveCamera()
  const counts: Record<string, number> = { rock: 0, ore: 0, coal: 0 }
  let cases = 0,
    elevated = 0,
    mined = 0,
    steepest = 0,
    min = Infinity,
    max = 0
  for (const seed of seeds) {
    setSeed(seed)
    const w = create('落地测试', seed),
      g = new Game(w, noop, noop)
    const seen = new Set<string>()
    for (const [cx, cz] of [
      [0, 780],
      [56, 631],
      [-160, 472],
      [257, 400],
      [-401, 188],
      [136, 84],
      [-18, -65],
      [206, -256],
      [-250, -377],
      [9, -584],
    ]) {
      g.camera.position.set(cx, walkingSurface(cx, cz) + 1.61, cz)
      g.island.update(0, environment(w))
      for (const chunk of g.island['chunks'].values())
        for (const n of chunk.nodes) {
          if (!n.r || !Object.hasOwn(counts, n.kind) || seen.has(n.id) || Math.hypot(cx - n.x, cz - n.z) > 24)
            continue
          seen.add(n.id)
          counts[n.kind]++
          min = Math.min(min, n.scale)
          max = Math.max(max, n.scale)
          if (n.y > 75) elevated++
          for (const mode of ['air', 'edge', 'old']) {
            const a = rnd() * Math.PI * 2,
              r = mode === 'air' ? 0 : (n.r + footRadius) * (mode === 'edge' ? 0.98 : rnd())
            const x = n.x + Math.sin(a) * r,
              z = n.z + Math.cos(a) * r
            const base = walkingSurface(x, z)
            steepest = Math.max(steepest, Math.abs(base - n.y))
            const p = { ...newPlayer(), x, z, y: base + (mode === 'old' ? 0 : 6.2) }
            const m = new Motion()
            let hits = 0
            for (let i = 0; i < 82; i++) m.update(1 / 60, p, cam, g, false, noop, () => hits++)
            const label = JSON.stringify({ seed, id: n.id, mode, x, z, base, y: p.y, hits })
            assert(m.grounded, label)
            assert(Math.abs(p.y - g.floor(p.x, p.y + 0.03, p.z)) < 0.01, label)
            assert(p.y >= walkingSurface(p.x, p.z) - 0.0001, label)
            assert(!g.blocked(p.x, p.y + 0.02, p.z, footRadius, 1.16), label)
            assert(hits <= (mode === 'old' ? 0 : 1), label)
            let escaped = false
            for (let i = 0; i < 8; i++) {
              const walker = new Motion(),
                q = { ...p, yaw: a + (i * Math.PI) / 4 }
              walker.keys.add('KeyW')
              for (let k = 0; k < 39; k++) walker.update(1 / 60, q, cam, g, false, noop, noop)
              if (Math.hypot(q.x - p.x, q.z - p.z) > 1.1) {
                escaped = true
                break
              }
            }
            assert(escaped, 'trapped ' + label)
            cases++
          }
          // Deplete a node while standing on it. Never create a second floor
          // when the visible mineral is gone. Nearby solids may still support us.
          const p = { ...newPlayer(), x: n.x, z: n.z, y: g.floor(n.x, n.y + 1.9, n.z) }
          const m = new Motion()
          let hits = 0
          const settle = () => {
            for (let k = 0; k < 45; k++) m.update(1 / 60, p, cam, g, false, noop, () => hits++)
            assert(m.grounded && !g.blocked(p.x, p.y + 0.02, p.z, footRadius, 1.16), n.id)
          }
          settle()
          const start = p.y
          g.island.hit(n, n.hp - 1)
          settle()
          assert(p.y <= start + 0.001, n.id)
          const partial = p.y
          g.island.hit(n, 1)
          settle()
          assert(p.y <= partial + 0.001 && hits === 0, n.id)
          assert.equal(w.changes[n.id], 0)
          mined++
        }
    }
    g.dispose()
  }
  assert.equal(cases, mined * 3)
  assert(elevated > 40 && steepest > 0.6)
  assert(counts.rock > 90 && counts.ore > 10 && counts.coal > 10 && min < 0.7 && max > 1.28)
  console.log(
    'PASS wild minerals',
    cases,
    'landings and exits,',
    mined,
    'depletions,',
    seeds.length,
    'seeds,',
    elevated,
    'above 75 m',
    counts
  )
}
