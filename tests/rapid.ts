/** Stress the input handlers directly, reusing the renderer stubs of field.ts.
 * Fixtures provide resources and a boar, never override cooldown or damage. */
import assert from 'node:assert/strict'
import { Game } from '../src/game'
import { create, environment } from '../src/world'
import { walkingSurface, height, random } from '../src/land'
import { bag, make, put, count, craft, recipes } from '../src/items'
import type { Animal } from '../src/life'
import { valid } from '../src/storage'
const noop = () => {}
export function rapid() {
  Math.random = random(907723)
  const w = create('压力测试', 7124),
    g = new Game(w, noop, noop)
  const face = (x: number, z: number, targetX: number, targetY: number, targetZ: number) => {
    const y = walkingSurface(x, z)
    Object.assign(w.p, { x, y, z })
    g.camera.position.set(x, y + 1.61, z)
    g.camera.lookAt(targetX, targetY, targetZ)
    Object.assign(w.p, { yaw: g.camera.rotation.y, pitch: g.camera.rotation.x })
    g.camera.updateMatrixWorld()
    g.island.update(0.001, environment(w))
    g.aim()
  }
  w.bag = bag()
  const branch = (g.island as any).near.find((q: any) => q.kind === 'branch' && Math.hypot(q.x, q.z - 780) < 5)
  assert(branch)
  face(branch.x, branch.z + 1.6, branch.x, branch.y + 0.1, branch.z)
  assert.equal(g.res?.kind, 'branch')
  for (let i = 0; i < 500; i++) g.interact()
  assert.equal(count(w.bag, 'branch'), 5)
  assert.equal(w.changes[branch.id], 0)
  w.bag = bag()
  for (let i = 0; i < 50; i++) {
    assert.equal(put(w.bag, make('wood', 40)), 0)
    let made = 0
    const recipe = recipes.find((r) => r.out === 'plank' && !r.tool)!
    for (let j = 0; j < 80; j++) if (!craft(w.bag, recipe, new Set(), w.t)) made++
    assert.equal(made, 40)
    assert.equal(count(w.bag, 'plank'), 80)
    assert.equal(count(w.bag, 'wood'), 0)
    w.bag = bag()
  }
  const full = bag()
  for (let i = 0; i < full.length; i++) full[i] = make(i ? 'axe' : 'wood', i ? 1 : 2)
  const before = structuredClone(full)
  for (let i = 0; i < 300; i++) assert.equal(craft(full, recipes[4], new Set(), w.t), '行囊已满')
  assert.deepEqual(full, before)
  console.log('PASS 500 gathers on one branch, 4000 craft attempts, 300 full-pack rollbacks')
  w.bag = bag()
  put(w.bag, make('stone', 240))
  put(w.bag, make('branch', 240))
  const start = w.pieces.length
  g.plan = 'fire'
  face(0, 780, 0, walkingSurface(0, 777.5), 777.5)
  assert(g.preview?.ok, g.preview?.reason)
  for (let i = 0; i < 100; i++) {
    for (let j = 0; j < 12; j++) g.place()
    assert.equal(w.pieces.length, start + 1, 'duplicate placement')
    assert.equal(w.pieces.at(-1)?.kind, 'fire')
    g.focus = w.pieces.at(-1)!
    for (let j = 0; j < 12; j++) g.manage(false)
    assert.equal(w.pieces.length, start, 'dismantled')
    assert.equal(count(w.bag, 'stone'), 239 - i)
    assert.equal(count(w.bag, 'branch'), 239 - i)
  }
  assert.equal(w.drops.length, 0)
  g.plan = ''
  console.log('PASS 1200 placement and 1200 dismantle requests, 100 complete cycles, exact resource balance')
  face(1.3, 785.95, -0.26, height(-0.26, 785.95) + 0.64, 785.95)
  for (let i = 0; i < 710; i++) g.life.update(1 / 60, environment(w))
  const herd = (g.life as any).herd as Animal[]
  const boar = herd.find((a) => a.kind === 'boar')!
  assert(boar)
  const y = height(-0.26, 785.95)
  boar.mesh.position.set(-0.26, y, 785.95)
  boar.home.copy(boar.mesh.position)
  boar.mesh.rotation.y = boar.yaw = Math.PI / 2
  boar.last = boar.flee = boar.retreat = boar.speed = boar.avoid = 0
  w.slot = 0
  w.bag = bag()
  w.bag[0] = make('axe')
  const health = w.p.health,
    d = w.bag[0]!.d!
  face(1.3, 785.95, -0.26, y + 0.64, 785.95)
  assert.equal(g.living, boar)
  for (let j = 0; j < 500; j++) g.useTool()
  assert.equal(boar.hp, 3)
  assert.equal(w.bag[0]?.d, d - 1)
  assert.equal(w.p.health, health)
  for (let i = 0; i < 12; i++) g.update(1 / 60)
  assert(boar.mesh.position.x < -0.85)
  for (let j = 0; j < 250; j++) g.useTool()
  assert.equal(boar.hp, 3)
  for (let i = 0; i < 12; i++) g.update(1 / 60)
  face(1.3, 785.95, boar.mesh.position.x, boar.mesh.position.y + 0.64, boar.mesh.position.z)
  for (let j = 0; j < 250; j++) g.useTool()
  assert.equal(boar.hp, 2)
  assert.equal(w.bag[0]?.d, d - 2)
  assert.equal(w.p.health, health)
  valid(w)
  console.log(
    'PASS 1000 rapid axe requests in 0.4 s produced exactly 2 hits, durability -2, no reflected damage'
  )
  g.dispose()
  assert.equal(g.scene.children.length, 0)
}
