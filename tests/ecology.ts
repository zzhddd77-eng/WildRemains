/** Check the actual procedural geometry, item conservation and skeletal locomotion. */
import './seed-life'
import * as T from 'three'
import assert from 'node:assert/strict'
import { Life } from '../src/life'
import { Builder } from '../src/build'
import { itemShape } from '../src/hands'
import { items, make, bag, put, count, move, recipes, craft } from '../src/items'
import { setSeed, height, random, water } from '../src/land'
import { Forager, bankNear } from '../src/foraging'
import type { Env } from '../src/shared'

const rng = random(874311)
Math.random = rng
setSeed(7124)
for (const id of Object.keys(items)) {
  const g = itemShape(id)
  assert(g.getAttribute('position').count > 10)
  for (const name of ['position', 'normal', 'color', 'uv'])
    assert(g.getAttribute(name).array.every(Number.isFinite), id + '/' + name)
  g.computeBoundingSphere()
  assert(g.boundingSphere!.radius > 0.01 && g.boundingSphere!.radius < 2.2, id)
  g.dispose()
}
console.log('PASS finite 3D mesh attributes for all', Object.keys(items).length, 'items')
const packs = [bag(), bag(18)]
const ids = [
  'ironaxe',
  'pick',
  'wood',
  'stone',
  'berry',
  'plank',
  'branch',
  'bark',
  'grain',
  'cloth',
  'mushroom',
]
for (let i = 0; i < 46; i++) {
  const id = ids[i % ids.length]
  put(packs[i % 2], make(id, items[id].d ? 1 : Math.floor(rng() * 86) + 1, Math.floor(rng() * 68)))
}
const counts = () => ids.map((id) => count(packs[0], id) + count(packs[1], id))
const initial = counts()
for (let n = 0; n < 24000; n++) {
  const a = packs[Math.floor(rng() * 2)],
    b = packs[Math.floor(rng() * 2)]
  const i = Math.floor(rng() * a.length),
    j = Math.floor(rng() * b.length)
  if (n % 4 === 0 && a !== b && a[i]) {
    const rest = put(b, a[i]!)
    if (rest) a[i]!.n = rest
    else a[i] = null
  } else move(a, i, b, j, rng() > 0.7)
  for (const k of [a[i], b[j]]) if (k) assert(k.n >= 1 && k.n <= 99 && (!k.d || k.n === 1))
  if (n % 24 === 0) assert.deepEqual(counts(), initial)
}
assert.deepEqual(counts(), initial)
const full = bag()
for (let i = 0; i < 45; i++) full[i] = make('branch', 99)
full[1] = make('stone', 99)
const old = structuredClone(full)
assert(craft(full, recipes[0], new Set(), 0))
assert.deepEqual(full, old)
console.log('PASS 24,000 slot operations conserved all item counts, full bag craft rolled back')
const clear = () => false
const grazes = new Forager(0),
  brush = { x: -4, z: 776 }
grazes.hunger = 42
assert(Number.isFinite(grazes.update(0.1, { x: 0, z: 776 }, 'deer', true, clear, () => brush)))
assert.equal(grazes.activity, 'feed')
grazes.update(1, brush, 'deer', true, clear)
assert(grazes.resting > 0 && grazes.hunger === 0)
grazes.update(0.1, brush, 'deer', false, clear)
assert(!grazes.resting && !grazes.goal)
const shore = { x: -37, z: 771 },
  bank = bankNear(shore, clear)!
assert(bank && height(bank.x, bank.z) > water(bank.x, bank.z) && water(bank.x, bank.z) > 0)
assert(!bankNear({ x: 11, z: 780 }, clear), 'animals must not choose sea water')
const thirsty = new Forager(0)
thirsty.thirst = 60
thirsty.update(0.1, shore, 'rabbit', true, clear)
assert.equal(thirsty.activity, 'drink')
assert.deepEqual(thirsty.goal, bank)
thirsty.update(0.1, bank, 'rabbit', true, clear)
assert(thirsty.resting > 0 && thirsty.thirst === 0)
console.log('PASS feeding, fresh bank search, sea water rejection, interruption and drinking')
const scene = new T.Scene(),
  c = new T.PerspectiveCamera()
