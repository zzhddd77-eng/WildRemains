/** 世界单位为米。正 Z 朝南。地形、采样、资源散布共用同一组无状态噪声。 */
export const spawn = { x: 0, z: 780 }
export const sites = [
  { x: -13, z: 745, kind: 'cabin', name: '守林人小屋' },
  { x: -216, z: 405, kind: 'camp', name: '湖畔营地' },
  { x: 213, z: 244, kind: 'tower', name: '东麓瞭望塔' },
  { x: 82, z: 708, kind: 'wreck', name: '白帆号残骸' },
  { x: -348, z: -174, kind: 'cave', name: '玄武岩洞' },
  { x: 122, z: -457, kind: 'radio', name: '北峰中继站' },
]
export let seed = 1
const terraces: number[] = [],
  lattice = new Float32Array(65536)
export const sat = (x: number) => Math.max(0, Math.min(1, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(lo: number, hi: number, x: number) {
  const t = sat((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
export function random(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
export function noise(x: number, z: number) {
  const a = Math.floor(x),
    b = Math.floor(z)
  let u = x - a,
    v = z - b
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const x0 = a & 255,
    x1 = (a + 1) & 255,
    z0 = (b & 255) << 8,
    z1 = ((b + 1) & 255) << 8
  return mix(mix(lattice[x0 + z0], lattice[x1 + z0], u), mix(lattice[x0 + z1], lattice[x1 + z1], u), v)
}
export function setSeed(s: number) {
  seed = s | 0
  const rand = random(seed ^ 0x857fb6ed)
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand() * 2 - 1
  for (let i = 0; i < sites.length; i++) {
    const p = sites[i]
    terraces[i] = i === 3 ? 0.52 : i === 0 ? 4.8 : Math.max(water(p.x, p.z) + 2, base(p.x, p.z))
  }
}
export const riverX = (z: number) =>
  -55 -
  (736 - z) * 0.16 +
  18 * Math.sin((z - 736) * 0.033) +
  6 * Math.sin((z - 736) * 0.085) -
  16 * smooth(735, 758, z) * (1 - smooth(781, 815, z))
const lakeRadius = (x: number, z: number) => Math.sqrt((x + 114) ** 2 + (z - 381) ** 2 * 1.34)
export function water(x: number, z: number) {
  if (z > 779 || z < 264 || x < -240 || x > 20) return 0
  // 河面从湖泊平滑下倾至潮口。带状水面边缘藏在河岸下。
  const lake = lakeRadius(x, z)
  if (lake < 94) return 18
  const d = Math.abs(x - riverX(z))
  if (d < 23 && z >= 381) return Math.min(18, (779 - z) * 0.0566) * (1 - smooth(13, 23, d))
  return 0
}
function base(x: number, z: number) {
  const a = noise(x * 0.0047 + 18, z * 0.0047),
    b = noise(x * 0.012, z * 0.012 + 76),
    c = noise(x * 0.034, z * 0.034)
  const radius = Math.sqrt(x * x * 0.94 + z * z * 0.99)
  let inland = 943 - radius + a * 98 + b * 33 + c * 9
  // 东南海湾、沙丘与受潮汐侵蚀的岸线。出生地保留平坦的建造空间。
  if (z > 505 && x > -320) {
    const n =
      smooth(505, 665, z + (53 * a + 24 * b + 9 * c) * smooth(20, 230, x) * smooth(505, 545, z)) *
      smooth(-320, -90, x)
    const shore = 13 - x - (z - 780) * 0.32 + (b * 7 + c * 2) * smooth(6, 40, Math.abs(z - 780))
    const southern = 802 - z + (x < -40 ? (-40 - x) * 0.61 : 0) + 4 * c
    const bay = Math.min(shore, southern)
    const outer = Math.min(0, bay) * 0.48 + Math.max(0, bay) * 0.91
    inland = mix(inland, Math.max(-146, outer), n)
  }
  if (inland < 0) return Math.max(-58, inland * 0.18)
  const moisture = noise(x * 0.025 + 75, z * 0.025 + 32)
  const micro = noise(x * 0.093, z * 0.093) * 0.22 + noise(x * 0.19, z * 0.19) * 0.055
  const shore = inland * 0.157 + (micro + moisture * 0.34) * smooth(0, 5, inland)
  const rough = smooth(14, 110, inland)
  const upland = smooth(255, 35, Math.abs(x - 80)) * smooth(665, 205, z)
  const hill = 1 - Math.abs(noise(x * 0.006 + a * 0.46 + 53, z * 0.006 + b * 0.22))
  const ridge = 1 - Math.abs(noise(x * 0.015 + 27, z * 0.015 + 16))
  const central = smooth(835, 325, radius)
  const peaks = smooth(380, 40, Math.sqrt((x - 123) ** 2 + (z + 454) ** 2))
  const relief = 20 + central * 137 + peaks * 117 + upland * 36
  const high =
    12 +
    relief * (0.18 + hill * hill * 0.36 + ridge * 0.11 + a * 0.19 + b * 0.08 + c * 0.035) +
    central * 10 +
    peaks * 54
  let y = mix(shore, high + 1.75 * moisture + micro * 2, rough)
  if (z > 200 && x < 88 && x > -305) {
    // 受支流、峡湾与沉积带影响的湖岸，保留东南方出水口。
    const lake =
      lakeRadius(x, z) +
      9 * c +
      7 * b +
      2.7 * noise(x * 0.091, z * 0.091) +
      6.2 * Math.sin(x * 0.061 + z * 0.034)
    const river = Math.abs(x - riverX(z))
    if (lake < 164) y = mix(y, 18 + Math.max(-12, (lake - 66) * 0.315) + micro, 1 - smooth(72, 164, lake))
    // 先生成湖床再下切出水口，岸坡与湖畔地形相交时保留更低的水道。
    if (z > 394 && z < 830) {
      const w = Math.max(0, Math.min(18, (779 - z) * 0.0566))
      const width = 5.8 - c * 0.79 + 1.42 * smooth(744, 805, z)
      const ch = w + Math.max(-3.2, (river - width) * 0.42) + micro
      const fade = (1 - smooth(9, 64, river)) * (1 - smooth(804, 830, z)) * smooth(394, 428, z)
      y = mix(y, Math.min(y, ch), fade)
    }
  }
  if (z > 727 && x > -47 && x < 14) {
    // 稳定的起点海滩与林缘。只在此处消除可能让初始道具没入地面的尖峰。
    const mask =
      smooth(-47, -25, x) *
      (1 - smooth(6, 14, x)) *
      smooth(727, 752, z) *
      (1 - smooth(787, 806, z)) *
      smooth(0, 5, inland)
    const dune = 1.94 - x * 0.128 + (780 - z) * 0.079 + micro * 0.42
    y = mix(y, dune, mask * smooth(8, 23, Math.abs(x - riverX(z))))
  }
  return y
}
export function height(x: number, z: number) {
  const y = base(x, z)
  for (let i = 0; i < sites.length; i++) {
    const p = sites[i],
      dx = x - p.x,
      dz = z - p.z
    if (Math.abs(dx) > 67 || Math.abs(dz) > 67) continue
    const d = Math.sqrt(dx * dx + dz * dz)
    if (i === 0 || i === 3) {
      if (d < 27) return mix(terraces[i], y, smooth(11, 27, d))
    } else if (d < 67) {
      // 地标周边保留开阔平地，再通过渐变缓坡接回天然山体。
      const diff = y - terraces[i],
        bound = Math.max(0, d - 11) * 0.64
      const slope = terraces[i] + Math.max(-bound, Math.min(bound, diff)) * smooth(11, 16, d)
      return mix(slope, y, smooth(32, 67, d))
    }
  }
  return y
}
export function reserved(x: number, z: number, r = 16) {
  for (const p of sites) if ((x - p.x) ** 2 + (z - p.z) ** 2 < r * r) return true
  return false
}
export function biome(x: number, z: number) {
  const h = height(x, z),
    w = water(x, z)
  if (h < w) return w > 0 ? (w >= 17.9 ? '雾杉湖' : '白石溪') : '近海'
  if (h - w < 2.8) return w > 0 ? '溪谷湿地' : '潮汐海岸'
  if (h > 152) return '寒风山脊'
  if (h > 91) return '高山针叶林'
  if (noise(x * 0.019, z * 0.019) < -0.21) return '风吹草甸'
  return h > 38 ? '杉林山麓' : '滨海疏林'
}
/** Same diagonal and one-metre grid as the close terrain mesh. */
export function walkingSurface(x: number, z: number) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = x - a,
    v = z - b
  return u + v < 1
    ? height(a, b) * (1 - u - v) + height(a + 1, b) * u + height(a, b + 1) * v
    : height(a + 1, b + 1) * (u + v - 1) + height(a + 1, b) * (1 - v) + height(a, b + 1) * (1 - u)
}
setSeed(1)
