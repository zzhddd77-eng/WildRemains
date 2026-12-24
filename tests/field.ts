/** Deterministic subsystem checks. Canvas is stubbed only for these headless logic checks. */
import './seed-life'
import assert from 'node:assert/strict'
import { Game, audio } from '../src/game'
import { create, save, read, settings, advance, survive, environment, weathers } from '../src/world'
import { valid } from '../src/storage'
import { plans, items, craft, recipes, count, put, pay, make, bag, move, rotten } from '../src/items'
import { random, setSeed, height, water, walkingSurface, sites } from '../src/land'
import { newPlayer, Motion } from '../src/motion'
import { uid } from '../src/shared'
import { stationDial, strength } from '../src/radio'
import { checkContacts } from './contacts'
import { extremes } from './extremes'
import { rapid } from './rapid'
import { checkWildMinerals } from './minerals'
import { healthDrain } from '../src/world'

Object.assign(globalThis, {
  innerWidth: 1366,
  innerHeight: 768,
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          { createImageData: (w: number, h: number) => ({ data: new Uint8Array(w * h * 4) }) },
          { get: (o, k) => o[k] || (() => {}) }
        ),
    }),
  },
  localStorage: {
    setItem() {},
    getItem() {
      return null
    },
  },
  window: {},
})
Math.random = random(78356)
setSeed(7124)
settings.distance = 130
settings.quality = 0
const logs: string[] = []
let page = ''
const w = create('实测样岛', 7124),
  g = new Game(
    w,
    (text) => logs.push(text),
    (s) => {
      page = s
    }
  )
const clear = () => {
  w.p = newPlayer()
  w.bag = bag()
  g.motion = new Motion()
  g.cool = 0
  w.slot = 0
  page = ''
}
const place = (x: number, z: number, y = walkingSurface(x, z)) => {
  Object.assign(w.p, { x, y, z, yaw: 0, pitch: 0 })
  g.motion = new Motion()
  g.camera.position.set(x, y + 1.61, z)
  g.island.update(0.001, environment(w))
}
const look = (x: number, y: number, z: number) => {
  g.camera.lookAt(x, y, z)
  Object.assign(w.p, { yaw: g.camera.rotation.y, pitch: g.camera.rotation.x })
  g.camera.updateMatrixWorld()
  g.aim()
}
const step = (n = 1, keys: string[] = [], hz = 60) => {
  g.motion.keys = new Set(keys)
  for (let i = 0; i < n; i++) g.update(1 / hz)
  g.motion.keys.clear()
}
const add = (kind: string, x: number, z: number, y = height(x, z)) => {
  const p = { id: uid(), x, y, z, kind, hp: 100, rot: 0 }
  g.builder.add(p)
  return p
}
for (const r of recipes) {
  const b = bag(),
    at = new Set<string>()
  for (const [id, n] of Object.entries(r.c)) assert.equal(put(b, make(id, n, w.t)), 0)
  if (r.tool) put(b, make(r.tool))
  if (r.at) {
    const original = structuredClone(b)
    assert(craft(b, r, at, w.t))
    assert.deepEqual(original, b)
    at.add(r.at)
  }
  assert.equal(craft(b, r, at, w.t), '', r.out)
  assert.equal(count(b, r.out), r.n)
  for (const id of Object.keys(r.c)) assert.equal(count(b, id), 0)
}
const b = bag(8)
put(b, make('branch', 98))
put(b, make('branch', 104))
move(b, 1, b, 4, true)
move(b, 4, b, 0)
move(b, 2, b, 0)
assert.equal(count(b, 'branch'), 202)
const frozen = structuredClone(b)
assert(!pay(b, { branch: 120, coal: 50 }))
assert.deepEqual(frozen, b)
const fresh = bag()
fresh[0] = make('raw', 2, 0)
fresh[1] = make('raw', 1, 50)
assert(rotten(fresh[0], 51))
assert.equal(craft(fresh, recipes.find((r) => r.out === 'meat' && r.c.raw > 0)!, new Set(['fire']), 51), '')
assert.equal(fresh[0]!.n, 2)
console.log('PASS items, recipes, plans', Object.keys(items).length, recipes.length, Object.keys(plans).length)

