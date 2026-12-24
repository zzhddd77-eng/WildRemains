import * as T from 'three'
import { height, water, sites, walkingSurface } from './land.ts'
import { uid, type Piece } from './shared.ts'
import { Shape, constructionMaterial, ROCK } from './timber.ts'
import { plan } from './structures.ts'
const deck = (k: string) => ['foundation', 'platform', 'floor', 'roof'].includes(k)
const panel = (k: string) => ['wall', 'frame', 'window', 'door', 'fence'].includes(k)
const axes = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
]
const pi2 = Math.PI / 2
const inside = (b: T.Box3, x: number, z: number, r = 0) =>
  x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z
type Entry = { p: Piece; boxes: T.Box3[]; mesh: T.Mesh; feet?: T.Mesh; leaf?: T.Mesh }
// Indexed by query point. An entry is also placed in adjoining cells touched by the
// maximum interaction range. The extra margin covers the tower stairs and cave walls.
const cell = (v: number) => Math.floor(v / 16)
const key = (x: number, z: number) => x * 4096 + z
const empty: readonly Entry[] = []
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
function fireFX(i: number) {
  const g = new T.BufferGeometry(),
    a = new Float32Array(129 * 3)
  let seed = (i + 3) * 17
  for (let j = 0; j < a.length; j++) {
    seed = (seed * 16807) % 2147483647
    a[j] = seed / 2147483647
  }
  g.setAttribute('position', new T.BufferAttribute(a, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 }, lamp: { value: 0 }, kiln: { value: 0 }, px: { value: 570 } },
    vertexShader: `uniform float t,lamp,kiln,px; varying vec4 tint;varying float type;
   void main(){
    vec3 r=position;
    bool smoke=r.x>.82,spark=r.x<.21;
    type=smoke?1.:(spark?2.:0.);
    float f=fract(r.y+t*(smoke?.30:spark?.76:1.68)*(.73+r.z*.57));
    float y=f*(smoke?2.37:spark?1.51:.44+r.y*.29);
    float radius=smoke?.13+f*.34:spark?.17+f*.21:(1.-f)*.21;
    float a=r.z*63.+f*(r.y-.5)*4.;
    vec3 off=vec3(cos(a)*radius,y,sin(a)*radius);
    off.x+=y*y*.18+.041*sin(y*8.-t*3.2)*y;
    float size=smoke?.34+f*.69:(spark?.018:.38-.21*f);
    float alpha=smoke?.149*sin(3.14*f):(spark?.91*(1.-f):.91*pow(1.-f,.47));
    tint=smoke?vec4(.34,.31,.285,alpha):vec4(1.,1.-.79*f,.11+.46*(1.-f)*(1.-f),alpha);
    if(lamp>.5){
     off*=.22;
     size*=.34;
     if(type>0.)tint.a=0.;
     if(smoke&&r.x>.94){
      type=1.;off=vec3(0.,.109,0.);size=.66;tint=vec4(1.,.62,.19,.044);
     }
    }
    if(kiln>.5){
      if(smoke){
        off.z-=.37;
        off.y+=1.28;
        tint.a*=1.6;
      }else{
        off*=vec3(.85,.57,.61);
        size*=.79;
      }
    }
    vec4 p=modelViewMatrix*vec4(off,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(size*px*projectionMatrix[1][1]/max(.1,-p.z),1.,384.);
   }`,
    fragmentShader: `varying vec4 tint;varying float type;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      if(type<.5)p.x*=1.73-.56*p.y;
      if(type>1.5)p.x*=2.5;
      float a=max(0.,1.-dot(p,p));
      gl_FragColor=vec4(tint.rgb,tint.a*a*a);
    }`,
  })
  return new T.Points(g, mat)
}

