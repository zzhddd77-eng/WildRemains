import * as T from 'three'
import { Builder } from '../src/build'
import { height, sites, setSeed } from '../src/land'
import { newPlayer, Motion } from '../src/motion'
import assert from 'node:assert/strict'
setSeed(7124)
const cam = new T.PerspectiveCamera(),
  scene = new T.Scene(),
  pieces = []
const b = new Builder(scene, cam, pieces, () => false)
function walk(x, y, z, endz) {
  let m = new Motion(),
    player = { ...newPlayer(), x, y, z }
  const dir = z > endz ? 'KeyW' : 'KeyS'
  m.keys.add(dir)
  for (let i = 0; i < 240; i++) {
    m.update(
      1 / 60,
      player,
      cam,
      b,
      false,
      () => {},
      (n) => console.log('hurt', n)
    )
    if (dir === 'KeyW' ? player.z < endz : player.z > endz) break
  }
  console.log('walk', x, z, '=>', endz, 'arrived', player.z, 'height', player.y - y)
  assert.ok(Math.abs(player.z - endz) < 0.1)
  return player
}
for (let { kind, x, z } of sites) {
  const y = height(x, z)
  let q = walk(
    x,
    y,
    z +
      (kind === 'tower'
        ? 10.5
        : kind === 'wreck'
          ? 7
          : kind === 'cabin'
            ? 5
            : kind === 'camp'
              ? 3.4
              : kind === 'cave'
                ? 8
                : 4),
    z + (kind === 'radio' ? 3.4 : 1.7)
  )
  for (const a of pieces.filter((p) => p.id.endsWith('-' + kind) || p.kind === kind)) {
    if (a.id === 'cache-tower') {
      cam.position.set(x, y + 1.61, z + 1.15)
    }
    cam.lookAt(a.x, a.y + 0.46, a.z)
    console.log('aim', a.id, b.target()?.id)
    assert.equal(b.target()?.id, a.id)
  }
  if (kind === 'tower') {
    assert.ok(Math.abs(q.y - y - 6.9) < 0.01)
    walk(x, q.y, q.z, z + 10.5)
  }
}
let x = -13,
  z = 752,
  y = height(x, z)
function place(k, ox, oz, tx, tz, ty = 0, r = 0, oy = 0) {
  cam.position.set(x + ox, y + 1.61 + oy, z + oz)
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
place('foundation', 0, 0.1, 0, 3)
place('wall', 0, 0, 1.5, 0)
place('wall', 0, 0, -1.5, 0)
place('window', 0, 0, 0, -1.5)
let f = place('floor', 0, 0, -1.5, 0, 2.21)
assert.ok(Math.abs(f.y - y - 2.7) < 0.01)
place('stairs', 0, 0, 0, 3)
let q = walk(x, y - 0.33, z + 5.53, z + 0.8)
assert.ok(Math.abs(q.y - y - 2.7) < 0.01)
// Aiming exactly at a high edge is sensitive to a single mouse pixel. Test the
// forgiving band from each centred face as well as a ray deliberately far outside.
cam.position.set(x, y + 2.7 + 1.61, z)
for (const [u, v] of [
  [1, 0],
  [-1, 0],
  [0, -1],
]) {
  for (const d of [1.37, 1.5, 1.51, 1.65, 1.67, 1.69, 2.04]) {
    cam.lookAt(x + u * d, y + 2.7, z + v * d)
    const preview = b.preview('window', 0, true)!
    assert.equal(preview.ok, d < 1.68, 'upper wall snap at ' + [u, v, d] + ' ' + preview.reason)
    if (preview.ok) {
      assert.ok(Math.abs(preview.piece.y - y - 2.7) < 0.001)
      assert.ok(
        Math.abs(preview.piece.x - x - u * 1.5) < 0.001 && Math.abs(preview.piece.z - z - v * 1.5) < 0.001
      )
    }
  }
}
place('window', 0, 0, 1.62, 0, 2.7, 0, 2.7)
place('roof', 0, 0, 1.5, 0, 4.91, 0, 2.7)
assert.ok(b.sheltered(x, y + 2.7, z))
walk(x, q.y, q.z, z + 5.53)
b.dispose()
console.log('PASS')