const patch = g.island.forage(-1.9, 776.8, 'deer')
assert(patch && patch.kind === 'fiber')
assert(g.island.blocked(-19, 767, 0.23), 'far animals must see a distant ore vein')
assert(!g.island.blocked(-19, 767, 0.23, height(-19, 767) + 4), 'solid rocks should not block upper storeys')
checkContacts(g)
extremes(g)
for (const [field, value, cause, rate] of [
  ['oxygen', 0, '缺氧', 7],
  ['food', 0, '饥饿', 0.33],
  ['drink', 0, '脱水', 0.53],
  ['temp', 32.8, '失温', 0.4],
  ['sick', 1, '食物中毒', 0.23],
  ['fatigue', 100, '过度疲劳', 0.08],
] as const) {
  const causes: string[] = []
  assert.equal(healthDrain({ ...newPlayer(), [field]: value }, causes), rate)
  assert.deepEqual(causes, [cause])
}
assert.equal(healthDrain(newPlayer()), 0)
console.log('PASS six ongoing damage causes share thresholds with the HUD')
// Reproduce a wolf in front of the beach rock. A held swing and the end
// of its attack coincide during this frame. The visible animal should win.
place(5, 772.2)
for (let i = 0; i < 650; i++) g.life.update(1 / 60, environment(w))
const wolf = (g.life as any).herd.find((a: any) => a.kind === 'wolf')
const oldPos = wolf.mesh.position.clone(),
  oldHome = wolf.home.clone()
wolf.mesh.position.set(5, walkingSurface(5, 770.65), 770.65)
wolf.home.copy(wolf.mesh.position)
wolf.retreat = wolf.flee = 0
g.life.update(1 / 60, environment(w))
w.bag[0] = make('axe')
look(5, wolf.mesh.position.y + 0.64, 770.65)
assert.equal(g.life.attacker, wolf)
assert.equal(g.living, wolf)
assert.equal(g.res, null)
assert.match(g.prompt(), /灰狼/)
wolf.windup = 0.003
g.held = true
step()
g.held = false
assert.equal(g.life.attacker, null)
assert.equal(w.p.health, 100)
assert.equal(wolf.hp, 2)
assert.equal(w.bag[0]?.d, 63)
assert.match(logs.at(-1)!, /已打断/)
place(5, 770.55)
wolf.mesh.position.set(5, walkingSurface(5, 767.52), 767.52)
look(5, wolf.mesh.position.y + 0.64, 767.52)
assert.equal(g.res?.kind, 'rock')
g.cool = 0
g.useTool()
assert.equal(wolf.hp, 2)
assert.equal(w.bag[0]?.d, 63)
wolf.mesh.position.copy(oldPos)
wolf.home.copy(oldHome)
console.log(
  'PASS last-frame axe interrupt before bite, visible wolf in front of rock, rock between player and wolf'
)
clear()
place(-4.8, 776.5)
step(65, ['KeyW'])
assert(w.p.z > 774.78 && w.p.z < 775.3)
step(50, ['KeyS', 'ShiftLeft'])
assert(w.p.energy < 97)
step(40, ['KeyC'])
assert(g.motion.eye < 1.06)
place(0, 780, 16)
step(100)
assert(w.p.health < 95 && w.p.health > 0)
assert.equal(g.injury?.cause, '高处摔伤')
assert(Math.abs(w.p.y - height(0, 780)) < 0.002)
clear()
place(-114, 381, 16.7)
step(190, ['KeyC'])
assert(g.motion.under && w.p.oxygen < 93 && w.p.wet === 100)
step(240, ['Space'])
assert(!g.motion.under && w.p.oxygen === 100)
console.log('PASS collision, sprint, crouch, fall damage, diving and oxygen')
clear()
place(-114, 381, 16.7)
put(w.bag, make('rod'))
step(1)
g.useTool()
assert(g.angling.active)
for (let i = 0; i < 360 && !g.angling.biting; i++) step()
assert(g.angling.biting)
g.useTool()
assert.equal(count(w.bag, 'fish'), 1)
assert(!g.angling.active)
place(-114, 381, 16.7)
w.bag[0] = make('bottle')
g.cool = 0
g.useTool()
assert.equal(count(w.bag, 'water'), 3)
clear()
place(36, 780, -1.25)
put(w.bag, make('bottle'))
g.useTool()
assert.equal(count(w.bag, 'water'), 0)
console.log('PASS active fishing, fresh water, sea water rejection')
clear()
for (const [id, k, x, z, tx, tz] of [
  ['s13', 'rock', 5, 769, 5, 771.25],
  ['s14', 'ore', -19, 767, -19, 769.25],
  ['s15', 'coal', -24, 770, -24, 772.25],
] as const) {
  place(tx, tz)
  look(x, height(x, z) + 0.55, z)
  assert.equal(g.res?.kind, k)
  w.bag[0] = make('pick')
  g.cool = 0
  g.useTool()
  assert(w.changes[id] > 0)
  const partial = w.changes[id]
  place(230, -120)
  place(tx, tz)
  look(x, height(x, z) + 0.55, z)
  assert.equal(g.res?.hp, partial)
  for (let h = 0; h < 3 && g.res?.hp; h++) {
    g.cool = 0
    g.useTool()
  }
  assert.equal(w.changes[id], 0)
  const ore = k === 'rock' ? 'stone' : k
  const expected = k === 'rock' ? 7 : k === 'ore' ? 6 : 5
  assert.equal(count(w.bag, ore), expected - 1)
  assert.equal(w.drops.length, 1)
  const drop = w.drops[0]
  assert.equal(drop.stack.id, ore)
  step(2)
  look(drop.x, drop.y + 0.08, drop.z)
  g.interact()
  assert.equal(w.drops.length, 0)
  assert.equal(count(w.bag, ore), expected)
  g.interact()
  assert.equal(count(w.bag, ore), expected)
}
console.log('PASS mining, partial damage on chunk reload and final depletion')
clear()
place(0, 780)
const farm = add('farm', 0, 777.5)
put(w.bag, make('seed', 2))
put(w.bag, make('water', 1))
look(0, farm.y + 0.15, farm.z)
assert.equal(g.target?.kind, 'farm')
g.interact()
g.interact()
assert.equal(farm.moist, 1)
advance(w, 6.25, g.covered)
g.interact()
assert.equal(count(w.bag, 'carrot'), 5)
assert.equal(count(w.bag, 'seed'), 3)
put(w.bag, make('grain'))
w.slot = w.bag.findIndex((v) => v?.id === 'grain')
g.interact()
assert.equal(farm.plant, 'grain')
farm.moist = 0
w.forecast = w.t + 15
w.weather = 4
w.rain = 0.88
advance(w, 7, g.covered)
assert.equal(farm.growth, 1)
g.interact()
assert.equal(count(w.bag, 'wheat'), 6)
const roof = add('roof', 0, 777.5, farm.y + 2.7)
farm.moist = 0
farm.plant = 'grain'
farm.growth = 0
advance(w, 1, g.covered)
assert.equal(farm.moist, 0)
delete farm.plant
g.builder.remove(roof)
g.builder.remove(farm)
console.log('PASS plant, irrigate, harvest, outdoor rain and covered plot')
clear()
place(0, 780)
const nearFurnace = add('furnace', -2, 780),
  farFurnace = add('furnace', 3, 780)
