import { Shape, CLOTH, type Pt } from './timber'

/** Nine tufts per bed, all baked into one geometry shared by farms at the same stage. */
export function wheat(s: Shape, x: number, z: number, ripe: boolean) {
  const straw = ripe ? [0xecc473, 0xd8b05b, 0xb99c46, 0xdfb759] : [0x819339, 0x9ca64e, 0x769343, 0x92a646]
  const grass = ripe ? [0xb1a341, 0x95a341, 0xd5b651, 0xe3c362] : [0x607d26, 0x8fa638, 0x7c9c31, 0xb8be47]
  for (let n = 0; n < 8; n++) {
    const a = s.rand() * Math.PI * 2,
      dx = Math.cos(a),
      dz = Math.sin(a)
    const u = x + s.rand() * 0.29 - 0.145,
      v = z + s.rand() * 0.38 - 0.19
    const h = (ripe ? 0.76 : 0.43) + s.rand() * 0.24
    const lean = 0.038 + s.rand() * 0.081,
      end: Pt = [u + lean * dx, h, v + lean * dz]
    const color = straw[n % 4]
    s.rod([u, 0.185, v], end, 0.0056, color, CLOTH, 4)
    for (let i = 0; i < 3; i++) {
      const d = a + i * 2.4
      const ct = Math.cos(d),
        st = Math.sin(d)
      const start = 0.14 + 0.21 * i
      const ux = u + dx * lean * start,
        vz = v + dz * lean * start,
        y = 0.185 + (h - 0.185) * start
      const height = 0.12 + 0.14 * s.rand()
      s.blade(
        [ux, y, vz],
        [ux + 0.045 * ct, y + height, vz + 0.045 * st],
        [ux + 0.162 * ct, y + height * (0.45 + 0.62 * s.rand()), vz + 0.162 * st],
        0.016 + s.rand() * 0.007,
        d + Math.PI / 2,
        grass[(n + i) % 4]
      )
    }
    if (!ripe) continue
    // Alternating rows of kernels and overhanging awns follow the bowed head.
    const hx = dx * 0.072,
      hz = dz * 0.072
    s.rod(end, [end[0] + hx, h + 0.129, end[2] + hz], 0.005, 0xdca34d, CLOTH, 4)
    for (let k = 0; k < 9; k++) {
      const t = k / 9,
        sign = k % 2 ? -1 : 1
      const X = end[0] + t * hx,
        Y = h + t * 0.134,
        Z = end[2] + t * hz
      const r = (1 - t * 0.38) * 0.024,
        tx = dx * 0.021 - sign * r * dz,
        tz = dz * 0.021 + sign * r * dx
      const gold = [0xffda76, 0xefb54e, 0xffdf8e][(k + n) % 3]
      s.blade(
        [X, Y - 0.008, Z],
        [X + tx * 1.12, Y + 0.016, Z + tz * 1.12],
        [X + tx, Y + 0.047, Z + tz],
        0.012,
        a + sign * 0.41,
        gold
      )
      if (k > 3)
        s.blade(
          [X + tx * 0.91, Y + 0.03, Z + tz * 0.91],
          [X + tx * 1.26, Y + 0.055, Z + tz * 1.26],
          [X + tx * 1.71, Y + 0.095, Z + tz * 1.71],
          0.00145,
          a + sign * 0.5,
          0xffdc92
        )
    }
  }
}

export function carrots(s: Shape, x: number, z: number, stage: string) {
  const ripe = stage === 'crop',
    h = stage === 'sprout' ? 0.138 : ripe ? 0.39 : 0.29
  const start = ripe ? 0.282 : 0.19
  if (ripe) {
    s.taper([x, 0.168, z], [x, 0.263, z], 0.078, 0.086, 0xe98126, CLOTH, 10)
    s.taper([x, 0.262, z], [x, 0.298, z], 0.086, 0.043, 0xf59638, CLOTH, 10)
  }
  const green = [0x749730, 0x519142, 0x8aaa33, 0x698d28]
  for (let k = 0; k < 8; k++) {
    const d = k * 2.4 + s.rand() * 0.25,
      dx = Math.cos(d),
      dz = Math.sin(d)
    const y = h * (0.67 + 0.38 * s.rand()),
      r = h * (0.31 + 0.37 * s.rand()),
      c = green[k % 4]
    s.rod([x, start, z], [x + dx * r, start + y, z + dz * r], 0.0041, c, CLOTH, 4)
    for (let i = 0; i < 5; i++) {
      const t = 0.25 + 0.13 * i,
        sign = i % 2 ? 1 : -1,
        f = r * (1 - t) * 0.58
      const a: Pt = [x + r * t * dx, start + t * y, z + r * t * dz]
      s.blade(
        a,
        [a[0] + dx * f * 0.47, a[1] + h * 0.15, a[2] + dz * f * 0.47],
        [a[0] + dx * r * 0.22 - sign * dz * f, a[1] + h * 0.19, a[2] + dz * r * 0.22 + sign * dx * f],
        h * 0.058,
        d + sign * 0.32,
        green[(k + i) % 4]
      )
    }
  }
}
