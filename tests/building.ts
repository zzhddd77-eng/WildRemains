import * as T from 'three'
import { Builder } from '../src/build'
import { height } from '../src/land'
import assert from 'node:assert/strict'
let cam = new T.PerspectiveCamera(),
  scene = new T.Scene(),
  pieces = []
let b = new Builder(scene, cam, pieces, () => false)
let x = -13,
  z = 752,
  y = height(x, z)
function place(k, ox, oz, tx, tz, ty = 0, r = 0) {
  cam.position.set(x + ox, y + 1.66, z + oz)
  cam.lookAt(x + tx, y + ty, z + tz)
  let { piece: p, ok, reason } = b.preview(k, r, true)
  console.log(k, ok, reason, p.x - x, p.z - z, p.y - y)
  assert.ok(ok)
  b.add(p)
  return p
}
let a = place('foundation', 0, 3, 0, 0)
x = a.x
z = a.z
y = a.y
for (let [k, u, v] of [
  ['wall', -1.5, 0],
  ['wall', 0, -1.5],
  ['window', 1.5, 0],
  ['frame', 0, 1.5],
])
  place(k, 0, 0, u, v)
let door = place('door', 0, 0, 0, 1.5)
assert.ok(b.blocked(x, y, z + 1.5, 0.29, 1.76))
door.open = true
b.refresh(door)
assert.ok(!b.blocked(x, y, z + 1.5, 0.29, 1.76))
place('roof', 0, 0, 0, -1.5, 1.7)
assert.ok(b.sheltered(x, y, z))
place('chest', 0, 0, 0, -0.9)
assert.ok(!b.preview('chest', 0, true).ok)
assert.equal(b.target()?.kind, 'chest')
assert.equal(b.floor(x, y + 0.4, z), y)
b.dispose()
assert.ok(scene.children.length === 0)
console.log('PASS')
let c = new Builder(scene, cam, pieces, () => false)
let step = c.floor(x, y + 0.05, z + 1.767)
assert.equal(step, y)
assert.equal(c.blocked(x, step, z + 1.767, 0.265, 1.76), false)
c.dispose()
console.log('STEP OK')