g.stokeKiln(2)
assert.equal(nearFurnace.fuel, 3)
assert(!farFurnace.fuel)
save(w)
assert.equal(read(w.id).pieces.find((q) => q.id === nearFurnace.id)?.fuel, 3)
advance(w, 0.8)
assert(Math.abs(nearFurnace.fuel - 2.2) < 1e-6)
g.stokeKiln(5)
assert.equal(nearFurnace.fuel, 4.5)
advance(w, 5)
assert.equal(nearFurnace.fuel, 0)
g.builder.remove(nearFurnace)
g.builder.remove(farFurnace)
console.log('PASS closest furnace heat, save, capacity limit and cooldown')
clear()
const base = add('foundation', 4, 779, 2),
  wall = add('wall', 4, 777.5, 2),
  top = add('roof', 4, 779, 4.7)
assert(g.builder.removable(wall))
assert(g.builder.removable(base))
top.hp = 12
assert(!g.builder.sheltered(4, 2, 779))
g.focus = top
g.manage(true)
assert.equal(top.hp, 12)
put(w.bag, make('wood', 1))
g.manage(true)
assert.equal(top.hp, 100)
assert(g.builder.sheltered(4, 2, 779))
g.manage(false)
assert.equal(count(w.bag, 'wood'), 1)
assert(!w.pieces.includes(top))
g.manage(false)
assert.equal(count(w.bag, 'wood'), 1)
g.builder.remove(wall)
g.builder.remove(base)
clear()
const fire = add('fire', 1, 779)
fire.lit = true
fire.fuel = 4
w.p.temp = 32
w.p.wet = 100
w.rain = 0.85
step(420)
assert(w.p.temp > 33 && w.p.wet < 55)
g.builder.remove(fire)
w.bag[0] = make('berry', 1, w.t - 60)
g.consume(0)
assert(w.p.sick > 0)
w.bag[1] = make('bandage')
g.consume(1)
assert.equal(w.p.sick, 0)
w.bag[0] = make('stew', 1, w.t - 33)
g.consume(0)
assert(w.p.sick > 0, 'spoiled stew should not cure itself')
w.bag[0] = make('stew', 1, w.t)
g.consume(0)
assert.equal(w.p.sick, 0)
console.log(
  'PASS support integrity, roof leaks, repair, dismantle, warmth, spoiled food, fresh vs spoiled stew'
)
clear()
const bed = add('bed', -3, 778)
g.focus = bed
g.sleep()
assert.equal(w.home, bed.id)
assert.equal(w.t % 24, 7)
for (const hour of [0.35, 6.99997, 7, 11.365832147, 23.1, 24.015, 1374.006]) {
  w.t = hour
  w.forecast = hour + 0.02
  g.sleep()
  assert.equal(w.t % 24, 7)
  assert(w.t > hour && w.t <= hour + 24)
}
place(0, 780)
put(w.bag, make('stone', 9))
w.p.food = 85
w.p.drink = 86
g.hurt(110)
step()
assert.equal(w.p.health, 0)
assert.equal(page, 'dead')
assert.equal(g.lethalCause, '高处摔伤')
g.respawn()
assert.equal(g.lethalCause, '')
assert.equal(w.drops[0].stack.n, 9)
assert.equal(count(w.bag, 'stone'), 0)
assert(Math.hypot(w.p.x - bed.x, w.p.z - bed.z) < 1)
const drop = w.drops[0]
const grave = structuredClone(w.grave)
g.hurt(110, 'wolf')
step()
assert.equal(g.lethalCause, '灰狼咬伤')
g.respawn()
assert.deepEqual(w.grave, grave)
assert.equal(w.drops.length, 1)
place(drop.x, drop.z + 1.6)
step()
look(drop.x, drop.y + 0.071, drop.z)
g.interact()
assert.equal(count(w.bag, 'stone'), 9)
assert.equal(w.drops.length, 0)
assert.equal(w.grave, null)
console.log('PASS death, bed respawn, return and loot recovery')
clear()
for (const site of sites) {
  const note = w.pieces.find((q) => q.id === 'note-' + site.kind)!
  place(note.x, note.z + 1.28, note.y)
  look(note.x, note.y + 0.54, note.z)
  assert.equal(g.target?.id, note.id, 'journal ' + site.kind)
  g.interact()
  assert.equal(page, 'note')
  const c = w.pieces.find((q) => q.id === 'cache-' + site.kind)!
  place(c.x, c.z + 1.48, c.y)
  look(c.x, c.y + 0.38, c.z)
  g.interact()
  assert.equal(g.target?.id, c.id)
  assert.equal(page, 'chest')
  for (let i = 0; i < c.items!.length; i++) if (c.items![i]) move(c.items!, i, w.bag, w.bag.indexOf(null))
  g.interact()
  assert(!c.items!.some(Boolean))
}
assert.equal(w.notes.length, 6)
const tower = w.pieces.find((q) => q.kind === 'radio')!
place(tower.x, tower.z + 1.55, tower.y)
look(tower.x, tower.y + 1, tower.z)
g.interact()
assert.equal(page, 'radio')
assert.equal(count(w.bag, 'part'), 2)
g.radio(false)
assert(w.repaired && !w.signal)
assert.equal(count(w.bag, 'part'), 1)
g.radio(false)
assert.equal(count(w.bag, 'part'), 1)
g.radio(true)
assert(!w.signal)
w.tuning = stationDial(w)
assert.equal(strength(w), 100)
g.radio(true)
assert(w.signal)
assert.equal(page, 'end')
step(10, ['KeyS'])
assert(w.p.z > tower.z + 1.6)
save(w)
const post = read(w.id)
assert(post.signal && post.repaired)
assert.equal(post.notes.length, 6)
assert.throws(() => valid({ ...w, bag: [make('branch', -1)] }))
assert.throws(() => valid({ ...w, p: { ...w.p, x: NaN } }))
assert.throws(() => valid({ ...w, pieces: [...w.pieces, w.pieces[0]] }))
console.log('PASS six notes, emptied caches, radio repair and tuning, post-rescue play, invalid saves')
clear()
w.pieces = []
w.t = 8
w.forecast = 9
w.weather = 0
settings.minutes = 30
const weather = new Set<number>()
let last = w.t
for (let i = 0; i < 18000; i++) {
  survive(w, 0.1, false, false, false, true, false)
  weather.add(w.weather)
}
assert(Math.abs(w.t - last - 24) < 0.001)
for (let i = 0; i < 200; i++) {
  advance(w, 1)
  weather.add(w.weather)
}
assert.equal(weather.size, weathers.length)
console.log('PASS default 30 minutes per day and seven weather types')
g.dispose()
assert.equal(g.scene.children.length, 0)
checkWildMinerals()
rapid()
