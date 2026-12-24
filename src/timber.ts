/** Shared timber, fieldstone, canvas and metal atlas. Parts are baked together
 * in local coordinates, leaving one indexed mesh for each reusable design. */
import * as T from 'three'

export type Pt = [number, number, number]
export type Hull = [number, number, number, number, number, number] // center and full extents
export const WOOD = 0,
  ROCK = 1,
  METAL = 2,
  CLOTH = 3

function rng(seed: number) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}
export function constructionMaterial() {
  const rand = rng(8124),
    n = 256,
    size = n * 2,
    image = new Uint8Array(size * size * 4)
  const lut = Float32Array.from({ length: 65536 }, rand)
  const sample = (x: number, y: number) => lut[((x & 255) << 8) + (y & 255)]
  const noise = (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j
    return (
      (sample(i, j) * (1 - u) + sample(i + 1, j) * u) * (1 - v) +
      (sample(i, j + 1) * (1 - u) + sample(i + 1, j + 1) * u) * v
    )
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = x - 142,
        dy = y - 89,
        r = Math.sqrt(dx * dx * 0.22 + dy * dy)
      const g =
        y + 4 * Math.sin(x * 0.04 + y * 0.023) + 19 * Math.exp(-r * 0.043) + noise(x * 0.02, y * 0.015) * 8
      const grain =
        147 +
        noise(x * 0.012, g * 0.092) * 90 +
        noise(x * 0.05, g * 0.44) * 47 +
        rand() * 21 -
        Math.pow(Math.abs(Math.sin(g * 0.74)), 18) * 42 -
        86 * Math.exp(-r * 0.13) -
        (sample(1, Math.trunc(g)) < 0.05 && noise(x * 0.018, g * 0.2) > 0.45 ? 71 : 0)
      const fissure = Math.abs(noise(x * 0.023 + noise(x * 0.086, y * 0.086) * 0.22, y * 0.027) - 0.5)
      const mineral =
        95 +
        noise(x * 0.028, y * 0.028) * 85 +
        noise(x * 0.17, y * 0.17) * 60 +
        rand() * 38 -
        69 * Math.exp(-61 * fissure)
      const steel = 186 + noise(x * 0.045, y * 0.045) * 44 + rand() * 29 + (x % 19 === 0 ? 9 : 0)
      const fabric = 196 + noise(x * 0.04, y * 0.04) * 30 + ((x % 2) + (y % 2)) * 16 + rand() * 10
      for (let tile = 0; tile < 4; tile++) {
        let i = ((y + (tile >> 1) * n) * size + x + (tile % 2) * n) * 4
        let a = tile === 0 ? grain : tile === 1 ? mineral : tile === 2 ? steel : fabric
        image[i] = image[i + 1] = image[i + 2] = Math.min(255, Math.max(0, a))
        image[i + 3] = 255
      }
    }
  const atlas = new T.DataTexture(image, size, size)
  atlas.magFilter = T.LinearFilter
  atlas.minFilter = T.LinearMipmapLinearFilter
  atlas.generateMipmaps = true
  atlas.anisotropy = 4
  atlas.needsUpdate = true
  // Derive a normal and packed roughness/metalness map from the same grain.
  const normals = new Uint8Array(image.length),
    physical = new Uint8Array(image.length)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      const dx = image[i - 4] - image[i + 4] || 0,
        dy = image[i - 4 * size] - image[i + 4 * size] || 0
      const strength = y < n ? (x < n ? 0.52 : 1.14) : 0.28
      const len = Math.hypot(120, dx * strength, dy * strength)
      normals[i] = 127 + (127 * dx * strength) / len
      normals[i + 1] = 127 + (127 * dy * strength) / len
      normals[i + 2] = 127 + (127 * 120) / len
      normals[i + 3] = 255
      const metal = y >= n && x < n
      physical[i + 1] = (metal ? 65 : 148) + image[i] * 0.35
      physical[i + 2] = metal ? 171 : 0
      physical[i + 3] = 255
    }
  const map = (array: Uint8Array) => {
    const tex = new T.DataTexture(array, size, size)
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipmapLinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  }
  const rm = map(physical)
  return new T.MeshStandardMaterial({
    map: atlas,
    vertexColors: true,
    normalMap: map(normals),
    roughnessMap: rm,
    metalnessMap: rm,
    metalness: 1,
    roughness: 1,
  })
}

const cube = new T.BoxGeometry(),
  stone = new T.DodecahedronGeometry(0.56, 0)
