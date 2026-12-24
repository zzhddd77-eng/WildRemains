import { setSeed, sites, spawn, height, water, riverX } from '../src/land'
let fail = 0,
  submerged = 0,
  river = 0,
  starters = 0,
  err: Record<string, number> = {}
let ranges = [1000, -1000],
  startLow = 10000,
  deepest = 0
for (let i = 1; i <= 500; i++) {
  setSeed(i * 4909)
  let v = height(0, 780)
  if (v < 0 || Math.abs(v - 2) > 0.55) fail++
  for (const s of sites) {
    const y = height(s.x, s.z)
    if (y <= water(s.x, s.z)) submerged++
    if (s.kind === 'radio') {
      ranges[0] = Math.min(y, ranges[0])
      ranges[1] = Math.max(y, ranges[1])
    }
  }
  for (const [x, z] of [
    [-0.64, 778.3],
    [0.7, 778],
    [2.9, 776],
    [-1.8, 776.8],
    [-4.8, 774.3],
    [-5.1, 781],
    [6, 761],
    [9.6, 754],
    [-7, 766],
    [1.8, 774],
    [3.9, 771],
    [-1, 773],
    [-4, 776],
    [5, 769],
    [-19, 767],
    [-24, 770],
    [10, 779],
    [0.2, 770],
    [-2, 771],
  ]) {
    const h = height(x, z)
    startLow = Math.min(startLow, h)
    if (h < 0.1) {
      starters++
      err[x + ',' + z] = (err[x + ',' + z] || 0) + 1
    }
  }
  for (let z = 403; z < 777; z += 2) {
    const x = riverX(z),
      d = water(x, z) - height(x, z)
    deepest = Math.max(deepest, d)
    if (d < 0.05) river++
  }
}
console.log({ fail, submerged, river, deepest, starters, err, startLow, ranges })

if (fail + submerged + river + starters) throw Error('terrain regression')
