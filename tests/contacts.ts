/** Exercise the real player controller and collision predicates at the gameplay physics step.
 * Test decks and boundary start positions are fixtures, not placement or travel evidence. */
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import type { Game } from '../src/game'
import type { Piece } from '../src/shared'
import { Motion, newPlayer } from '../src/motion'
import { random, setSeed, walkingSurface, water } from '../src/land'
const noop = () => {}
export function checkContacts(g: Game) {
  const cam = new PerspectiveCamera(),
    initialCount = g.w.pieces.length
  const hz = [60, 90, 144]
  const modes = ['walk', 'sprint', 'crouch', 'jump'] as const
  function make(mode: string) {
    const m = new Motion()
    m.keys.add('KeyW')
    if (mode === 'sprint' || mode === 'jump') m.keys.add('ShiftLeft')
    if (mode === 'crouch') m.keys.add('KeyC')
    m.pushJump = mode === 'jump'
    return m
  }
  let blocked = 0,
    passed = 0,
    trunk = 0,
    closest = Infinity
  // Walk into a standing tree from 16 bearings without slipping inside the trunk.
  for (let j = 0; j < 16; j++)
    for (const rate of hz)
      for (const mode of modes) {
        const d = (Math.PI * j) / 8,
          tx = -4.8,
          tz = 774.3
        const x = tx + Math.sin(d) * 1.86,
          z = tz + Math.cos(d) * 1.86
        const p = { ...newPlayer(), x, z, y: walkingSurface(x, z), yaw: d }
        const m = make(mode)
        let min = Infinity
        for (let k = 0; k < rate * 1.22; k++) {
          m.update(1 / rate, p, cam, g, false, noop, noop)
          const r = Math.hypot(p.x - tx, p.z - tz)
          assert(r >= 0.45, 'trunk clipping: ' + [rate, mode, j, r])
          assert(p.y >= walkingSurface(p.x, p.z) - 1e-5)
          min = Math.min(min, r)
        }
        assert(min < 0.84, 'tree never approached: ' + [j, rate, mode, min])
        closest = Math.min(closest, min)
        trunk++
      }
  // Unmodified starter nodes. Probe centre, flanks and the outer 2.5 cm of the footprint.
  let landings = 0,
    jumps = 0,
    sideChecks = 0
  for (const [x, z] of [
    [5, 769],
    [-19, 767],
    [-24, 770],
  ]) {
    const base = walkingSurface(x, z)
    for (const rate of hz) {
      for (let j = 0; j < 8; j++)
        for (const offset of [0, 0.68, 1.16]) {
          const a = (Math.PI * j) / 4
          const px = x + Math.sin(a) * offset,
            pz = z + Math.cos(a) * offset
          const p = { ...newPlayer(), x: px, z: pz, y: base + 6.2, yaw: a + Math.PI }
          const m = new Motion(),
            losses: number[] = []
          const tick = () => m.update(1 / rate, p, cam, g, false, noop, (n) => losses.push(n))
          for (let k = 0; k < rate * 1.2; k++) tick()
          const label = JSON.stringify({ x, z, rate, j, offset, y: p.y, base, losses })
          assert(m.grounded && !m.duck && p.y > base + 0.69 && p.y <= base + 1.28, label)
          assert(g.onRock(p.x, p.y, p.z), label)
          assert(!g.blocked(p.x, p.y + 0.02, p.z, 0.265, 1.74), label)
          assert(losses.length === 1 && losses[0] > 0 && losses[0] < 20, label)
          const startX = p.x,
            startZ = p.z,
            startY = p.y
          // Trees grow immediately north of the coal seam and northwest of the
          // ore. When a tree blocks the radial path, verify a sideways exit
          // from the very same landing point, starting with zero momentum.
          m.keys.add('KeyW')
          for (let k = 0; k < rate * 0.52; k++) tick()
          for (const turn of [0.5, -0.5, 1]) {
            if (Math.hypot(p.x - startX, p.z - startZ) > 1.05) break
            Object.assign(p, { x: startX, z: startZ, y: startY, yaw: a + Math.PI * (1 + turn) })
            m.v.set(0, 0, 0)
            m.grounded = true
            for (let k = 0; k < rate * 0.52; k++) tick()
          }
          assert(Math.hypot(p.x - startX, p.z - startZ) > 1.05, label + ' exit ' + [p.x, p.z])
          assert.equal(losses.length, 1, label)
          landings++
        }
      // Provide only a high take-off edge. All horizontal and landing contacts use the game.
      const ledge = {
        blocked: g.blocked,
        floor: (u: number, h: number, v: number) =>
          v >= z + 3.63 ? Math.max(base + 3, g.floor(u, h, v)) : g.floor(u, h, v),
      }
      const p = { ...newPlayer(), x, z: z + 4.05, y: base + 3, yaw: 0 }
      const m = make('walk'),
        losses: number[] = []
      m.pushJump = true
      let apex = p.y
      for (let k = 0; k < rate * 1.45; k++) {
        if (k >= rate * 0.92) m.keys.clear()
        m.update(1 / rate, p, cam, ledge, false, noop, (n) => losses.push(n))
        apex = Math.max(p.y, apex)
      }
      const desc = JSON.stringify({ x, z, rate, apex, y: p.y, end: p.z, base, losses })
      assert(apex > base + 4 && m.grounded && g.onRock(p.x, p.y, p.z), desc)
      assert.equal(losses.length, 0, desc)
      m.keys.add('KeyS')
      for (let k = 0; k < rate * 0.78; k++) m.update(1 / rate, p, cam, g, false, noop, noop)
      assert(p.z > z + 2 && !g.onRock(p.x, p.y, p.z), desc)
      jumps++
      // The fix must not let someone walk through an intact mineral from the ground.
      const q = { ...newPlayer(), x, z: z + 2, y: walkingSurface(x, z + 2), yaw: 0 }
      const run = make('sprint')
      for (let k = 0; k < rate * 0.76; k++) run.update(1 / rate, q, cam, g, false, noop, noop)
      assert(q.z - z >= 1.18 && q.z - z < 1.36, desc + ' side ' + [q.z, q.y])
      sideChecks++
    }
  }
  console.log(
    'PASS mineral contact',
    landings,
    'vertical landings and exits,',
    jumps,
    'ledge jumps,',
    sideChecks,
    'side blocks'
  )
  // Isolate wall, window and door planes without furniture, slope or free ends.
  const x = 9.75,
    z = 783,
    y = walkingSurface(x, z) + 2.2
  for (let i = 0; i < 4; i++) {
    const rot = (i * Math.PI) / 2
    const nx = Math.round(Math.sin(rot)),
      nz = Math.round(Math.cos(rot))
    const add = (kind: string, offset: number, open = false) => {
      const q: Piece = {
        id: 'contact-' + i + '-' + kind + '-' + offset,
        kind,
        x: x + nx * offset,
        z: z + nz * offset,
        y,
        hp: 100,
        rot,
        open,
      }
      g.builder.add(q)
      return q
    }
    const decks = [add('foundation', 1.5), add('foundation', -1.5)]
    for (const kind of ['wall', 'window', 'door', 'open']) {
      const open = kind === 'open',
        part = add(open ? 'door' : kind, 0, open)
      for (const side of [-1, 1])
        for (const across of [-0.18, 0, 0.18])
          for (const rate of hz)
            for (const mode of modes) {
              if (open && mode === 'jump') continue
              const p = {
                ...newPlayer(),
                x: x + side * nx * 1.24 + nz * across,
                z: z + side * nz * 1.24 - nx * across,
                y,
                yaw: rot + (side < 0 ? Math.PI : 0),
              }
              const m = make(mode)
              const plane = () => side * ((p.x - x) * nx + (p.z - z) * nz)
              let low = plane()
              for (let k = 0; k < rate * 1.34; k++) {
                m.update(1 / rate, p, cam, g, false, noop, noop)
                low = Math.min(low, plane())
                if (open && low < -0.68) break
              }
              const label = JSON.stringify({ kind, rate, mode, side, across, i, low })
              if (open) {
                assert(low < -0.68, label)
                passed++
              } else {
                assert(low > 0.24 && low < 0.55, label)
                blocked++
              }
            }
      g.builder.remove(part)
    }
    for (const q of decks) g.builder.remove(q)
  }
  assert.equal(g.w.pieces.length, initialCount)
  console.log(
    'PASS contact sweeps',
    blocked,
    'solid approaches,',
    passed,
    'door crossings,',
    trunk,
    'tree approaches, closest',
    closest.toFixed(3),
    'm'
  )
  // Vary the terrain seed and cross triangle edges, the waterline and slopes with no structures.
  const terrain = { blocked: () => false, floor: (u: number, _h: number, v: number) => walkingSurface(u, v) }
  const rand = random(20261223)
  let steps = 0,
    under = 0,
    air = 0
  try {
    for (let i = 0; i < 12; i++) {
      setSeed(7124 + i * 6337)
      for (let trial = 0; trial < 24; trial++) {
        const x = trial === 0 ? -114 : trial === 1 ? 0 : rand() * 1600 - 800
        const z = trial === 0 ? 381 : trial === 1 ? 780 : rand() * 1600 - 800
        const p = {
          ...newPlayer(),
          x,
          z,
          y: Math.max(water(x, z) - 1.1, walkingSurface(x, z)),
          yaw: rand() * Math.PI * 2,
        }
        const m = make('sprint')
        for (let tick = 0; tick < 200; tick++) {
          p.yaw += 0.008
          if (tick % 63 === 20) m.pushJump = true
          if (tick === 40) m.keys.add('KeyC')
          if (tick === 100) m.keys.delete('KeyC')
          m.update(1 / 60, p, cam, terrain, true, noop, noop)
          const floor = walkingSurface(p.x, p.z)
          assert(
            p.y >= floor - 0.0001 && cam.position.y > floor + 0.54,
            'below terrain ' + [i, trial, tick, p.y, floor]
          )
          if (m.under) under++
          if (!m.swim && !m.grounded) air++
          steps++
        }
      }
    }
  } finally {
    setSeed(g.w.seed)
  }
  assert(under > 0 && air > 0)
  console.log('PASS terrain contact', steps, 'steps / 12 seeds,', under, 'underwater,', air, 'airborne')
}
