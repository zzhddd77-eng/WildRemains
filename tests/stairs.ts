import * as T from 'three'
import { Builder } from '../src/build'
import { height, setSeed } from '../src/land'
import { newPlayer, Motion } from '../src/motion'
import assert from 'node:assert/strict'
setSeed(7124)
const cam = new T.PerspectiveCamera(),
  scene = new T.Scene()
for (let i = 0; i < 4; i++) {
  let pieces = [],
    b = new Builder(scene, cam, pieces, () => false)
  let x = -13,
    z = 766,
    y = height(x, z) + 3
  let rot = (i * Math.PI) / 2,
    X = Math.round(Math.sin(rot)),
    Z = Math.round(Math.cos(rot))
  const mk = (kind, delta, h = 0) => {
    const p = { x: x + X * delta, z: z + Z * delta, y: y + 0.33 + h, hp: 100, kind, id: '', rot }
    b.add(p)
    return p
  }
  mk('foundation', 6)
  mk('foundation', 0)
  mk('foundation', 3)
  mk('stairs', 3)
  mk('floor', 0, 2.7)
  const p = { ...newPlayer(), x: x + X * 5.3, z: z + Z * 5.3, y: y + 0.33, yaw: rot }
  const m = new Motion()
  m.keys.add('KeyW')
  for (let j = 0; j < 80; j++)
    m.update(
      1 / 60,
      p,
      cam,
      b,
      false,
      () => {},
      () => {}
    )
  assert.ok(Math.abs(p.y - y - 3.03) < 0.01)
  for (let j = 0; j < 14; j++) {
    const t = mk(j % 2 ? 'lamp' : 'fire', 6 + j * 1.01)
    t.lit = true
  }
  let door = mk('door', -1.5, 2.7)
  door.open = true
  b.refresh(door)
  for (let j = 0; j < 60; j++) b.update(1 / 60, j / 60)
  const f = scene.children.filter((o) => o.type === 'Points' && o.visible)
  assert.equal(f.length, 10)
  assert.equal(scene.children.filter((o) => o.type === 'PointLight' && o.intensity > 0).length, 2)
  assert.ok(Math.abs(b.all.get(door).leaf.rotation.y + Math.PI / 2) < 0.01)
  door.open = false
  b.refresh(door)
  for (let j = 0; j < 60; j++) b.update(1 / 60, j / 60)
  assert.ok(Math.abs(b.all.get(door).leaf.rotation.y) < 0.01)
  b.dispose()
  assert.equal(scene.children.length, 0)
  console.log('PASS', i * 90)
}
