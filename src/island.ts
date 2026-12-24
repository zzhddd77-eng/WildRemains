import * as T from 'three'
import { height, water, noise, random, seed, reserved, smooth } from './land'
import { flora } from './flora'
import { Sky } from './sky'
import type { Env, Piece } from './shared'

export interface Resource {
  id: string
  kind: string
  x: number
  y: number
  z: number
  hp: number
}
interface Node extends Resource {
  scale: number
  angle: number
  mesh: T.InstancedMesh
  index: number
  r: number
  tiltX?: number
  tiltZ?: number
}
const starter: [string, number, number][] = [
  ['branch', -0.64, 778.3],
  ['stone', 0.7, 778],
  ['berry', 2.9, 776],
  ['fiber', -1.8, 776.8],
  ['tree', -4.8, 774.3],
  ['tree', -5.1, 781],
  ['tree', 6, 761],
  ['tree', 9.6, 754],
  ['tree', -7, 766],
  ['stone', 1.8, 774],
  ['fiber', 3.9, 771],
  ['branch', -1, 773],
  ['mushroom', -4, 776],
  ['rock', 5, 769],
  ['ore', -19, 767],
  ['coal', -24, 770],
  ['clay', 10, 779],
  ['branch', 0.2, 770],
  ['stone', -2, 771],
]
const life: Record<string, number> = { tree: 6, ore: 6, coal: 5, rock: 4 }
// Use the same reduction for the visible mesh and the collision shape.
const mineralScale = (r: Node) => (life[r.kind] && r.kind !== 'tree' ? 0.71 + (0.29 * r.hp) / life[r.kind] : 1)
const size = 48,
  obj = new T.Object3D(),
  eye = new T.Vector3()