const rods = new Map<number, T.CylinderGeometry>()
const axis = new T.Vector3(0, 1, 0)
const qNone = new T.Quaternion()
export class Shape {
  hulls: Hull[] = []
  rand = rng(72613)
  private pos: number[] = []
  private uv: number[] = []
  private norm: number[] = []
  private color: number[] = []
  private idx: number[] = []
  solid(...h: Hull) {
    this.hulls.push(h)
  }
  /** Two-sided, curved blade. Bake its shape and the lighter tip into the shared farm mesh. */
  blade(a: Pt, b: Pt, c: Pt, width: number, angle: number, tint: number) {
    const count = this.pos.length / 3
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const color = new T.Color(tint)
    const n = new T.Vector3()
    for (let i = 0; i <= 4; i++) {
      const t = i / 4,
        q = 1 - t,
        w = width * [0.23, 0.88, 1, 0.68, 0.025][i]
      const u = q * q * a[0] + 2 * q * t * b[0] + t * t * c[0]
      const y = q * q * a[1] + 2 * q * t * b[1] + t * t * c[1]
      const v = q * q * a[2] + 2 * q * t * b[2] + t * t * c[2]
      const tx = q * (b[0] - a[0]) + t * (c[0] - b[0]),
        ty = q * (b[1] - a[1]) + t * (c[1] - b[1])
      const tz = q * (b[2] - a[2]) + t * (c[2] - b[2])
      n.set(-dz * ty, Math.abs(dz * tx - dx * tz) + 0.023, dx * ty).normalize()
      for (const side of [-1, 1]) {
        this.pos.push(u + side * w * dx, y, v + side * w * dz)
        this.uv.push(0.74 + side * 0.02, 0.55 + 0.4 * t)
        this.norm.push(n.x, n.y, n.z)
        const ao = 0.64 + t * 0.55 + side * 0.037
        this.color.push(color.r * ao, color.g * ao, color.b * ao)
      }
      if (i) {
        const j = count + i * 2
        this.idx.push(j - 2, j - 1, j, j, j - 1, j + 1, j, j - 1, j - 2, j + 1, j - 1, j)
      }
    }
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    mat = WOOD,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const q = rx || ry || rz ? new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')) : qNone
    this.add(cube, new T.Vector3(x, y, z), new T.Vector3(w, h, d), q, tint, mat)
  }
  boulder(x: number, y: number, z: number, w: number, h: number, d: number, tint: number) {
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(this.rand() * 0.31, this.rand() * 3.14, this.rand() * 0.28)
    )
    this.add(stone, new T.Vector3(x, y, z), new T.Vector3(w, h, d), q, tint, ROCK)
  }
  rod(a: Pt, b: Pt, r: number, tint: number, mat = WOOD, sides = 7) {
    if (!rods.has(sides)) rods.set(sides, new T.CylinderGeometry(1, 1, 1, sides))
    this.span(a, b, rods.get(sides)!, r, r, tint, mat)
  }
  taper(a: Pt, b: Pt, base: number, tip: number, tint: number, mat = WOOD, sides = 7) {
    const part = new T.CylinderGeometry(tip, base, 1, sides)
    this.span(a, b, part, 1, 1, tint, mat)
    part.dispose()
  }
  beam(a: Pt, b: Pt, w: number, d: number, tint: number, mat = WOOD) {
    this.span(a, b, cube, w, d, tint, mat)
  }
  private span(a: Pt, b: Pt, part: T.BufferGeometry, w: number, d: number, tint: number, mat: number) {
    const v = new T.Vector3(...a),
      u = new T.Vector3(...b).sub(v),
      len = u.length()
    const mid = v.addScaledVector(u, 0.5),
      q = new T.Quaternion().setFromUnitVectors(axis, u.normalize())
    this.add(part, mid, new T.Vector3(w, len, d), q, tint, mat)
  }
  private add(
    geom: T.BufferGeometry,
    center: T.Vector3,
    s: T.Vector3,
    q: T.Quaternion,
    tint: number,
    tile: number
  ) {
    const { position: p, normal: n, uv } = geom.attributes,
      count = this.pos.length / 3
    const base = new T.Color(tint).multiplyScalar(0.83 + 0.26 * this.rand())
    const dir = new T.Vector3(),
      v = new T.Vector3()
    const u0 = this.rand() * 0.32,
      v0 = this.rand() * 0.4
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiply(s).applyQuaternion(q).add(center)
      dir.fromBufferAttribute(n, i)
      const tall =
        geom === cube
          ? Math.abs(dir.y) > 0.5
            ? s.z > s.x
            : Math.abs(dir.x) > 0.5
              ? s.y > s.z
              : s.y > s.x
          : geom !== stone
      dir.divide(s).normalize().applyQuaternion(q)
      this.pos.push(v.x, v.y, v.z)
      this.norm.push(dir.x, dir.y, dir.z)
      const ao = (0.74 + Math.min(1, Math.max(0, v.y) * 2) * 0.26) * (dir.y < -0.6 ? 0.73 : 1)
      this.color.push(base.r * ao, base.g * ao, base.b * ao)
      const u = uv.getX(i),
        vv = uv.getY(i)
      this.uv.push(
        ((tile & 1) + u0 + (tall ? vv : u) * 0.65 + 0.01) * 0.5,
        ((tile >> 1) + v0 + (tall ? u : vv) * 0.56 + 0.01) * 0.5
      )
    }
    if (geom.index) for (const i of geom.index.array) this.idx.push(i + count)
    else for (let i = 0; i < p.count; i++) this.idx.push(i + count)
  }
  bake() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.norm, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.color, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    return { g, hulls: this.hulls }
  }
}
