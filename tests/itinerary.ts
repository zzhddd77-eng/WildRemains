/** Test-only routing for one seed. A separate Node process samples the same generated world.
 * Exports coordinates only, with no edits to the browser simulation.
 */
import * as T from 'three'
import { height, water, sites, spawn, setSeed } from '../src/land'
import { Island } from '../src/island'

Object.assign(globalThis, {
  document: {
    createElement: () => ({
      getContext: () =>
        new Proxy(
          { createImageData: (w: number, h: number) => ({ data: new Uint8Array(w * h * 4) }) },
          { get: (o, k) => o[k] ?? (() => {}) }
        ),
    }),
  },
})
setSeed(7124)
const cam = new T.PerspectiveCamera()
cam.position.set(0, 4, 780)
const atlas = new Island(new T.Scene(), cam, {}, [], { quality: 0, distance: 120, shadow: 0 })
const ox = -560,
  oz = -600,
  W = 1000,
  H = 1450,
  size = W * H
const y = new Float32Array(size),
  blocked = new Uint8Array(size)
const cell = (x: number, z: number) => Math.round(x) - ox + (Math.round(z) - oz) * W
const pos = (i: number) => ({ x: (i % W) + ox, z: Math.floor(i / W) + oz })
function exclude(x: number, z: number, r: number) {
  for (let a = Math.ceil(x - r); a <= x + r; a++)
    for (let b = Math.ceil(z - r); b <= z + r; b++) {
      if (a < ox || a >= ox + W || b < oz || b >= oz + H) continue
      if ((a - x) ** 2 + (b - z) ** 2 <= r * r) blocked[cell(a, b)] = 1
    }
}
for (let z = oz; z < oz + H; z++)
  for (let x = ox; x < ox + W; x++) y[cell(x, z)] = Math.max(height(x, z), water(x, z) - 1.1)
for (let i = 0; i < size; i++) {
  if (
    i < W ||
    i >= size - W ||
    i % W === 0 ||
    i % W === W - 1 ||
    Math.max(
      Math.abs(y[i] - y[i + 1]),
      Math.abs(y[i] - y[i - 1]),
      Math.abs(y[i] - y[i + W]),
      Math.abs(y[i] - y[i - W])
    ) > 1.23
  )
    blocked[i] = 1
}
for (let ix = Math.floor(ox / 48) - 1; ix <= Math.ceil((ox + W) / 48); ix++)
  for (let iz = Math.floor(oz / 48) - 1; iz <= Math.ceil((oz + H) / 48); iz++) {
    const c = atlas['generate'](ix, iz, 1)
    for (const n of c.nodes) if (n.r) exclude(n.x, n.z, n.r + 0.96)
    atlas['free'](c)
  }
atlas.dispose()
for (const a of sites) exclude(a.x, a.z, a.kind === 'tower' ? 10.18 : a.kind === 'cave' ? 9.75 : 7.6)
const directions = [-1, 1, -W, W, W - 1, W + 1, -W - 1, -W + 1]
function path(s: number, t: number) {
  const prior = new Int32Array(size).fill(-1),
    queue = new Int32Array(size)
  let front = 0,
    back = 0
  queue[back++] = s
  prior[s] = s
  while (front < back) {
    const a = queue[front++]
    if (a === t) break
    for (const d of directions) {
      const b = a + d
      if (prior[b] !== -1 || blocked[b]) continue
      if (
        Math.abs(d) !== 1 &&
        Math.abs(d) !== W &&
        (blocked[a + Math.sign(d) * W] || blocked[b - Math.sign(d) * W])
      )
        continue
      prior[b] = a
      queue[back++] = b
    }
  }
  if (prior[t] === -1) throw Error('unreachable ' + JSON.stringify([pos(t), back, blocked[t]]))
  const chain = [pos(t)]
  for (let i = t; i !== s; ) {
    i = prior[i]
    chain.push(pos(i))
  }
  chain.reverse()
  const simple = []
  for (let i = 0; i < chain.length - 1; ) {
    let j = Math.min(i + 35, chain.length - 1)
    const a = chain[i]
    for (; j > i + 1; j--) {
      const b = chain[j],
        dx = b.x - a.x,
        dz = b.z - a.z
      const n = Math.ceil(Math.hypot(dx, dz) * 5)
      let clear = true
      for (let u = 1; u < n; u++)
        if (blocked[cell(a.x + (u * dx) / n, a.z + (u * dz) / n)]) {
          clear = false
          break
        }
      if (clear) break
    }
    simple.push(chain[j])
    i = j
  }
  return simple
}
let prev = cell(spawn.x, spawn.z)
const result = []
for (const kind of ['cabin', 'wreck', 'tower', 'camp', 'cave', 'radio']) {
  const { x, z } = sites.find((s) => s.kind === kind)!
  const goal = cell(x, z + 11)
  const points = path(prev, goal)
  result.push({
    kind,
    points,
    entrance: { x, z: z + 11 },
    inside: { x, z: z + (kind === 'radio' ? 3.4 : 1.7) },
  })
  prev = goal
}
console.log(JSON.stringify(result))
