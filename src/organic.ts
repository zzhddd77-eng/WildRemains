import * as T from 'three'

export type XYZ = [number, number, number]
type Section = [number, number, number, number, number]
const tau = Math.PI * 2
const ex = new T.Vector3(1, 0, 0),
  ey = new T.Vector3(0, 1, 0),
  ez = new T.Vector3(0, 0, 1)
const col = new T.Color()

/** Assemble a continuous silhouette from profiles. All parts share a single vertex-coloured material. */
export class Forms {
  private vertices: number[] = []
  private colours: number[] = []
  private uv: number[] = []
  private indices: number[] = []
  private joints: number[] = []
  joint = 0
  private seed = 71553
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  private vertex(x: number, y: number, z: number, c: T.Color, u: number, v: number, f: number) {
    this.vertices.push(x, y, z)
    this.colours.push(c.r * f, c.g * f, c.b * f)
    this.uv.push(u, v)
    this.joints.push(this.joint, 0, 0, 0)
  }
  private shell(
    c: number,
    sections: Section[],
    a: T.Vector3,
    b: T.Vector3,
    n: number,
    rough: number,
    underside?: number
  ) {
    const top = new T.Color(c),
      bottom = new T.Color(underside ?? c)
    let at = this.vertices.length / 3
    for (let i = 0; i < sections.length; i++) {
      const [x, y, z, r, h] = sections[i]
      for (let j = 0; j < n; j++) {
        const t = (tau * j) / n,
          k = 1 + (this.random() - 0.5) * rough
        const p = Math.cos(t) * r * k,
          q = Math.sin(t) * h * k
        const u = a.x * p + b.x * q,
          v = a.y * p + b.y * q,
          w = a.z * p + b.z * q
        const ny = a.y * Math.cos(t) + b.y * Math.sin(t)
        col.copy(top).lerp(bottom, T.MathUtils.smoothstep(-ny, 0.08, 0.92))
        const dark = Math.min(1, 0.96 + 0.14 * ny) * (0.935 + 0.1 * this.random())
        this.vertex(
          x + u,
          y + v,
          z + w,
          col,
          (x + u + (z + w) * 0.71) * 2.8,
          (y + v + (z + w) * 0.37) * 2.8,
          dark
        )
        if (i > 0) {
          const j0 = at + j,
            j1 = at + ((j + 1) % n)
          this.indices.push(j0 - n, j1 - n, j0, j1 - n, j1, j0)
        }
      }
      at += n
    }
  }
  /** Sections are [x,y,z, radius along X, radius along Y] ordered from -Z to +Z. */
  profile(c: number, sections: Section[], underside?: number, n = 12, rough = 0.025) {
    this.shell(c, sections, ex, ey, n, rough, underside)
  }
  /** Sections are [x,y,z, radius along Z, radius along X] ordered from -Y to +Y. */
  vertical(c: number, sections: Section[], n = 12, rough = 0.02) {
    this.shell(c, sections, ez, ex, n, rough)
  }
  egg(
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    tilt = 0,
    n = 10,
    rough = 0.025,
    roll = 0
  ) {
    const a = ex.clone().applyAxisAngle(ez, roll)
    const b = ey.clone().applyAxisAngle(ez, roll).applyAxisAngle(ex, tilt)
    a.applyAxisAngle(ex, tilt)
    const d = ez.clone().applyAxisAngle(ex, tilt)
    const sections: Section[] = []
    const m = Math.max(4, Math.round(n * 0.56))
    for (let i = 0; i <= m; i++) {
      const t = Math.PI * (i / m - 0.5),
        co = Math.cos(t),
        si = Math.sin(t) * rz
      sections.push([x + d.x * si, y + d.y * si, z + d.z * si, rx * co, ry * co])
    }
    this.shell(c, sections, a, b, n, rough)
  }
  rod(c: number, p: XYZ, q: XYZ, r: number, s = r, n = 8, rough = 0.03) {
    const d = new T.Vector3(...q).sub(new T.Vector3(...p)).normalize()
    const a = new T.Vector3().crossVectors(d, Math.abs(d.y) > 0.94 ? ez : ey).normalize()
    const b = new T.Vector3().crossVectors(d, a)
    this.shell(
      c,
      [
        [...p, 0, 0],
        [...p, r, r],
        [...q, s, s],
        [...q, 0, 0],
      ],
      a,
      b,
      n,
      rough
    )
  }
  strand(c: number, path: XYZ[], radius: number, n = 6, detail = 12) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const tube = new T.TubeGeometry(curve, detail, radius, n)
    const v = tube.getAttribute('position'),
      i = tube.getIndex()!,
      at = this.vertices.length / 3
    col.setHex(c)
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j),
        y = v.getY(j),
        z = v.getZ(j)
      this.vertex(x, y, z, col, (x + z) * 5, (y + z) * 5, 0.8 + 0.2 * this.random())
    }
    for (let j = 0; j < i.count; j++) this.indices.push(i.getX(j) + at)
    tube.dispose()
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const g = new T.BoxGeometry(w, h, d).translate(x, y, z)
    const v = g.getAttribute('position'),
      i = g.getIndex()!,
      at = this.vertices.length / 3
    col.setHex(c)
    for (let j = 0; j < v.count; j++) {
      const px = v.getX(j),
        py = v.getY(j),
        pz = v.getZ(j)
      this.vertex(px, py, pz, col, (px + pz) * 2, (py + pz) * 2, py > y ? 1 : 0.78)
    }
    for (let j = 0; j < i.count; j++) this.indices.push(i.getX(j) + at)
    g.dispose()
  }
  get mark() {
    return this.vertices.length / 3
  }
  transform(from: number, m: T.Matrix4) {
    const v = new T.Vector3()
    for (let i = from * 3; i < this.vertices.length; i += 3)
      v.fromArray(this.vertices, i).applyMatrix4(m).toArray(this.vertices, i)
  }
  geometry(skinned = false) {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    if (skinned) {
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.joints, 4))
      const weights = new Float32Array(this.joints.length)
      for (let i = 0; i < weights.length; i += 4) weights[i] = 1
      g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

export function grainMaterial(roughness = 0.85) {
  const size = 256,
    data = new Uint8Array(size * size * 4)
  let seed = 435
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const stripe = (x * tau) / 9 + Math.sin((y * tau) / 128) * 2 + Math.sin((3 * y * tau) / 256 + x * 0.27)
      const fibre =
        13 * Math.cos(stripe) +
        8 * Math.sin((y * tau) / 8) +
        7 * Math.cos((x * tau) / 32 + (y * tau) / 128) +
        11 * Math.sin(stripe * 4)
      const v = Math.min(255, 209 + (seed >>> 24) * 0.31 - 39 + fibre)
      data.set([v, Math.max(0, v - 4), Math.max(0, v - 9), 255], (y * size + x) * 4)
    }
  }
  const map = new T.DataTexture(data, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return new T.MeshStandardMaterial({ vertexColors: true, roughness, map, bumpMap: map, bumpScale: 0.0015 })
}