function pose(r: Node, amount = 1, pitch = 0, roll = 0) {
  obj.position.set(r.x, r.y, r.z)
  obj.rotation.set(pitch + (r.tiltX ?? 0), r.angle, roll + (r.tiltZ ?? 0), 'ZXY')
  obj.scale.setScalar(amount * r.scale)
  obj.updateMatrix()
  r.mesh.setMatrixAt(r.index, obj.matrix)
  r.mesh.instanceMatrix.needsUpdate = true
}
type CoveredInstance = { mesh: T.InstancedMesh; index: number; pose: T.Matrix4 }
interface Chunk {
  group: T.Group
  nodes: Node[]
  level: number
  covered: CoveredInstance[]
  x0: number
  z0: number
}
export class Island {
  private sky = new Sky()
  private plants = flora()
  private chunks = new Map<string, Chunk>()
  private near: Node[] = []
  private solids: Node[] = []
  private range = 240
  private quality = 1
  private shadow = -1
  private pending: { key: string; x: number; z: number; level: number; d: number }[] = []
  private builtCount = -1
  private last = new T.Vector3(1e6, 0, 0)
  private hits = new Map<Node, { t: number; dx: number; dz: number }>()
  private bits = new T.InstancedMesh(new T.IcosahedronGeometry(0.045), new T.MeshLambertMaterial(), 60)
  private dust = Array.from({ length: 60 }, () => ({ x: 0, y: 0, z: 0, v: new T.Vector3(), t: 0 }))
  private cursor = 0
  set rainTop(value: (x: number, z: number, y: number) => number) {
    this.sky.rainTop = value
  }
  ripple(x: number, z: number, power = 1) {
    this.sky.ripple(x, z, power)
  }
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private changes: Record<string, number>,
    private buildings: Piece[] = [],
    options?: { quality: number; distance: number; shadow: number }
  ) {
    this.bits.frustumCulled = false
    this.bits.count = 0
    scene.fog = this.sky.fog
    scene.add(this.sky.group, this.bits)
    this.configure(options?.quality ?? 1, options?.distance ?? 240, options?.shadow ?? 1)
    this.refresh()
  }
  configure(quality: number, distance: number, shadow: number) {
    if (this.shadow === shadow && this.range === distance && this.quality === quality) return
    if (quality !== this.quality) this.clear()
    this.shadow = shadow
    this.pending.length = 0
    this.range = distance
    this.quality = quality
    const s = this.sky.sun
    s.castShadow = shadow > 0
    s.shadow.mapSize.setScalar(shadow === 2 ? 2048 : 1024)
    if (s.shadow.map) {
      s.shadow.map.dispose()
      s.shadow.map = null
    }
    this.last.x = 1e6
  }
  private generate(cx: number, cz: number, level: number): Chunk {
    const group = new T.Group(),
      nodes: Node[] = []
    const x0 = cx * size,
      z0 = cz * size,
      n = [48, 24, 8][level]
    const grid = new T.PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2).translate(x0 + 24, 0, z0 + 24)
    const sea = grid.clone(),
      p = grid.getAttribute('position'),
      color = new Float32Array(p.count * 3)
    const uv = grid.getAttribute('uv'),
      h = sea.getAttribute('position'),
      depth = sea.getAttribute('uv')
    const green = new T.Color(0x78864d),
      soil = new T.Color(0x856b4b),
      stone = new T.Color(0x857e73),
      sand = new T.Color(0xe0c89c)
    const c = new T.Color(),
      wet = new T.Color(0x997958)
    let hasWater = false
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = height(x, z),
        w = water(x, z)
      p.setY(i, y)
      h.setY(i, w)
      depth.setX(i, w - y)
      uv.setXY(i, x * 0.28, z * 0.28)
      if (w >= y - 0.2) hasWater = true
    }
    grid.computeVertexNormals()
    const normal = grid.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = p.getY(i),
        d = y - h.getY(i)
      const damp = noise(x * 0.058, z * 0.058),
        tuft = noise(x * 0.26, z * 0.26)
      const meadow = 1 - smooth(-0.47, 0.14, noise(x * 0.019, z * 0.019))
      c.copy(green)
        .lerp(soil, smooth(0.14, 0.82, damp + tuft * 0.23))
        .lerp(stone, Math.max(smooth(0.06, 0.36, 1 - normal.getY(i)), smooth(144, 212, y + tuft * 11)))
        .lerp(
          sand,
          1 -
            smooth(h.getY(i) > 0.1 ? 0.08 : 1.65, h.getY(i) > 0.1 ? 1.14 : 3.44, d + tuft * 0.34 + damp * 0.27)
        )
        .lerp(wet, 1 - smooth(0.2, 0.88, d))
        .multiplyScalar(0.96 + 0.19 * tuft + 0.12 * damp)
      c.r *= 1 + 0.26 * meadow
      c.g *= 1 + 0.06 * meadow
      c.b *= 1 - 0.14 * meadow
      c.toArray(color, i * 3)
    }
    grid.setAttribute('color', new T.BufferAttribute(color, 3))
    // 在区块边界附加裙边，遮住相邻网格不同采样密度造成的缝隙。
    const index = Array.from(grid.index!.array),
      edge: number[] = []
    for (let k = 0; k < n; k++) edge.push(k)
    for (let k = 0; k < n; k++) edge.push(n + k * (n + 1))
    for (let k = 0; k < n; k++) edge.push(p.count - 1 - k)
    for (let k = 0; k < n; k++) edge.push((n - k) * (n + 1))
    for (const [name, attr] of Object.entries(grid.attributes)) {
      const a = new Float32Array((p.count + edge.length) * attr.itemSize)
      a.set(attr.array)
      edge.forEach((j, i) => {
        const offset = (p.count + i) * attr.itemSize
        for (let k = 0; k < attr.itemSize; k++) a[offset + k] = a[j * attr.itemSize + k]
        if (name === 'position') a[offset + 1] -= level === 0 ? 6 : 19
      })
      grid.setAttribute(name, new T.BufferAttribute(a, attr.itemSize))
    }
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length
      index.push(edge[i], edge[j], p.count + i, edge[j], p.count + j, p.count + i)
    }
    grid.setIndex(index)
    const base = new T.Mesh(grid, this.sky.ground)
    base.receiveShadow = true
    group.add(base)
    if (hasWater) group.add(new T.Mesh(sea, this.sky.ocean))
    else sea.dispose()
    const batches: Record<string, Node[]> = {}
    // 在实际渲染的三角平面插值，细小石片和树枝贴合坡面。
    function groundPoint(x: number, z: number) {
      const u = ((x - x0) * n) / size,
        v = ((z - z0) * n) / size
      const ix = Math.max(0, Math.min(n - 1, Math.floor(u))),
        iz = Math.max(0, Math.min(n - 1, Math.floor(v)))
      const i = iz * (n + 1) + ix,
        tx = u - ix,
        tz = v - iz
      return tx + tz < 1
        ? p.getY(i) * (1 - tx - tz) + p.getY(i + 1) * tx + p.getY(i + n + 1) * tz
        : p.getY(i + n + 2) * (tx + tz - 1) + p.getY(i + 1) * (1 - tz) + p.getY(i + n + 1) * (1 - tx)
    }
    // 保留已采伐树的空间占位，避免重新加载后随机长出原本被间距规则剔除的树。
    const treeSpots: { x: number; z: number }[] = []
    const rng = random(seed ^ Math.imul(cx, 73193) ^ Math.imul(cz, 982451653))
    function add(type: string, x: number, z: number, id: string, scale: number, angle: number) {
      const y = groundPoint(x, z),
        kind = type === 'fir' || type === 'pine' || type === 'snag' || type === 'aspen' ? 'tree' : type
      const r = kind === 'tree' ? 0.27 * scale : life[kind] ? 0.92 * scale : 0
      if (type !== 'kelp' && type !== 'reef' && height(x, z) <= water(x, z) + 0.09) return
      if (kind === 'tree') treeSpots.push({ x, z })
      if (id && saved[id] === 0) return
      if (level === 2 && kind !== 'tree') return
      if (level > 0 && kind === 'tree') type = 'far'
      const node = { id, kind, x, y, z, scale, angle, hp: saved[id] ?? life[kind] ?? 1, r } as Node
      if (
        type === 'branch' ||
        type === 'pebbles' ||
        type === 'litter' ||
        type === 'blades' ||
        type === 'straw'
      ) {
        node.tiltX = Math.atan(groundPoint(x, z - 0.5) - groundPoint(x, z + 0.5))
        node.tiltZ = Math.atan(groundPoint(x + 0.5, z) - groundPoint(x - 0.5, z))
      }
      ;(batches[type] ??= []).push(node)
      if (id) nodes.push(node)
      if (level === 0 && (r > 0 || id)) {
        const rad = r > 0 ? 3 : 1
        for (let iz = Math.max(0, Math.floor(z - z0) - rad); iz <= Math.min(n, Math.ceil(z - z0) + rad); iz++)
          for (
            let ix = Math.max(0, Math.floor(x - x0) - rad);
            ix <= Math.min(n, Math.ceil(x - x0) + rad);
            ix++
          ) {
            const edgeFade = Math.min(1, ix * 0.53, iz * 0.53, (n - ix) * 0.53, (n - iz) * 0.53)
            const fac =
              1 -
              (r > 0 ? 0.47 : 0.14) *
                Math.exp(-((x - x0 - ix) ** 2 + (z - z0 - iz) ** 2) / (r > 0 ? 2 : 0.8)) *
                edgeFade
            const j = (iz * (n + 1) + ix) * 3
            for (let t = j; t < j + 3; t++) color[t] *= fac
          }
      }
    }
    const saved = this.changes
    starter.forEach(([k, x, z], i) => {
      if (x >= x0 && x < x0 + size && z >= z0 && z < z0 + size)
        add(k === 'tree' && i !== 5 ? 'fir' : k, x, z, 's' + i, 1, i * 1.19)
    })
    for (let i = 0; i < (level === 2 ? 91 : 167); i++) {
      const x = x0 + rng() * size,
        z = z0 + rng() * size,
        k = rng(),
        scale = 0.65 + rng() * 0.69,
        a = rng() * 6.28
      if (reserved(x, z, 13) || (Math.abs(x) < 10 && Math.abs(z - 775) < 11)) continue
      const y = height(x, z),
        d = y - water(x, z)
      if (d < 0.1 || Math.abs(y - height(x + 1, z)) > 0.8 || Math.abs(y - height(x, z + 1)) > 0.8) continue
      const wet = noise(x * 0.019, z * 0.019)
      let type: string
      if (i < 91) {
        if (y > 171 || d < 2.8 || k > smooth(-0.56, 0.41, wet + 0.14) * 0.84) continue
        if (treeSpots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 5)) continue
        type =
          a < 0.19
            ? 'snag'
            : a < 1.36 && y < 111
              ? 'pine'
              : a < 2.93 && y < 91
                ? 'aspen'
                : k < 0.16 && y < 73
                  ? 'tree'
                  : 'fir'
      } else if (i < 104) type = k < 0.11 ? 'coal' : k < 0.21 ? 'ore' : 'rock'
      else
        type =
          d < 1.15 && k < 0.55
            ? 'clay'
            : k < 0.22
              ? 'branch'
              : k < 0.48
                ? 'stone'
                : k < 0.69
                  ? 'fiber'
                  : k < 0.85
                    ? 'mushroom'
                    : 'berry'
      add(type, x, z, cx + ':' + cz + ':' + i, scale, a)
    }
    if (level === 0) {
      if (hasWater) {
        const currents = random(seed ^ Math.imul(cx, 21553) ^ Math.imul(cz, 9923))
        for (let i = 0; i < (this.quality ? 1080 : 380); i++) {
          const x = x0 + size * currents(),
            z = z0 + size * currents()
          const y = groundPoint(x, z),
            depth = water(x, z) - y
          if (depth < 0.82 || depth > 18 || noise(x * 0.35, z * 0.35) < -0.035) continue
          const reef = currents() < 0.32
          add(
            reef ? 'reef' : 'kelp',
            x,
            z,
            '',
            Math.min(depth * 0.55, (0.64 + currents() * 0.84) * (reef ? 1 : 0.84)),
            currents() * 6.28
          )
        }
      }
      for (let i = 0; i < [580, 1550, 2700][this.quality]; i++) {
        const x = x0 + size * rng(),
          z = z0 + size * rng(),
          d = height(x, z) - water(x, z),
          k = rng()
        if (
          d < 0.09 ||
          reserved(x, z, 6) ||
          Math.abs(height(x + 1, z) - height(x, z)) > 0.57 ||
          Math.abs(height(x, z + 1) - height(x, z)) > 0.57
        )
          continue
        const field = noise(x * 0.23, z * 0.23)
        if ((x + 0.64) ** 2 + (z - 778.3) ** 2 < 1.5 || (x - 0.7) ** 2 + (z - 778) ** 2 < 1.15) continue
        if (water(x, z) > 0 && d < 1.86) {
          if (field > 0.04) add(k < 0.38 && d < 1 ? 'reed' : 'sedges', x, z, '', 0.69 + rng() * 0.58, k * 17)
          continue
        }
        if (d < 2.55 + field * 0.49 || field < -0.64) {
          if (k < 0.18) add('pebbles', x, z, '', 0.6 + rng() * 0.61, k * 32)
          continue
        }
        const tall = 0.64 + rng() * 0.67 + field * 0.5
        const cover =
          k < 0.056
            ? 'fern'
            : k < 0.089
              ? 'flower'
              : this.quality > 0 && k < 0.54
                ? d < 4.8 || field > 0.46
                  ? 'straw'
                  : 'blades'
                : 'grass'
        add(cover, x, z, '', tall, rng() * 6.28)
      }
      // A separate random stream keeps resource placement identical across quality levels.
      if (this.quality > 0) {
        const detail = random(seed ^ Math.imul(cx, 91373) ^ Math.imul(cz, 332437))
        for (let i = 0; i < (this.quality === 1 ? 1030 : 2960); i++) {
          const x = x0 + 48 * detail(),
            z = z0 + 48 * detail(),
            y = groundPoint(x, z)
          const d = y - water(x, z)
          if (d < 2.43 || reserved(x, z, 5) || y > 154) continue
          if (
            Math.abs(groundPoint(x + 0.5, z) - groundPoint(x - 0.5, z)) > 0.44 ||
            Math.abs(groundPoint(x, z + 0.5) - groundPoint(x, z - 0.5)) > 0.44
          )
            continue
          const lush = noise(x * 0.31 + 8, z * 0.31) * 0.68 + noise(x * 0.088, z * 0.088) * 0.45
          const brush = detail()
          if (brush < 0.16 && d > 4) {
            add('litter', x, z, '', 0.56 + detail() * 0.73, detail() * 6.28)
          } else if (lush > -0.26) {
            add(
              d < 3.2 || brush < 0.29 ? 'straw' : 'blades',
              x,
              z,
              '',
              0.48 + detail() * 0.49 + lush * 0.24,
              detail() * 6.28
            )
          }
        }
      }
    }
    for (const [type, list] of Object.entries(batches)) {
      const mesh = new T.InstancedMesh(this.plants.geos[type], this.plants.material, list.length)
      mesh.userData.groundCover = !list[0].id
      mesh.castShadow = level === 0 && !!list[0].id
      mesh.receiveShadow = level === 0
      list.forEach((r, i) => {
        r.mesh = mesh
        r.index = i
        pose(r, mineralScale(r))
        mesh.setColorAt(
          i,
          c.setRGB(0.98 + 0.12 * Math.cos(r.angle), 0.94 + 0.12 * Math.sin(r.z), 0.89 + 0.15 * Math.sin(r.x))
        )
      })
      group.add(mesh)
    }
    if (level === 0) (grid.getAttribute('color') as T.BufferAttribute).array.set(color)
    this.scene.add(group)
    const chunk: Chunk = { group, nodes, level, covered: [], x0, z0 }
    this.clearGround(chunk)
    return chunk
  }
  /** Preserve original transforms, so dismantling a patio restores the undergrowth. */
  private clearGround(c: Chunk) {
    if (c.level !== 0) return
    for (const entry of c.covered) {
      entry.mesh.setMatrixAt(entry.index, entry.pose)
      entry.mesh.instanceMatrix.needsUpdate = true
    }
    c.covered.length = 0
    const patch = this.buildings.filter(
      (q) =>
        Math.abs(q.x - c.x0 - 24) < 26 &&
        Math.abs(q.z - c.z0 - 24) < 26 &&
        ['foundation', 'platform', 'floor', 'farm', 'fire', 'pot', 'furnace', 'bed', 'bench', 'chest'].includes(
          q.kind
        ) &&
        Math.abs(q.y - height(q.x, q.z)) < 1.6
    )
    if (!patch.length) return
    const hidden = new T.Matrix4().makeScale(0, 0, 0)
    for (const mesh of c.group.children) {
      if (!(mesh instanceof T.InstancedMesh) || !mesh.userData.groundCover) continue
      const data = mesh.instanceMatrix.array
      for (let i = 0; i < mesh.count; i++) {
        const x = data[i * 16 + 12],
          y = data[i * 16 + 13],
          z = data[i * 16 + 14]
        for (const q of patch) {
          if (Math.abs(q.x - x) > 1.86 || Math.abs(q.z - z) > 1.86 || Math.abs(q.y - y) > 1.56) continue
          const w =
            q.kind === 'farm'
              ? 1.08
              : q.kind === 'bed' || q.kind === 'bench'
                ? 1.07
                : q.kind === 'chest'
                  ? 0.76
                  : q.kind === 'fire' || q.kind === 'pot' || q.kind === 'furnace'
                    ? 0.74
                    : 1.72
          const d = q.kind === 'chest' ? 0.45 : q.kind === 'bed' || q.kind === 'bench' ? 0.58 : w
          const side = Math.abs(Math.sin(q.rot)) > 0.5
          if (Math.abs(q.x - x) > (side ? d : w) || Math.abs(q.z - z) > (side ? w : d)) continue
          const pose = new T.Matrix4()
          mesh.getMatrixAt(i, pose)
          c.covered.push({ mesh, index: i, pose })
          mesh.setMatrixAt(i, hidden.setPosition(x, y, z))
          mesh.instanceMatrix.needsUpdate = true
          break
        }
      }
    }
  }
  private free(chunk: Chunk) {
    this.scene.remove(chunk.group)
    for (const m of chunk.group.children) {
      if (m instanceof T.InstancedMesh) m.dispose()
      else (m as T.Mesh).geometry.dispose()
    }
    for (const r of chunk.nodes) this.hits.delete(r)
  }
  private clear() {
    this.pending.length = 0
    for (const c of this.chunks.values()) this.free(c)
    this.chunks.clear()
  }
  private refresh() {
    const p = this.camera.position,
      lim = Math.ceil(this.range / size) + 1
    const jumped = this.last.distanceToSquared(p) > 48 * 48 || !this.chunks.size
    this.pending.length = 0
    const active = new Set<string>()
    this.near.length = 0
    this.solids.length = 0
    this.last.copy(p)
    for (let dx = -lim; dx <= lim; dx++)
      for (let dz = -lim; dz <= lim; dz++) {
        const x = Math.floor(p.x / size) + dx,
          z = Math.floor(p.z / size) + dz,
          key = x + ',' + z
        const d = Math.hypot(p.x - x * size - 24, p.z - z * size - 24)
        if (d > this.range + 31) continue
        active.add(key)
        let chunk = this.chunks.get(key)
        // 滞回区防止在阈值附近来回走时不断卸载同一片树林。
        const level =
          d < 53 + this.quality * 7 + (chunk?.level === 0 ? 8 : 0)
            ? 0
            : d < 105 + (chunk?.level === 1 ? 9 : 0)
              ? 1
              : 2
        if (!chunk || chunk.level !== level) {
          if (!jumped && d > 51) {
            this.pending.push({ x, z, key, d, level })
            continue
          }
          if (chunk) this.free(chunk)
          chunk = this.generate(x, z, level)
          this.chunks.set(key, chunk)
        }
        if (d < 48)
          for (const r of chunk.nodes)
            if ((r.x - p.x) ** 2 + (r.z - p.z) ** 2 < 256) {
              this.near.push(r)
              if (r.r) this.solids.push(r)
            }
      }
    for (const [k, c] of this.chunks)
      if (!active.has(k)) {
        this.free(c)
        this.chunks.delete(k)
      }
    this.pending.sort((a, b) => b.d - a.d)
    this.sky.contact(p, this.near, this.buildings)
    this.builtCount = this.buildings.length
  }
  private stream() {
    const start = performance.now()
    // 碰撞圈已同步准备好。剩余区块按近到远分帧更新。
    while (this.pending.length) {
      const { x, z, key, level } = this.pending.pop()!
      const old = this.chunks.get(key)
      if (old) this.free(old)
      this.chunks.set(key, this.generate(x, z, level))
      if (performance.now() - start > 1.8) break
    }
  }
  intersects(box: T.Box3) {
    for (const n of this.near) {
      if (!n.r || !n.hp || n.y > box.max.y + 0.16 || n.y + (n.kind === 'tree' ? 8 : n.r * 1.68) < box.min.y)
        continue
      const x = Math.max(box.min.x - n.x, 0, n.x - box.max.x),
        z = Math.max(box.min.z - n.z, 0, n.z - box.max.z)
      if (x * x + z * z < (n.r + 0.055) ** 2) return true
    }
    return false
  }
  coveredPickup(box: T.Box3) {
    return this.near.some(
      (r) =>
        r.hp &&
        !r.r &&
        r.x > box.min.x - 0.08 &&
        r.x < box.max.x + 0.08 &&
        r.z > box.min.z - 0.08 &&
        r.z < box.max.z + 0.08 &&
        r.y + 0.42 > box.min.y &&
        r.y < box.max.y + 0.18
    )
  }
  // Rock sides and foot contact use the same rounded cap. The centre of the foot
  // can overhang the edge by its radius, so an edge landing never enters a solid.
  private topIn(nodes: Node[], x: number, z: number, radius: number, ceiling: number) {
    let top = -Infinity
    for (const n of nodes) {
      if (!n.r || !n.hp) continue
      const dx = x - n.x,
        dz = z - n.z,
        d2 = dx * dx + dz * dz
      if (d2 >= (n.r + radius) ** 2) continue
      if (n.kind === 'tree') {
        const crown = n.y + 9.2 * n.scale
        if (crown <= ceiling) top = Math.max(top, crown)
        continue
      }
      const scale = mineralScale(n)
      const r = n.r * scale
      if (d2 >= (r + radius) ** 2) continue
      const edge = Math.max(0, Math.sqrt(d2) - radius) / r
      // Solid down to the terrain. A legacy player whose feet are already inside
      // the mineral is lifted to this same surface by the normal vertical solver.
      top = Math.max(top, n.y + n.scale * scale * (1.27 - 0.55 * edge * edge))
    }
    return top
  }
  surface(x: number, z: number, radius: number, ceiling = Infinity) {
    if ((x - this.last.x) ** 2 + (z - this.last.z) ** 2 < 12 * 12 && radius < 2)
      return this.topIn(this.solids, x, z, radius, ceiling)
    const d = radius + 1.3
    let top = -Infinity
    for (let cx = Math.floor((x - d) / size); cx <= Math.floor((x + d) / size); cx++)
      for (let cz = Math.floor((z - d) / size); cz <= Math.floor((z + d) / size); cz++) {
        const chunk = this.chunks.get(cx + ',' + cz)
        if (chunk) top = Math.max(top, this.topIn(chunk.nodes, x, z, radius, ceiling))
      }
    return top
  }
  blocked(x: number, z: number, r: number, y = -Infinity) {
    return y < this.surface(x, z, r)
  }
  forage(x: number, z: number, kind: string): Resource | undefined {
    let best: Resource | undefined,
      distance = 12 * 12
    for (let cx = Math.floor((x - 12) / size); cx <= Math.floor((x + 12) / size); cx++)
      for (let cz = Math.floor((z - 12) / size); cz <= Math.floor((z + 12) / size); cz++) {
        const chunk = this.chunks.get(cx + ',' + cz)
        if (!chunk) continue
        for (const n of chunk.nodes) {
          if (
            n.hp <= 0 ||
            !(n.kind === 'berry' || n.kind === 'fiber' || (kind === 'boar' && n.kind === 'mushroom'))
          )
            continue
          const d = (n.x - x) ** 2 + (n.z - z) ** 2
          if (d < distance && !this.blocked(n.x, n.z, 0.35, n.y)) {
            best = n
            distance = d
          }
        }
      }
    return best
  }
  target(maxDistance = Infinity, animalDepth = Infinity): Resource | null {
    const p = this.camera.position,
      d = this.camera.getWorldDirection(eye)
    let best = null,
      cost = 5
    for (const r of this.near) {
      if (!r.hp) continue
      const x = r.x - p.x,
        z = r.z - p.z,
        dist = x * d.x + z * d.z
      const y =
        r.y -
        p.y +
        (r.kind === 'tree'
          ? Math.min(4, Math.max(0.2, p.y - r.y + dist * d.y))
          : r.r
            ? 0.58
            : ['fiber', 'berry'].includes(r.kind)
              ? 0.44
              : 0.13)
      const t = dist + y * d.y,
        off = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)),
        allowed = (r.r || 0.36) + 0.14
      // An axe swing aimed at an animal must not harvest the grass at its feet
      // or a resource behind it. A trunk or mineral in front still blocks it.
      if (animalDepth < Infinity && (!r.r || t >= animalDepth)) continue
      if (
        t > 0 &&
        t < 3.6 + r.r &&
        t < maxDistance + r.r * 0.36 &&
        off < allowed &&
        off / allowed + 0.13 * t < cost
      ) {
        cost = off / allowed + 0.13 * t
        best = r
      }
    }
    return best
  }
  hit(resource: Resource, power: number) {
    const r = resource as Node
    if (!r.hp) return false
    this.changes[r.id] = r.hp = Math.max(0, r.hp - power)
    const p = this.camera.position,
      dx = r.x - p.x,
      dz = r.z - p.z,
      len = Math.hypot(dx, dz) || 1
    if (!r.hp) this.sky.contact(p, this.near, this.buildings)
    this.hits.set(r, { dx: dx / len, dz: dz / len, t: 0 })
    if (!r.r) pose(r, 0)
    for (let i = 0; i < (r.r ? 13 : 4); i++) {
      const j = this.cursor++ % 60,
        b = this.dust[j]
      b.x = r.x - (dx / len) * r.r
      b.z = r.z - (dz / len) * r.r
      b.y = r.y + (r.kind === 'tree' ? 1 : r.r ? 0.6 : 0.18)
      b.v.set(Math.random() * 3 - 1.5, Math.random() * 2.6, Math.random() * 3 - 1.5)
      b.t = 0.45
      this.bits.setColorAt(j, new T.Color(r.kind === 'tree' ? 0xc58a58 : 0xbfb2a3))
    }
    this.bits.instanceColor!.needsUpdate = true
    return r.hp === 0
  }
  update(dt: number, e: Env) {
    if (this.builtCount !== this.buildings.length) for (const c of this.chunks.values()) this.clearGround(c)
    if (this.camera.position.distanceToSquared(this.last) > 25) this.refresh()
    else if (this.builtCount !== this.buildings.length) {
      this.sky.contact(this.camera.position, this.near, this.buildings)
      this.builtCount = this.buildings.length
    } else if (this.pending.length) this.stream()
    this.sky.update(dt, this.camera, e, this.range)
    this.plants.time.value += dt * (1.3 + e.wind * 2)
    for (const [r, a] of this.hits) {
      const t = (a.t += dt),
        fall = !r.hp && r.kind === 'tree'
      const angle = fall ? 1.53 * smooth(0, 1.6, t) : Math.sin(t * 31) * 0.066 * Math.max(0, 1 - t * 3)
      pose(r, r.hp ? mineralScale(r) : fall ? 1 - smooth(1.45, 1.96, t) : 0, angle * a.dz, -angle * a.dx)
      if (t > (fall ? 2 : 0.34)) this.hits.delete(r)
    }
    let count = 0
    for (let i = 0; i < 60; i++) {
      const b = this.dust[i]
      if (b.t <= 0) continue
      b.t -= dt
      b.v.y -= 11 * dt
      b.x += b.v.x * dt
      b.y += b.v.y * dt
      b.z += b.v.z * dt
      obj.position.set(b.x, b.y, b.z)
      obj.scale.setScalar(Math.max(0, 2 * b.t))
      obj.updateMatrix()
      this.bits.setMatrixAt(i, obj.matrix)
      count = i + 1
    }
    this.bits.count = count
    if (count) this.bits.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.clear()
    const s = this.sky
    this.scene.remove(s.group, this.bits)
    for (const g of Object.values(this.plants.geos)) g.dispose()
    this.plants.material.map?.dispose()
    this.plants.material.dispose()
    s.release()
    s.sun.shadow.dispose()
    s.ground.dispose()
    s.ocean.dispose()
    s.grain.dispose()
    for (const m of [this.bits, s.droplets, s.sky]) {
      m.geometry.dispose()
      ;(m.material as T.Material).dispose()
    }
    this.bits.dispose()
    if (this.scene.fog === s.fog) this.scene.fog = null
  }
}
