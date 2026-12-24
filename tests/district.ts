/** Synthetic construction stress case. This deliberately bypasses placement, not physics or visibility. */
import * as T from 'three'
import assert from 'node:assert/strict'
import { Builder } from '../src/build'
import { height, setSeed } from '../src/land'
import type { Piece } from '../src/shared'

setSeed(7124)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera()
const pieces: Piece[] = []
const b = new Builder(scene, camera, pieces, () => false)
const rooms: Piece[] = []
const t0 = performance.now()
let sequence = 0
for (let iz = 0; iz < 24; iz++)
  for (let ix = 0; ix < 32; ix++) {
    const x = ix * 6 - 98,
      z = iz * 6 + 490,
      y = height(x, z) + 0.33
    for (const [kind, ox, oy, oz] of [
      ['foundation', 0, 0, 0],
      ['wall', 0, 0, -1.5],
      ['roof', 0, 2.7, 0],
    ] as const) {
      const part = { id: 'piece-' + ++sequence, kind, x: x + ox, y: y + oy, z: z + oz, rot: 0, hp: 100 }
      b.add(part)
      if (kind === 'foundation') rooms.push(part)
    }
  }
const built = performance.now() - t0
for (const q of rooms) {
  const { x, y, z } = q
  assert(b.blocked(x, y + 0.025, z - 1.5, 0.26, 1.74))
  assert(!b.blocked(x, y + 0.025, z, 0.26, 1.74))
  assert(Math.abs(b.floor(x, y + 0.1, z) - y) < 0.001)
  assert(b.sheltered(x, y, z))
  assert(b.rainTop(x, z, y) > y + 2)
  camera.position.set(x, y + 1.6, z)
  assert.equal(b.sight().hit?.kind, 'wall')
}
// Opening and removing a door must also update the broad phase.
const q = rooms[125]
const door = { ...q, id: 'door', kind: 'door', z: q.z + 1.5, open: false }
b.add(door)
const closed = () => b.blocked(door.x, door.y + 0.02, door.z, 0.26, 1.72)
assert(closed())
door.open = true
b.refresh(door)
assert(!closed())
door.open = false
b.refresh(door)
assert(closed())
b.remove(door)
assert(!closed())
const trial = (n: number) => {
  let sum = 0
  const t = performance.now()
  for (let i = 0; i < n; i++) {
    const { x, y, z } = rooms[(i * 37) % rooms.length]
    camera.position.set(x, y + 1.6, z)
    sum += +b.blocked(x, y + 0.025, z - 1.5, 0.26, 1.74)
    sum += +b.sheltered(x, y, z)
    sum += +(b.rainTop(x, z, y) > y + 2)
    sum += +(b.sight().hit?.kind === 'wall')
    sum += +(Math.abs(b.floor(x, y + 0.1, z) - y) < 0.001)
  }
  assert.equal(sum, n * 5)
  return performance.now() - t
}
trial(900)
const ms = trial(10000)
console.log(
  'PASS 2304 pieces, door changes, 50000 spatial queries. Build ' +
    built.toFixed(1) +
    ' ms, queries ' +
    ms.toFixed(1) +
    ' ms'
)
b.dispose()
assert.equal(scene.children.length, 0)
