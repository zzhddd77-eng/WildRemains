import * as T from 'three'
import { random, noise } from './land'

export const kinds = [
  'tree',
  'rock',
  'ore',
  'coal',
  'branch',
  'stone',
  'fiber',
  'berry',
  'mushroom',
  'clay',
  'fir',
  'grass',
  'far',
  'fern',
  'flower',
  'pebbles',
  'reed',
  'snag',
  'aspen',
  'pine',
  'sedges',
  'blades',
  'straw',
  'litter',
  'kelp',
  'reef',
]
const tau = Math.PI * 2
let rand = random(84327)
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
function atlas() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1024
  const ctx = cv.getContext('2d')!
  function line(x: number, y: number, u: number, v: number, w: number, l: number) {
    ctx.strokeStyle = `rgb(${l},${l},${l})`
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  for (let id = 0; id < 16; id++) {
    ctx.save()
    ctx.translate((id % 4) * 256, (id >> 2) * 256)
    ctx.beginPath()
    ctx.rect(0, 0, 256, 256)
    ctx.clip()
    if (id === 1) {
      // 冷杉枝，针簇呈羽状沿小枝排列。
      line(128, 260, 128, 32, 5, 108)
      for (let j = 0; j < 26; j++) {
        const y = 223 - j * 7.72,
          x = 128 + (j % 2 ? 1 : -1) * (49 + rand() * 65) * (0.3 + 0.0034 * y),
          h = Math.max(10, y - 26 - rand() * 38)
        line(128, y, x, h, 3, 159)
        for (let k = 0; k < 32; k++) {
          const t = rand(),
            u = 128 + (x - 128) * t,
            v = y + (h - y) * t
          line(u, v, u + rand() * 33 - 16, v - rand() * 28, 1.3 + rand() * 2.8, 123 + t * 83 + rand() * 58)
        }
      }
    } else if (id === 2 || id === 5 || id === 6 || id === 7) {
      // 宽叶、细草和野花用曲线绘制，留出簇与簇之间的负空间。
      for (let i = 0; i < (id === 2 ? 40 : 22); i++) {
        const base = 128 + (rand() - 0.5) * (id === 2 ? 137 : 52)
        const x = 5 + 246 * rand(),
          f = Math.abs((x - 128) / 128)
        const y = 15 + rand() * (id === 5 ? 62 : 112) + 78 * f
        const hue = 174 + rand() * 81 - y * 0.24
        const w = (id === 5 ? 4.1 : id === 7 ? 14 : 2.5) * (0.63 + rand() * 0.83)
        ctx.fillStyle = `rgb(${hue},${hue},${hue})`
        ctx.beginPath()
        ctx.moveTo(base - w, 258)
        ctx.quadraticCurveTo(base - w * 1.12, y - 8, x, y)
        ctx.quadraticCurveTo(base + w * 1.38, y - 3, base + w, 258)
        ctx.fill()
        if (id === 5 && i % 3 === 0) {
          for (let j = 0; j < 9; j++) line(x, y + j * 2, x + rand() * 10 - 5, y + j * 2 - 8, 2.4, 248)
        }
        if (id === 6 && rand() < 0.45) {
          ctx.fillStyle = rand() < 0.55 ? '#ffc444' : '#fffce5'
          for (let j = 0; j < 5; j++) {
            ctx.beginPath()
            ctx.ellipse(x + Math.cos(j * 1.257) * 5, y + Math.sin(j * 1.257) * 5, 6, 3.7, j * 1.257, 0, tau)
            ctx.fill()
          }
          ctx.fillStyle = '#e8a632'
          ctx.beginPath()
          ctx.arc(x, y, 3.5, 0, tau)
          ctx.fill()
        }
      }
    } else if (id === 3) {
      line(128, 256, 128, 5, 7, 76)
      for (let j = 0; j < 44; j++) {
        const y = 5 + j * 4.2,
          x = 128 + (j % 2 === 0 ? -1 : 1) * (Math.pow(y / 200, 0.71) * 105 + 3) * (0.46 + rand() * 0.59)
        line(128, y - 3, x, y + 16, 4, 134)
        for (let i = 0; i < 36; i++) {
          const t = rand(),
            u = 128 + (x - 128) * t,
            v = y - 4 + t * 19
          line(u, v, u + 22 * rand() - 11, v + rand() * 17 - 4, 2.8, 103 + rand() * 123)
        }
      }
    } else if (id === 4) {
      for (let j = 0; j < 52; j++) {
        const a = rand() * tau,
          r = rand() * 97,
          x = 128 + Math.cos(a) * r,
          y = 128 + Math.sin(a) * r
        line(128, 154, x, y, 3, 66)
        for (let k = 0; k < 25; k++) {
          const col = 120 + rand() * 92 + (130 - y) * 0.37
          ctx.fillStyle = `rgb(${col},${col},${col})`
          ctx.beginPath()
          ctx.ellipse(x + rand() * 46 - 23, y + rand() * 46 - 23, 8, 4, rand() * tau, 0, tau)
          ctx.fill()
        }
      }
    } else {
      if (id > 8) {
        ctx.restore()
        continue
      }
      const im = ctx.createImageData(256, 256)
      for (let i = 0; i < 65536; i++) {
        const x = (i % 256) / 256,
          y = (i >> 8) / 256
        const striation = noise(x * 36 + noise(x * 9, y * 8) * 0.45, y * 6)
        const n =
          id === 0
            ? 47 * striation + 33 * noise(x * 93, y * 13) - Math.max(0, striation - 0.37) * 122
            : 45 * noise(x * 10, y * 9) + 21 * noise(x * 68, y * 68)
        im.data.fill(205 + n + 72 * (rand() - 0.5), 4 * i, 4 * i + 3)
        im.data[4 * i + 3] = 255
      }
      ctx.putImageData(im, (id % 4) * 256, (id >> 2) * 256)
    }
    ctx.restore()
  }
  const t = new T.CanvasTexture(cv)
  t.anisotropy = 4
  return t
}
class Plant {
  p: number[] = []
  uv: number[] = []
  c: number[] = []
  i: number[] = []
  wind: number[] = []
  point(v: T.Vector3, k: number, x: number, y: number, color: T.Color, l = 1, w = 0) {
    this.p.push(v.x, v.y, v.z)
    this.uv.push(((k % 4) + 0.016 + x * 0.968) / 4, 1 - ((k >> 2) + 0.016 + (1 - y) * 0.968) / 4)
    this.c.push(color.r * l, color.g * l, color.b * l)
    this.wind.push(w)
    return this.wind.length - 1
  }
  panel(a: T.Vector3, b: T.Vector3, width: T.Vector3, k: number, col: T.Color, w = 0.07) {
    const j = this.point(a.clone().sub(width), k, 0, 0, col, 0.44, 0.001)
    this.point(a.clone().add(width), k, 1, 0, col, 0.51, 0.001)
    this.point(b.clone().sub(width), k, 0, 1, col, 1.33, w)
    this.point(b.clone().add(width), k, 1, 1, col, 1.14, w)
    this.i.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  stem(a: T.Vector3, b: T.Vector3, r: number, s: number, col: number, n = 6) {
    const d = b.clone().sub(a).normalize(),
      u = d
        .clone()
        .cross(vec(1, 0, 0))
        .normalize(),
      v = d.clone().cross(u)
    const c = new T.Color(col)
    for (let i = 0; i <= n; i++) {
      const t = (i * tau) / n,
        l = 0.75 + rand() * 0.48
      const delta = u.clone().multiplyScalar(Math.sin(t)).addScaledVector(v, Math.cos(t))
      const j = this.point(a.clone().addScaledVector(delta, r), 0, i / n, 0, c, l * 0.83)
      this.point(b.clone().addScaledVector(delta, s), 0, i / n, 1, c, l)
      if (i) this.i.push(j - 2, j - 1, j, j, j - 1, j + 1)
    }
  }
  rock(x: number, y: number, z: number, w: number, h: number, d: number, c: number, detail = 0) {
    const geo = new T.IcosahedronGeometry(1, detail),
      a = geo.getAttribute('position'),
      color = new T.Color(c)
    const o = rand() * 23
    for (let i = 0; i < a.count; i++) {
      const u = a.getX(i),
        v = a.getY(i),
        t = a.getZ(i)
      const f = 1 + noise(u * 3 + o, t * 4 + v * 3) * 0.145
      this.i.push(
        this.point(
          vec(x + w * f * u, y + h * f * v, z + d * f * t),
          8,
          (u + t * 0.28) * 0.45 + 0.5,
          (v + 0.3 * t) * 0.45 + 0.5,
          color,
          0.96 + v * 0.33 + rand() * 0.1
        )
      )
    }
    geo.dispose()
  }
  geometry() {
    const g = new T.BufferGeometry()
    for (const [k, a, s] of [
      ['position', this.p, 3],
      ['uv', this.uv, 2],
      ['color', this.c, 3],
      ['breeze', this.wind, 1],
    ] as const)
      g.setAttribute(k, new T.Float32BufferAttribute(a, s))
    g.setIndex(this.i)
    g.computeVertexNormals()
    const normal = g.getAttribute('normal')
    for (let i = 0; i < this.wind.length; i += 1) {
      if (this.wind[i]) {
        const x = this.p[i * 3],
          z = this.p[i * 3 + 2],
          mag = 0.43 / (0.45 + Math.sqrt(x * x + z * z))
        normal.setXYZ(i, x * mag, 0.95, z * mag)
      }
    }
    return g
  }
}
function make(k: string) {
  const p = new Plant()
  if (k === 'kelp') {
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        x = Math.cos(a),
        z = Math.sin(a),
        h = 0.63 + rand() * 0.86
      const col = new T.Color(i % 3 ? 0x6c9a65 : 0x939350)
      for (let j = 0; j < 6; j++) {
        const t = j * 0.2,
          w = 0.037 * Math.sin(t * 2.71 + 0.28) + 0.007
        const r = 0.12 + 0.14 * t + 0.07 * Math.sin(7 * t + i * 0.67)
        const l = 0.63 + 0.86 * t
        const o = p.point(
          vec(x * r + z * w, h * t - 0.14, z * r - x * w),
          8,
          0.44,
          t * 0.9,
          col,
          l,
          0.0005 + 0.14 * t
        )
        p.point(
          vec(x * r - z * w, h * t - 0.14, z * r + x * w),
          8,
          0.71,
          t * 0.9,
          col,
          l * 0.87,
          0.0005 + 0.14 * t
        )
        if (j) p.i.push(o - 2, o - 1, o, o, o - 1, o + 1)
      }
    }
  } else if (k === 'reef') {
    for (let i = 0; i < 5; i++) {
      const x = rand() - 0.5,
        z = rand() - 0.5,
        r = 0.17 + rand() * 0.21
      p.rock(x, 0.01, z, r, r * 0.81, r * 1.24, i % 2 ? 0x6b7665 : 0x887465, 0)
    }
  } else if (k === 'blades' || k === 'straw') {
    // Low ground cover in the gaps between tall tufts. Each blade has a curved tip.
    const dry = k === 'straw'
    for (let i = 0; i < 19; i++) {
      const a = i * 2.39996,
        c = Math.cos(a),
        s = Math.sin(a)
      const r = rand() * 0.55,
        h = (dry ? 0.19 : 0.145) + rand() * (dry ? 0.29 : 0.17)
      const x = r * c,
        z = r * s,
        w = 0.008 + rand() * 0.013
      const col = new T.Color(dry ? (i % 4 ? 0xc4ad65 : 0x97a35c) : i % 5 ? 0x8d9d4e : 0xb6af65)
      const bend = 0.025 + rand() * (dry ? 0.17 : 0.25),
        light = 0.82 + rand() * 0.57
      const j = p.point(vec(x + s * w, -0.095, z - c * w), 8, 0.2, 0.4, col, 0.36, 0.0004)
      p.point(vec(x - s * w, -0.095, z + c * w), 8, 0.4, 0.4, col, 0.39, 0.0004)
      p.point(
        vec(x + c * bend * 0.23 + s * w * 0.7, h * 0.58, z + s * bend * 0.23 - c * w * 0.7),
        8,
        0.24,
        0.61,
        col,
        light * 0.87,
        0.016
      )
      p.point(
        vec(x + c * bend * 0.23 - s * w * 0.7, h * 0.58, z + s * bend * 0.23 + c * w * 0.7),
        8,
        0.4,
        0.61,
        col,
        light * 0.85,
        0.016
      )
      p.point(vec(x + c * bend, h, z + s * bend), 8, 0.3, 0.91, col, light * 1.23, 0.034)
      p.i.push(j, j + 1, j + 2, j + 2, j + 1, j + 3, j + 2, j + 3, j + 4)
    }
  } else if (k === 'litter') {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996,
        c = Math.cos(a),
        s = Math.sin(a)
      const x = (rand() - 0.5) * 1.04,
        z = (rand() - 0.5) * 1.04
      const w = 0.014 + rand() * 0.036,
        l = w * (1.63 + rand() * 2)
      const col = new T.Color([0xbca367, 0x976332, 0x915338, 0xc78b3c, 0xbab468][i % 5])
      const j = p.point(vec(x - c * l, 0.015, z - s * l), 8, 0.1, 0.2, col, 0.78)
      p.point(vec(x + s * w, 0.024, z - c * w), 8, 0.4, 0.1, col, 0.85)
      p.point(vec(x + c * l, 0.015, z + s * l), 8, 0.9, 0.87, col, 1.03)
      p.point(vec(x - s * w, 0.035, z + c * w), 8, 0.2, 0.7, col, 1.06)
      p.i.push(j, j + 2, j + 1, j, j + 3, j + 2)
    }
  } else if (k === 'tree' || k === 'fir') {
    const fir = k === 'fir',
      h = fir ? 14 : 10,
      col = fir ? 0x886a55 : 0x977c5c
    const x = rand() * 0.94 - 0.47
    p.stem(vec(0, -0.55, 0), vec(x * 0.38, h * 0.45, 0), 0.34, 0.17, col, 11)
    p.stem(vec(x * 0.38, h * 0.45, 0), vec(x, h, 0), 0.18, 0.03, col, 8)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.91 + rand() * 0.32,
        r = 0.49 + rand() * 0.37
      const hinge = vec(0.32 * Math.cos(a), 0.095, 0.32 * Math.sin(a))
      p.stem(vec(0, 0.3 + rand() * 0.36, 0), hinge, 0.135, 0.11, col)
      p.stem(hinge, vec(r * Math.cos(a), -0.095, r * Math.sin(a)), 0.11, 0.035, col)
    }
    if (fir)
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.15,
          at = 1.6 + rand() * 3
        const stub = vec(0.71 * Math.cos(angle), at + 0.18, 0.71 * Math.sin(angle))
        p.stem(vec(0, at, 0), stub, 0.065, 0.018, col, 4)
      }
    for (let i = 0; i < (fir ? 65 : 26); i++) {
      const t = i / (fir ? 65 : 26),
        a = i * 2.4 + rand() * 0.4,
        s = Math.sin(a),
        c = Math.cos(a)
      const r = (fir ? 3.13 : 3.45) * Math.pow(1 - t, 0.62) * (0.58 + 0.61 * rand())
      const y = fir ? 3.49 + t * 10 + 0.33 * rand() : 2.8 + t * 6
      const root = vec((x * y) / h, y, 0),
        end = vec(root.x + s * r, y + (fir ? -1.1 + rand() * 0.73 + 1.47 * t : 1.6 + rand() * 1.5), c * r)
      if (i % 2 === 0 || !fir) p.stem(root, end, 0.064 * (1 - 0.8 * t), 0.009, col, 4)
      const leaf = new T.Color(fir ? 0x638358 : 0x8b9e53).multiplyScalar(0.69 + 0.55 * t + rand() * 0.41)
      if (fir) {
        p.panel(root, end, vec(c, 0.24 - rand() * 0.48, -s).multiplyScalar(r * 0.41), 1, leaf, 0.14)
        p.panel(root, end, vec(c * 0.27, 0.95, -s * 0.27).multiplyScalar(r * 0.32), 1, leaf, 0.14)
        for (let j = 0; j < 3; j++) {
          const u = 0.23 + rand() * 0.57
          const mid = root.clone().lerp(end, u),
            bend = (j % 2 ? -1 : 1) * r * 0.22
          const tip = mid
            .clone()
            .add(vec(c * bend + s * r * 0.28, -r * (0.11 + rand() * 0.21), -s * bend + c * r * 0.28))
          p.panel(mid, tip, vec(c, 0.25, -s).multiplyScalar(r * 0.16), 1, leaf, 0.14)
        }
      } else
        for (let j = 0; j < 5; j++) {
          const mid = end.clone().add(vec(rand() - 0.5, rand() - 0.5, rand() - 0.5))
          p.panel(
            mid.clone().add(vec(0, -1.35, 0)),
            mid.clone().add(vec(0.6 * rand() - 0.3, 1.3, 0)),
            vec(Math.sin(j * 1.36) * 1.43, 0.38, Math.cos(j * 1.36) * 1.43),
            4,
            leaf,
            0.17
          )
        }
    }
  } else if (k === 'snag' || k === 'aspen' || k === 'pine') {
    const bare = k === 'snag',
      pine = k === 'pine'
    const bark = bare ? 0x918370 : pine ? 0xb18062 : 0xc9c6a9
    const base = vec(0, -0.56, 0),
      bend = vec(-0.23, 2.56, 0.04),
      crown = vec(0.35, 5.7, -0.27)
    const tip = vec(bare ? 0.46 : 0.72, bare ? 6.76 : pine ? 8.78 : 10.75, -0.25)
    p.stem(base, bend, 0.315, 0.212, bark, 10)
    p.stem(bend, crown, 0.215, 0.127, bark, 8)
    p.stem(crown, tip, 0.133, bare ? 0.101 : 0.018, bark, 7)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9
      p.stem(
        vec(-0.023, 0.26 + rand() * 0.26, 0),
        vec(0.67 * Math.cos(a), -0.15, 0.69 * Math.sin(a)),
        0.155,
        0.046,
        bark
      )
    }
    for (let j = 0; j < (bare ? 11 : 24); j++) {
      const a = j * 2.4 + 0.37 * rand(),
        cs = Math.cos(a),
        sn = Math.sin(a)
      const t = j / (bare ? 11 : 24),
        s = bare ? 1.15 : pine ? 3.46 : 1.69
      const radius = (1 - 0.56 * t) * (0.61 + rand() * 0.5) * s
      const start = t < 0.5 ? bend.clone().lerp(crown, t * 2) : crown.clone().lerp(tip, t * 2 - 1)
      const elbow = start.clone().add(vec(cs * radius * 0.52, 0.43 + rand() * 0.66, sn * radius * 0.52))
      const end = elbow
        .clone()
        .add(vec(cs * radius * 0.44, bare ? 0.065 : pine ? 0.23 : 0.82, sn * radius * 0.44))
      p.stem(start, elbow, 0.097 - 0.056 * t, 0.036, bark, 5)
      p.stem(elbow, end, 0.041, 0.012, bark, 4)
      if (bare) {
        p.stem(elbow, elbow.clone().add(vec(-0.35 * sn, 0.62, 0.35 * cs)), 0.032, 0.004, bark, 4)
        continue
      }
      const c = new T.Color(pine ? 0x718755 : 0xc7b859).multiplyScalar(0.61 + rand() * 0.46 + 0.38 * t)
      for (let n = 0; n < 5; n++) {
        const b = n * 1.81,
          x = Math.cos(b),
          z = Math.sin(b)
        const mid = end.clone().add(vec(0.43 * x, 0.26 * rand(), 0.43 * z))
        if (pine) {
          const edge = mid.clone().add(vec(x * 1.6, -0.61 + rand() * 0.5, z * 1.6))
          p.panel(mid, edge, vec(z * 0.99, 0.27, -x * 0.99), 1, c, 0.11)
          p.panel(mid, edge, vec(z * 0.16, 0.67, -x * 0.16), 1, c, 0.14)
        } else
          p.panel(
            mid.clone().add(vec(0, -1.16, 0)),
            mid.clone().add(vec(x * 0.16, 1.22, z * 0.11)),
            vec(z * 1.08, 0.37, -x * 1.08),
            4,
            c,
            0.18
          )
      }
    }
  } else if (k === 'reed' || k === 'sedges') {
    const high = k === 'reed'
    const col = new T.Color(high ? 0x899447 : 0xa5a453)
    for (let i = 0; i < (high ? 9 : 6); i++) {
      const a = i * 2.4,
        x = Math.cos(a),
        z = Math.sin(a),
        h = (0.61 + rand() * 0.58) * (high ? 1.15 : 0.68)
      p.panel(
        vec(x * 0.11, -0.17, z * 0.11),
        vec(x * 0.36, h, z * 0.36),
        vec(-z * 0.14, 0.01, x * 0.14),
        2,
        col,
        0.14
      )
      if (high && i % 3 === 0) {
        p.stem(vec(x * 0.11, -0.12, z * 0.11), vec(x * 0.25, h + 0.14, z * 0.25), 0.014, 0.007, 0x9b9659, 4)
        p.stem(vec(x * 0.24, h, z * 0.24), vec(x * 0.26, h + 0.185, z * 0.26), 0.027, 0.02, 0x92532d, 6)
      }
    }
  } else if (k === 'branch') {
    p.stem(vec(-0.54, 0.039, 0.03), vec(0.066, 0.043, 0.076), 0.044, 0.037, 0xb48b61, 8)
    p.stem(vec(0.066, 0.043, 0.076), vec(0.46, 0.025, 0.2), 0.038, 0.024, 0xb48b61, 8)
    p.stem(vec(0.017, 0.058, 0.063), vec(0.35, 0.094, -0.098), 0.021, 0.009, 0xa37d50)
    p.stem(vec(-0.32, 0.047, 0.048), vec(-0.44, 0.093, -0.086), 0.017, 0.008, 0xb48b61)
  } else if (k === 'mushroom') {
    for (let i = 0; i < 4; i++) {
      const x = rand() * 0.44 - 0.22,
        z = rand() * 0.4 - 0.2,
        h = 0.15 + rand() * 0.12
      p.stem(vec(x, -0.08, z), vec(x, h, z), 0.032, 0.016, 0xffedba)
      p.rock(x, h, z, 0.106, 0.062, 0.109, 0xc86531, 2)
    }
  } else if (k === 'far' || k === 'grass' || k === 'fiber' || k === 'berry' || k === 'fern' || k === 'flower') {
    const far = k === 'far',
      berry = k === 'berry',
      grass = k === 'grass'
    for (let i = 0; i < (far ? 3 : grass ? 3 : 7); i++) {
      const a = i * 2.4,
        c = Math.cos(a),
        s = Math.sin(a)
      const h = far
        ? 14
        : berry
          ? 0.9 + rand() * 0.26
          : grass
            ? 0.24 + rand() * 0.22
            : k === 'fiber'
              ? 0.63 + rand() * 0.33
              : 0.33 + rand() * 0.32
      const w = far ? 3.42 : berry ? 0.57 : grass ? 0.48 : 0.41
      const r = far ? 0 : berry ? 0.19 : rand() * 0.14,
        f = far ? 0 : rand() * 0.18
      const tint = far
        ? 0x58744d
        : berry
          ? 0x729244
          : k === 'fiber'
            ? 0xb2ae66
            : grass
              ? 0x97a355
              : k === 'flower'
                ? 0xd5ca65
                : 0x86a650
      p.panel(
        vec(c * r, -0.077, s * r),
        vec(c * (r + f), h, s * (r + f)),
        vec(w * s, 0, -w * c),
        far ? 3 : berry ? 4 : k === 'flower' ? 6 : k === 'fern' ? 7 : k === 'fiber' ? 5 : 2,
        new T.Color(tint).multiplyScalar(0.84 + rand() * 0.38),
        far ? 0.22 : 0.064
      )
      if (berry) {
        p.stem(vec(0, -0.15, 0), vec(0.34 * c, 0.45, 0.35 * s), 0.026, 0.014, 0x866647, 4)
        for (let j = 0; j < 4; j++)
          p.rock(
            0.43 * c + rand() * 0.14,
            0.43 + rand() * 0.29,
            0.42 * s + rand() * 0.13,
            0.046,
            0.048,
            0.047,
            0xf14927
          )
      }
    }
  } else if (k === 'pebbles') {
    for (let j = 0; j < 6; j++) {
      const r = 0.024 + rand() * 0.052
      p.rock(rand() - 0.5, 0.008, rand() - 0.5, r, r * 0.8, r * 0.84, rand() > 0.42 ? 0x8c8176 : 0x9b8b70)
    }
  } else if (k === 'stone' || k === 'clay')
    p.rock(0, 0.055, 0, 0.255, 0.149, 0.204, k === 'stone' ? 0x9e9d91 : 0xb86038, 3)
  else {
    p.rock(0, 0.19, 0, 1.01, 1.08, 0.88, k === 'rock' ? 0x87877a : 0x626369, 2)
    for (let i = 0; i < 11; i++) {
      const s = Math.sin(i * 4),
        c = Math.cos(i * 4)
      p.rock(
        0.81 * c,
        rand() * 0.8,
        0.72 * s,
        0.28,
        0.32,
        0.27,
        k === 'ore' ? 0xc27645 : k === 'coal' ? 0x484651 : 0x7b796e,
        1
      )
    }
  }
  return p.geometry()
}
export function flora() {
  rand = random(84327)
  const material = new T.MeshLambertMaterial({
    map: atlas(),
    vertexColors: true,
    alphaTest: 0.34,
    side: T.DoubleSide,
  })
  const time = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tWind = time
    shader.vertexShader =
      'varying float blade;attribute float breeze;uniform float tWind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      blade=step(.0001,breeze);
      float gust=sin(.67*tWind+dot(instanceMatrix[3].xz,vec2(.31,.17)));
      float wind=sin(tWind+position.z*1.3+instanceMatrix[3].x*.48);
      transformed.x+=breeze*(.64*wind+.55*gust);
      transformed.z+=breeze*.37*sin(.71*tWind+position.x+gust);
    `
      )
    shader.fragmentShader =
      'varying float blade;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `
      #include <normal_fragment_begin>
      // 透光薄叶两面接受天光，可见背面不会重复将朝上的法线翻转。
      normal=mix(normal,normalize(vNormal),blade);
    `
        )
        .replace(
          '#include <color_fragment>',
          `
      diffuseColor.rgb/=mix(1.,max(.48,diffuseColor.a),blade);
      #include <color_fragment>
    `
        )
  }
  return { geos: Object.fromEntries(kinds.map((k) => [k, make(k)])), material, time }
}
