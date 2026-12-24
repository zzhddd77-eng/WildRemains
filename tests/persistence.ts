import { Island } from '../src/island'
import { spawn, height, setSeed } from '../src/land'
import * as T from 'three'
global.document = {
  createElement: () => ({
    getContext: () =>
      new Proxy(
        { createImageData: (w, h) => ({ data: new Uint8Array(w * h * 4) }) },
        { get: (o, k) => o[k] ?? (() => {}) }
      ),
  }),
}
setSeed(142)
const p = new T.PerspectiveCamera(),
  scene = new T.Scene(),
  changes = {}
p.position.set(0, height(0, 780) + 1.62, 780)
console.time('generation')
const island = new Island(scene, p, changes)
console.timeEnd('generation')
const env = {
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
const tick = () => island.update(0.016, env)
for (const [x, z, k] of [
  [-0.64, 778.3, 'branch'],
  [0.7, 778, 'stone'],
]) {
  p.lookAt(x, height(x, z) + 0.1, z)
  const node = island.target()
  if (node.kind !== k || !island.hit(node, 1)) throw Error(k)
  tick()
}
if (!island.blocked(-4.8, 774.3, 0.24)) throw Error('tree')
p.position.z -= 148
tick()
p.position.z += 148
tick()
if (island.target() || Object.keys(changes).length !== 2) throw Error('persist')
console.log('OK', changes, scene.children.length)
island.dispose()
console.log(scene.children.length)
const next = new Island(scene, p, {})
p.position.set(-130, 15, 437)
tickNext()
function tickNext() {
  next.update(0.016, env)
}
function trees() {
  return [...next.chunks.values()].flatMap((c) => c.nodes.filter((n) => n.kind === 'tree' && n.hp))
}
let first = trees()
  .map((r) => r.id)
  .sort()
for (let r of trees().filter((r, i) => i % 3 === 0)) next.hit(r, 6)
let stay = trees()
  .map((r) => r.id)
  .sort()
p.position.set(600, 15, 0)
tickNext()
p.position.set(-130, 15, 437)
tickNext()
let final = trees()
  .map((r) => r.id)
  .sort()
console.log('TREE COUNTS', first.length, stay.length, final.length)
if (JSON.stringify(final) !== JSON.stringify(stay)) throw Error('tree spacing persistence')
next.dispose()
