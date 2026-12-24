/** A deterministic six-species hit test. Verify that material changes are local
 * and that recoil respects solid geometry even at a low frame rate. */
import './seed-life'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Life, type Animal } from '../src/life'
import { Builder } from '../src/build'
import { height, water, setSeed } from '../src/land'
import { create, environment } from '../src/world'
import { uid } from '../src/shared'
setSeed(7124)
const c = new T.PerspectiveCamera(),
  scene = new T.Scene()
c.position.set(0, height(0, 780) + 1.61, 780)
const b = new Builder(scene, c, [], () => false)
const env = environment(create('击退', 7124))
let hurt = 0
const l = new Life(
  scene,
  c,
  [],
  (x, y, z, r) => b.blocked(x, y, z, r, 1.1),
  (n) => {
    hurt += n
  }
)
const herd = (l as any).herd as Animal[]
for (let i = 0; i < 650; i++) l.update(1 / 60, env)
const kinds = new Set(herd.map((a) => a.kind))
assert.equal(kinds.size, 6)
const base = (l as any).mat
const materials = new Set<T.Material>()
let freed = 0
for (const m of (l as any).flash) m.addEventListener('dispose', () => freed++)
const hpLoss = hurt
const beach = c.position.clone()
for (const kind of kinds) {
  const a = herd.find((q) => q.kind === kind)!
  const p = a.mesh.position
  const fish = kind === 'fish',
    bird = kind === 'bird'
  // A randomly spawned fish can be over 32 m away, outside both axe range
  // and full-rate animation. Put the swimmer and fish together in open water.
  if (fish) {
    c.position.set(0, water(0, 810.6) - 0.18, 810.6)
    p.set(0, water(0, 812) - 0.4, 812)
  } else {
    c.position.copy(beach)
    p.set(0, height(0, 778.6) + (bird ? 2 : 0), 778.6)
  }
  c.lookAt(p.x, p.y + (bird || fish || kind === 'rabbit' ? 0.08 : 0.64), p.z)
  assert(l.target(3.5, true) === a, kind + ' must be in melee range and under the crosshair')
  const start = p.clone()
  const originalHp = a.hp
  const fatal = l.hit(a, 1)
  assert.equal(fatal, originalHp === 1)
  assert.equal(a.hp, originalHp - 1)
  assert(a.mesh.material !== base)
  assert(
    herd.every((o) => o === a || o.mesh.material === base),
    kind + ' tinted the herd'
  )
  assert(!l.attacker || l.attacker !== a)
  if (fatal) {
    c.lookAt(p.x, p.y + 0.08, p.z)
    assert.notEqual(l.target(3.5, true), a)
    assert(!l.hit(a, 1))
    assert.equal(a.hp, 0)
  }
  let last = 0
  for (let i = 0; i < 25; i++) {
    l.update(0.01, env)
    const d = Math.hypot(p.x - start.x, p.z - start.z)
    if (i < 23) {
      assert(d >= last - 1e-6 && d <= 1.05)
      const mat = a.mesh.material as T.MeshStandardMaterial
      assert(mat.emissive.r > mat.emissive.g)
      materials.add(mat)
      if (fish) assert(height(p.x, p.z) < p.y && p.y < water(p.x, p.z))
      if (!fish && !bird) assert(Math.abs(height(p.x, p.z) - p.y) < 1e-5)
    }
    last = d
  }
  assert(last > 0.24, kind + ' did not recoil')
  assert(a.mesh.material === base, kind + ' kept hit material')
  assert.equal(herd.includes(a), !fatal)
  assert.equal(hurt, hpLoss, kind + ' reflected damage')
}
assert.equal(materials.size, 8)
c.position.copy(beach)
const boar = herd.find((a) => a.kind === 'boar')!
const door = { id: uid(), kind: 'door', rot: 0, x: 0, y: height(0, 777.96), z: 777.96, hp: 100, open: false }
b.add(door)
const strike = (time: number) => {
  boar.mesh.position.set(0, height(0, 778.6), 778.6)
  boar.home.copy(boar.mesh.position)
  assert(l.hit(boar, 1) === false)
  const n = Math.round(0.24 / time)
  for (let i = 0; i < n; i++) l.update(time, env)
  return 778.6 - boar.mesh.position.z
}
const fast = strike(0.01),
  slow = strike(0.12)
assert(fast > 0.02 && slow > 0.02 && fast < 0.28 && slow < 0.28)
assert(Math.abs(fast - slow) < 0.08)
assert(!b.blocked(0, boar.mesh.position.y, boar.mesh.position.z, 0.36, 1.1))
l.dispose()
b.dispose()
assert.equal(freed, 8)
assert.equal(scene.children.length, 0)
console.log(
  'PASS independent hit tint, recoil for six species, one-time loot, closed-door stop at 10/120 ms steps, palette disposal'
)