c.position.set(0, height(0, 780) + 1.61, 780)
let damage = 0
let source = ''
const structures = new Builder(scene, c, [], () => false)
const l = new Life(
  scene,
  c,
  [],
  (x, y, z, r) => structures.blocked(x, y, z, r, 1.1),
  (v, kind) => {
    source = kind
    damage += v
  }
)
const e: Env = {
  time: 0,
  hour: 9,
  daylight: 1,
  cloud: 0.1,
  flash: 0,
  fog: 0,
  rain: 0,
  underwater: false,
  wind: 0.2,
}
const herd = (l as any).herd
for (let i = 0; i < 650; i++) l.update(1 / 60, e)
const kinds = new Set(herd.map((a: any) => a.kind))
assert.equal(kinds.size, 6)
const wolf = herd.find((a: any) => a.kind === 'wolf')
const gate = { id: 'fight', kind: 'door', rot: 0, x: 0, y: height(0, 779.3), z: 779.3, hp: 100, open: false }
const ready = () => {
  wolf.mesh.position.set(0, height(0, 778.55), 778.55)
  wolf.home.copy(wolf.mesh.position)
  wolf.mesh.rotation.y = wolf.yaw = 0
  wolf.last = wolf.retreat = wolf.flee = wolf.avoid = wolf.speed = 0
}
structures.add(gate)
ready()
for (let i = 0; i < 55; i++) {
  l.update(1 / 60, e)
  assert(!l.attacker, 'a closed door must prevent the start of an attack')
}
assert.equal(damage, 0)
gate.open = true
structures.refresh(gate)
ready()
for (let i = 0; i < 14; i++) l.update(1 / 60, e)
assert.equal(l.attacker, wolf)
gate.open = false
structures.refresh(gate)
for (let i = 0; i < 36; i++) l.update(1 / 60, e)
assert.equal(l.attacker, null)
assert.equal(damage, 0, 'closing the door during windup should prevent the bite')
structures.remove(gate)
for (let i = 0; i < 50; i++) l.update(1 / 60, e)
ready()
l.update(1 / 60, e, height(0, 778.55) + 1.35)
assert.equal(l.attacker, null, 'the player is on a ledge above bite height')
assert.equal(damage, 0)
console.log('PASS closed door, closing during windup, high ground')
wolf.mesh.position.set(0, height(0, 779), 779)
wolf.home.copy(wolf.mesh.position)
wolf.last = 0.6
wolf.retreat = 0
wolf.flee = 0
const rabbit = herd.find((a: any) => a.kind === 'rabbit')
rabbit.mesh.position.set(1, height(1, 779), 779)
rabbit.last = 0.26
l.update(0.016, e)
assert.equal(damage, 0, 'no damage until the advertised windup has elapsed')
assert.equal(l.attacker, wolf)
assert(rabbit.flee > 0)
for (let j = 0; j < 37; j++) l.update(1 / 60, e)
assert.equal(damage, 0, 'no instant bite on contact')
for (let j = 0; j < 5; j++) l.update(1 / 60, e)
assert.equal(source, 'wolf')
assert.equal(damage, 7)
assert.equal(l.attacker, null)
assert(wolf.retreat > 0)
console.log('PASS wolf windup, delayed bite and retreat')
for (let i = 0; i < 3600; i++) {
  e.daylight = (Math.cos(i * 0.003) + 1) * 0.5
  l.update(1 / 30, e)
  if (i % 48 === 0)
    for (const a of herd) {
      a.mesh.updateMatrixWorld(true)
      assert(
        a.mesh.skeleton.bones.every((b: T.Bone) => b.matrixWorld.elements.every(Number.isFinite)),
        a.kind
      )
    }
}
const hpLoss = damage
for (const kind of kinds) {
  const a = herd.find((o: any) => o.kind === kind)
  assert(a, 'species missing ' + kind)
  const hp = a.hp
  l.hit(a, 1)
  assert.equal(a.hp, hp - 1)
  assert.equal(damage, hpLoss, 'no reflected damage from ' + kind)
}
console.log('PASS all six species take a hit without reflecting damage')
l.dispose()
structures.dispose()
assert.equal(scene.children.length, 0)
console.log('PASS six animal species, danger response, prey flight, finite bones after 3,600 steps, disposal')