export class Builder {
  coversPickup?: (box: T.Box3) => boolean
  private mat = constructionMaterial()
  private cache = new Map<string, ReturnType<typeof plan>>()
  private all = new Map<Piece, Entry>()
  private cells = new Map<number, Entry[]>()
  private near(x: number, z: number): readonly Entry[] {
    return this.cells.get(key(cell(x), cell(z))) ?? empty
  }
  private index(entry: Entry, remove = false) {
    const { x, z } = entry.mesh.position
    const pad = entry.p.id ? 12 : 20
    for (let i = cell(x - pad); i <= cell(x + pad); i++)
      for (let j = cell(z - pad); j <= cell(z + pad); j++) {
        const id = key(i, j)
        const list = this.cells.get(id)
        if (remove) {
          if (!list) continue
          const at = list.indexOf(entry)
          if (at >= 0) list.splice(at, 1)
          if (!list.length) this.cells.delete(id)
        } else if (list) list.push(entry)
        else this.cells.set(id, [entry])
      }
  }
  private ghostMat = new T.MeshBasicMaterial({ transparent: true, opacity: 0.52, depthWrite: false })
  readonly ghost = new T.Mesh(new T.BufferGeometry(), this.ghostMat)
  private lights = [new T.PointLight(0xffa65b, 0, 9), new T.PointLight(0xffb169, 0, 9)]
  private fires = Array.from({ length: 10 }, (_, i) => fireFX(i))
  private burning: Piece[] = []
  private ray = new T.Ray()
  private tmp = new T.Vector3()
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    private pieces: Piece[],
    private obstacle: (x: number, z: number, r: number) => boolean,
    private overlaps?: (box: T.Box3) => boolean
  ) {
    this.ghost.visible = false
    for (const fx of this.fires) fx.visible = false
    scene.add(this.ghost, ...this.lights, ...this.fires)
    for (const a of sites) {
      const y = height(a.x, a.z),
        k = a.kind
      this.refresh({ id: '', kind: k === 'radio' ? 'radioSite' : k, x: a.x, y, z: a.z, rot: 0, hp: 100 })
      for (const kind of k === 'radio' ? ['note', 'cache', 'radio'] : ['note', 'cache']) {
        const id = kind === 'radio' ? 'radio' : kind + '-' + k
        const upstairs = k === 'tower' && kind === 'note'
        if (!pieces.some((p) => p.id === id))
          pieces.push({
            id,
            kind,
            x:
              a.x +
              (k === 'radio' && kind !== 'radio'
                ? kind === 'cache'
                  ? -1.73
                  : 1.58
                : kind === 'cache'
                  ? -0.75
                  : kind === 'note'
                    ? 0.64
                    : 0),
            z:
              a.z +
              (kind === 'radio'
                ? 2
                : k === 'radio'
                  ? 1.81
                  : upstairs
                    ? -0.8
                    : k === 'tower'
                      ? -1.03
                      : k === 'camp'
                        ? 0.48
                        : 0),
            y: y + (upstairs ? 6.9 : 0),
            rot: 0,
            hp: 100,
          })
      }
    }
    for (const p of pieces) this.refresh(p)
  }
  private model(p: Piece) {
    const growth = p.growth || 0
    const crop =
      growth < 0.32
        ? 'sprout'
        : p.plant === 'grain'
          ? growth >= 1
            ? 'wheatCrop'
            : 'wheatStage'
          : growth >= 1
            ? 'crop'
            : 'greens'
    const k = p.kind === 'door' && p.open ? 'open' : p.kind === 'farm' && p.plant ? crop : p.kind
    if (!this.cache.has(k)) this.cache.set(k, plan(k))
    return this.cache.get(k)!
  }
  private hulls(p: Piece) {
    const c = Math.round(Math.cos(p.rot)),
      s = Math.round(Math.sin(p.rot))
    return this.model(p).hulls.map(([x, y, z, w, h, d]) =>
      new T.Box3().setFromCenterAndSize(
        new T.Vector3(p.x + c * x + s * z, p.y + y, p.z + c * z - s * x),
        new T.Vector3(s ? d : w, h, s ? w : d)
      )
    )
  }
  /** Variable legs bridge sloping terrain. Flat decks use the original baked models. */
  private footing(p: Piece) {
    if (!['fire', 'pot', 'furnace', 'chest', 'farm', 'bed', 'bench', 'lamp'].includes(p.kind)) return
    if (
      this.near(p.x, p.z).some(
        ({ p: q }) =>
          deck(q.kind) &&
          Math.max(Math.abs(q.x - p.x), Math.abs(q.z - p.z)) <= 1.51 &&
          Math.abs(p.y - q.y) < 0.01
      )
    )
      return
    const s = new Shape(),
      u = Math.sin(p.rot),
      v = Math.cos(p.rot)
    const depth = (x: number, z: number) => p.y - height(p.x + x * v + z * u, p.z + z * v - x * u) + 0.047
    if (p.kind === 'bench' || p.kind === 'bed') {
      for (const x of [-0.82, 0.82])
        for (const z of [-0.32, 0.32]) {
          const d = depth(x, z)
          if (d > 0.048) s.box(x, -d / 2, z, 0.138, d + 0.023, 0.138, 0x67482e)
        }
    } else if (p.kind === 'fire' || p.kind === 'pot' || p.kind === 'furnace') {
      for (let i = 0; i < 11; i++) {
        const x = 0.39 * Math.cos(i * 0.5712),
          z = 0.39 * Math.sin(i * 0.5712),
          d = depth(x, z)
        if (d > 0.08) s.boulder(x, -d * 0.54, z, 0.43, d * 1.6, 0.44, 0x645b52)
      }
      s.rod([0, -0.03, 0], [0, 0.036, 0], 0.45, 0x413931, ROCK, 13)
    } else {
      const w = p.kind === 'chest' ? 1.09 : p.kind === 'lamp' ? 0.21 : 1.78,
        h = p.kind === 'chest' ? 0.6 : w
      let d = 0
      for (const x of [-w / 2, w / 2]) for (const z of [-h / 2, h / 2]) d = Math.max(d, depth(x, z))
      if (d < 0.057) return
      s.box(0, -d / 2, 0, w, d + 0.036, h, 0x69503a)
    }
    const mesh = new T.Mesh(s.bake().g, this.mat)
    mesh.receiveShadow = mesh.castShadow = true
    return mesh
  }
  refresh(p: Piece) {
    const old = this.all.get(p)
    const moved = old && (old.mesh.position.x !== p.x || old.mesh.position.z !== p.z)
    if (moved) this.index(old, true)
    const shell = this.model(p.kind === 'door' ? { ...p, kind: 'frame' } : p).g
    const mesh = old?.mesh ?? new T.Mesh(shell, this.mat)
    mesh.geometry = shell
    mesh.position.set(p.x, p.y, p.z)
    mesh.rotation.y = p.rot
    mesh.castShadow = mesh.receiveShadow = true
    const feet = old ? old.feet : this.footing(p)
    let leaf = old?.leaf
    if (!leaf && p.kind === 'door') {
      leaf = new T.Mesh(this.model({ ...p, kind: 'leaf' }).g, this.mat)
      leaf.position.x = -0.57
      leaf.rotation.y = p.open ? -pi2 : 0
      leaf.castShadow = leaf.receiveShadow = true
      mesh.add(leaf)
    }
    if (!old) {
      this.scene.add(mesh)
      if (feet) mesh.add(feet)
    }
    if (old) {
      old.boxes = this.hulls(p)
      old.leaf = leaf
      if (moved) this.index(old)
    } else {
      const entry = { mesh, p, boxes: this.hulls(p), feet, leaf }
      this.all.set(p, entry)
      this.index(entry)
    }
  }
  add(p: Piece) {
    if (p.kind === 'door') {
      const f = this.pieces.find((q) => q.kind === 'frame' && dist(q, p) < 0.04 && Math.abs(p.y - q.y) < 0.04)
      if (f) this.remove(f)
    }
    if (!p.id) this.pieces.push(Object.assign(p, { id: uid() }))
    else if (!this.pieces.includes(p)) this.pieces.push(p)
    this.refresh(p)
  }
  remove(p: Piece) {
    const i = this.pieces.indexOf(p)
    if (i < 0) return
    this.pieces.splice(i, 1)
    const entry = this.all.get(p)
    if (entry) {
      this.index(entry, true)
      entry.feet?.geometry.dispose()
      entry.mesh.removeFromParent()
    }
    this.all.delete(p)
  }
  /** Re-evaluate load paths only on demolition. Adjacent floors can share a supported edge. */
  removable(part: Piece) {
    if (part.items?.some(Boolean)) return '请先清空箱子'
    if (part.plant) return '请先收获田里的作物'
    if (!deck(part.kind) && !panel(part.kind) && part.kind !== 'pillar') return ''
    const floors = this.pieces.filter((o) => deck(o.kind))
    const on = (t: Piece, p: Piece) =>
      Math.abs(t.y - p.y) < 0.02 && Math.max(Math.abs(t.x - p.x), Math.abs(t.z - p.z)) < 1.54
    const nextTo = (q: Piece, t: Piece) =>
      Math.abs(q.y - t.y) < 0.02 &&
      Math.abs(dist(q, t) - 3) < 0.03 &&
      Math.min(Math.abs(q.x - t.x), Math.abs(q.z - t.z)) < 0.03
    const supported = (without?: Piece) => {
      const linked = new Set(
        floors.filter((t) => t !== without && (t.kind === 'foundation' || t.kind === 'platform'))
      )
      for (const t of linked) {
        if (t.kind === 'roof') continue
        const local = this.near(t.x, t.z)
        const upright = local.some(
          ({ p: q }) =>
            q !== without && ((panel(q.kind) && q.kind !== 'fence') || q.kind === 'pillar') && on(t, q)
        )
        for (const { p: tile } of local) {
          if (!deck(tile.kind)) continue
          if (tile === without || linked.has(tile)) continue
          if (tile.kind === 'floor' && nextTo(tile, t)) linked.add(tile)
          if (upright && Math.abs(tile.y - t.y - 2.7) < 0.03 && dist(tile, t) < 0.05) linked.add(tile)
        }
      }
      return linked
    }
    const after = supported(part)
    for (const q of supported()) if (q !== part && !after.has(q)) return '此处支撑着上层，请先拆除上方构件'
    if (
      deck(part.kind) &&
      this.pieces.some(
        (o) => o !== part && !deck(o.kind) && on(part, o) && !Array.from(after).some((t) => on(t, o))
      )
    )
      return '请先移除地板上的构件与家具'
    return ''
  }
  blocked(x: number, y: number, z: number, r: number, h: number) {
    for (const { p, boxes } of this.near(x, z)) {
      if (Math.abs(p.x - x) > 12 + r || Math.abs(p.z - z) > 12 + r) continue
      for (const b of boxes)
        if (y + 0.007 < b.max.y && y + h > b.min.y + 0.007 && inside(b, x, z, r)) return true
    }
    return false
  }
  /** Only leave the boxes already intersecting the player. A different wall
   * or a closed door in the swept region still blocks local recovery. */
  canExit(p: T.Vector3Like, x: number, z: number, r: number) {
    const cx = (x + p.x) / 2,
      cz = (z + p.z) / 2
    const extent = r + Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) / 2
    for (const { boxes } of this.near(p.x, p.z))
      for (const b of boxes) {
        if (p.y + 0.03 >= b.max.y || p.y + 1.16 <= b.min.y) continue
        if (!inside(b, p.x, p.z, r) && inside(b, cx, cz, extent)) return false
      }
    return true
  }
  floor(x: number, y: number, z: number) {
    let top = walkingSurface(x, z)
    for (const { p, boxes } of this.near(x, z)) {
      if (Math.abs(p.x - x) > 12 || Math.abs(p.z - z) > 12) continue
      for (const b of boxes) if (b.max.y > top && b.max.y <= y + 0.001 && inside(b, x, z, 0.27)) top = b.max.y
    }
    return top
  }
  sheltered(x: number, y: number, z: number) {
    for (const { p, boxes } of this.near(x, z)) {
      if (p.kind === 'camp' && Math.abs(x - p.x) < 1.91 && Math.abs(z - p.z) < 2.45 && y < p.y + 2) return true
      if ((deck(p.kind) && p.hp >= 25) || !p.id)
        for (const b of boxes) if (b.min.y > y + 0.24 && inside(b, x, z)) return true
    }
    return false
  }
  /** Highest solid surface under a falling raindrop, even when the viewer is inside. */
  rainTop(x: number, z: number, y: number) {
    for (const { p, boxes } of this.near(x, z)) {
      if (Math.abs(p.x - x) > 12 || Math.abs(p.z - z) > 12) continue
      if (p.hp < 25 && deck(p.kind)) continue
      if (p.kind === 'camp' && Math.abs(x - p.x) < 2.48 && Math.abs(z - p.z) < 2.5)
        y = Math.max(y, p.y + 2.41 - Math.abs(p.x - x) * 0.96)
      for (const b of boxes) if (b.max.y > y && inside(b, x, z, 0.045)) y = b.max.y
    }
    return y
  }
  private trace(range: number) {
    const ray = this.ray,
      o = this.camera.position
    ray.origin.copy(o)
    this.camera.getWorldDirection(ray.direction)
    let hit: Piece | null = null
    const candidates = range <= 8 ? this.near(o.x, o.z) : this.all.values()
    for (const { p, boxes } of candidates) {
      if (Math.abs(p.x - o.x) > range + 10 || Math.abs(p.z - o.z) > range + 10) continue
      for (const b of boxes) {
        if (!ray.intersectBox(b, this.tmp)) continue
        const d = this.tmp.distanceTo(o)
        if (d <= range) {
          range = d
          hit = p
        }
      }
    }
    return { range, hit }
  }
  sight(range = 3.9) {
    return this.trace(range)
  }
  target() {
    const p = this.trace(3.9).hit
    return p?.id ? p : null
  }
  preview(kind: string, rot: number, canPay: boolean) {
    if (!kind) {
      this.ghost.visible = false
      return null
    }
    let { range, hit } = this.trace(5.4)
    const v = this.tmp
    let d = 0.6
    for (; d < range; d += 0.12) {
      this.ray.at(d, v)
      if (v.y <= height(v.x, v.z)) break
    }
    const o = this.camera.position
    // At an exposed edge one mouse pixel can move the hit point all the way down
    // to ground level. Capture glancing wall rays on an 18 cm rim, but never reach
    // through a closer surface or extend the normal placement distance.
    const dir = this.ray.direction
    range = Math.min(range, d)
    if (panel(kind) && kind !== 'fence' && dir.y < -0.05) {
      for (const { p: q } of this.near(o.x, o.z)) {
        if (!q.id || !deck(q.kind) || q.kind === 'roof' || q.y >= o.y) continue
        const t = (q.y - o.y) / dir.y
        if (t >= range - 0.0001) continue
        const edgeDistance = Math.max(Math.abs(o.x + dir.x * t - q.x), Math.abs(o.z + dir.z * t - q.z))
        if (edgeDistance <= 1.68) {
          range = t
          hit = null
        }
      }
    }
    this.ray.at(range, v)
    rot = Math.round(rot / pi2) * pi2
    const p: Piece = { id: '', kind, x: v.x, z: v.z, y: height(v.x, v.z), rot, hp: 100 }
    let reason = '',
      best = Infinity,
      snapped = false
    const base = kind === 'foundation' || kind === 'platform',
      edge = panel(kind),
      cap = kind === 'roof' || kind === 'floor'
    function snap(x: number, y: number, z: number, max: number, r = rot, weight = 0) {
      const a = Math.hypot(x - v.x, z - v.z)
      const score = a + Math.abs(v.y - y) * 0.35 + weight
      if (a > max || score >= best || Math.abs(y - o.y) > 4) return
      best = score
      snapped = true
      Object.assign(p, { x, y, z, rot: r })
    }
    const local = this.near(v.x, v.z)
    for (const { p: q } of local) {
      if (!q.id || dist(v, q) > 6) continue
      if (kind === 'door' && q.kind === 'frame') snap(q.x, q.y, q.z, 1.61, q.rot, -2)
      if (!deck(q.kind) || q.kind === 'roof') continue
      // If we looked down past this deck and its rim, a hit on the ground
      // or a neighbouring building must not pull the preview back upstairs.
      if (edge && kind !== 'fence' && o.y > q.y && v.y < q.y - 0.01) continue
      if (edge || kind === 'pillar' || base || cap) {
        for (let i = 0; i < 4; i++) {
          const [x, z] = axes[i]
          if (edge) snap(q.x + x * 1.5, q.y, q.z + z * 1.5, 2.16, i * pi2 + Math.round(rot / pi2) * Math.PI)
          else if (kind === 'pillar') snap(q.x + (x + z) * 1.37, q.y, q.z + (z - x) * 1.37, 2.07)
          else if ((base && q.kind !== 'roof') || kind === 'floor') snap(q.x + x * 3, q.y, q.z + z * 3, 2.24)
        }
        if (
          cap &&
          local.some(
            ({ p: a }) =>
              (panel(a.kind) || a.kind === 'pillar') &&
              a.kind !== 'fence' &&
              Math.abs(a.y - q.y) < 0.05 &&
              dist(a, q) < 2.05
          )
        ) {
          snap(q.x, q.y + 2.7, q.z, 2.5, rot, kind === 'roof' ? -3 : -0.63)
        }
      } else if (kind === 'stairs') snap(q.x, q.y, q.z, 2)
      else if (Math.max(Math.abs(v.x - q.x), Math.abs(v.z - q.z)) <= 1.51 && q.y <= o.y + 0.15)
        snap(v.x, q.y, v.z, 0.1)
    }
    if (!snapped) {
      if ((edge && kind !== 'fence') || cap || kind === 'stairs')
        reason = cap ? '先在地基边缘搭墙或立柱' : '请对准地基或木地板'
      if (hit?.kind === 'roof' && !base) reason = '屋顶上不能摆放，请改用木地板'
      if (!reason) {
        const area = new T.Box3()
        for (const box of this.hulls(p)) area.union(box)
        let high = p.y
        for (const x of [area.min.x, p.x, area.max.x])
          for (const z of [area.min.z, p.z, area.max.z]) high = Math.max(high, height(x, z))
        p.y = base ? Math.max(p.y + 0.33, high + 0.055) : high
      }
    }
    if (hit && kind === 'door' && hit.kind === 'frame')
      Object.assign(p, { x: hit.x, y: hit.y, z: hit.z, rot: hit.rot })
    const boxes = this.hulls(p)
    // 桌、床和箱子不能只靠边角悬在楼板之外。
    if (snapped && !base && !edge && !cap && kind !== 'pillar' && kind !== 'stairs') {
      const a = boxes[0]
      for (const x of [a.min.x + 0.04, a.max.x - 0.04])
        for (const z of [a.min.z + 0.04, a.max.z - 0.04]) {
          if (
            !local.some(
              ({ p: q }) =>
                deck(q.kind) &&
                q.kind !== 'roof' &&
                Math.abs(q.y - p.y) < 0.02 &&
                Math.max(Math.abs(q.x - x), Math.abs(q.z - z)) <= 1.51
            )
          )
            reason = '需要完整的底面支撑'
        }
    }
    for (const a of boxes) {
      if (inside(a, o.x, o.z, 0.265) && a.max.y > o.y - 1.51 && a.min.y < o.y + 0.1) reason = '请退后一步'
      const size = a.getSize(new T.Vector3())
      if (this.coversPickup?.(a)) reason = '请先拾取地面的物资'
      if (
        this.overlaps
          ? this.overlaps(a)
          : this.obstacle((a.min.x + a.max.x) * 0.5, (a.min.z + a.max.z) * 0.5, Math.min(size.x, size.z) * 0.42)
      )
        reason = '有树木或岩石阻挡'
      for (const { p: q, boxes: other } of this.near(p.x, p.z)) {
        if (dist(p, q) > 10) continue
        if (kind === 'door' && q.kind === 'frame' && dist(p, q) < 0.04 && Math.abs(q.y - p.y) < 0.04) continue
        const join = edge && panel(q.kind)
        const joint =
          join || kind === 'pillar' || q.kind === 'pillar' || (cap && panel(q.kind)) || (edge && deck(q.kind))
        for (const b of other) {
          const x = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
            y = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
            z = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z)
          if (Math.min(x, y, z) < 0.009) continue
          if (joint && dist(q, p) > 0.31 && (y < 0.17 || (x < 0.29 && z < 0.29))) continue
          reason = '与已有建筑重叠'
        }
      }
    }
    const area = new T.Box3()
    for (const b of boxes) area.union(b)
    for (const x of [area.min.x, p.x, area.max.x])
      for (const z of [area.min.z, p.z, area.max.z]) {
        const dh = p.y - height(x, z)
        if (p.y <= water(x, z) + 0.03 || dh < -0.086 || ((!snapped || base) && dh > (base ? 1.02 : 0.69)))
          reason = '地形不适合放置'
        if (!this.overlaps && this.obstacle(x, z, 0.14)) reason = '有树木或岩石阻挡'
      }
    if (!canPay) reason = '材料不足'
    this.ghost.geometry = this.model(p).g
    this.ghost.visible = true
    this.ghost.position.set(p.x, p.y, p.z)
    this.ghost.rotation.y = p.rot
    this.ghostMat.color.set(reason ? 0xff4631 : 0x58ff97)
    return { piece: p, ok: !reason, reason }
  }
  update(dt: number, time: number) {
    const lit = this.burning
    lit.length = 0
    for (const { p, mesh, leaf } of this.all.values()) {
      const d = dist(this.camera.position, p)
      mesh.visible = d < (p.id ? 185 : 465)
      if (p.kind === 'farm' && p.plant) mesh.geometry = this.model(p).g
      if (leaf) {
        const goal = p.open ? -pi2 : 0
        leaf.rotation.y =
          Math.abs(goal - leaf.rotation.y) < 0.001 ? goal : T.MathUtils.damp(leaf.rotation.y, goal, 16, dt)
      }
      if (d < 85 && (p.lit || (p.kind === 'furnace' && p.fuel))) lit.push(p)
    }
    const o = this.camera.position
    const d2 = (p: Piece) => (p.x - o.x) ** 2 + (p.y - o.y + 1) ** 2 + (p.z - o.z) ** 2
    lit.sort((a, b) => d2(a) - d2(b))
    for (let i = 0; i < this.fires.length; i++) {
      const fx = this.fires[i],
        light = this.lights[i],
        p = lit[i]
      fx.visible = !!p
      if (!p) {
        if (light) light.intensity = 0
        continue
      }
      const lamp = p.kind === 'lamp',
        kiln = p.kind === 'furnace',
        y = p.y + (lamp ? 1.583 : 0.173)
      const t = time + p.x * 0.131 + p.z * 0.219
      const sx = kiln ? Math.sin(p.rot) : 0,
        sz = kiln ? Math.cos(p.rot) : 0
      fx.rotation.y = kiln ? p.rot : 0
      fx.position.set(p.x + sx * 0.37, y, p.z + sz * 0.37)
      fx.material.uniforms.t.value = t
      fx.material.uniforms.lamp.value = +lamp
      fx.material.uniforms.kiln.value = +kiln
      fx.material.uniforms.px.value = typeof innerHeight === 'number' ? innerHeight * 0.57 : 510
      if (light) {
        light.position.set(p.x + 0.51 * sx, y + (lamp ? 0.105 : kiln ? 0.19 : 0.47), p.z + 0.51 * sz)
        light.intensity = lamp
          ? 5.4 + Math.sin(t * 5) * 0.17
          : kiln
            ? 4.1 + Math.sin(t * 12) * 0.36 + Math.sin(t * 19) * 0.21
            : 8.7 + Math.sin(t * 13) * 0.74 + Math.sin(t * 21) * 0.63
      }
    }
  }
  dispose() {
    for (const { mesh, feet } of this.all.values()) {
      feet?.geometry.dispose()
      mesh.removeFromParent()
    }
    this.all.clear()
    this.cells.clear()
    this.scene.remove(this.ghost, ...this.fires, ...this.lights)
    this.ghostMat.dispose()
    this.mat.map?.dispose()
    this.mat.roughnessMap?.dispose()
    this.mat.normalMap?.dispose()
    this.mat.dispose()
    for (const fx of this.fires) {
      fx.geometry.dispose()
      fx.material.dispose()
    }
    for (const m of this.cache.values()) m.g.dispose()
    this.cache.clear()
  }
}
