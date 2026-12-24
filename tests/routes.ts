import { height, water, setSeed, sites } from '../src/land'
let failed = 0,
  failSummary: Record<string, number> = {},
  routes = 0
const step = 3,
  n = 481,
  ns = n * n,
  field = new Float32Array(ns),
  queue = new Int32Array(ns),
  seen = new Uint8Array(ns)
for (let t = 0; t < 50; t++) {
  setSeed(t === 0 ? 7124 : t * 170011)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i * step - 720,
        z = j * step - 612
      field[j * n + i] = Math.max(height(x, z), water(x, z))
    }
  const toN = (x, z) => Math.round((z + 612) / step) * n + Math.round((x + 720) / step)
  let size = 1
  queue[0] = toN(0, 780)
  seen.fill(0)
  seen[queue[0]] = 1
  for (let k = 0; k < size; k++) {
    const i = queue[k]
    for (const a of [1, -1, n, -n]) {
      let j = i + a
      if (j < 0 || j >= ns || seen[j] || Math.abs((j % n) - (i % n)) > 1) continue
      if (Math.abs(field[i] - field[j]) > step * 1.12) continue
      queue[size++] = j
      seen[j] = 1
    }
  }
  for (const a of sites) {
    routes++
    if (!seen[toN(a.x, a.z)]) {
      failed++
      failSummary[a.kind] = (failSummary[a.kind] ?? 0) + 1
      if (failed < 8) console.log('failed', t, a.kind, height(a.x, a.z))
    }
  }
}
console.log({ routes, failed, failSummary })

if (failed) throw Error('inaccessible landmark')
