import { Shape, CLOTH, ROCK, METAL } from './timber.ts'

const oak = 0xc19061,
  dark = 0x755338,
  iron = 0x4b4945,
  linen = 0xe7d8ba,
  red = 0xb84935,
  stone = 0x8d877c,
  teal = 0x496962
const sides = [-1, 1]

/** The deck and its flight meet edge-to-edge, so the player can never
 * intersect the underside of the platform while climbing the last steps. */
function lookout(s: Shape) {
  const b = s.box.bind(s),
    h = s.solid.bind(s),
    beam = s.beam.bind(s)
  const H = 6.9,
    R = 1.86
  for (const t of sides)
    for (const a of sides) {
      b(t * R, H / 2, a * R, 0.24, H, 0.24, dark)
      h(t * R, H / 2, a * R, 0.29, H, 0.29)
      b(t * R, 0.27, a * R, 0.4, 0.63, 0.4, stone, ROCK)
      for (let j = 0; j < 3; j++) {
        const low = j * 2.2 + 0.18,
          high = low + 2.1
        beam([t * R, low, a * R], [t * R, high, -a * R], 0.15, 0.11, oak)
        if (a === -1) beam([t * R, low, -R], [-t * R, high, -R], 0.15, 0.115, oak)
        b(t * R, high, a * R, 0.26, 0.16, 0.265, iron, METAL)
      }
      b(t * 2.03, H + 1.18, a * 2.03, 0.162, 2.47, 0.162, dark)
      h(t * 2.03, H + 1.18, a * 2.03, 0.18, 2.47, 0.18)
      beam([t * 2.03, H + 1.52, a * 2.03], [t * 1.34, H + 2.29, a * 2.03], 0.12, 0.14, dark)
    }
  for (const t of sides) {
    h(t * R, H * 0.47, 0, 0.24, H * 0.93, R * 2)
    h(t * 2.22, H + 0.48, 0, 0.1, 0.96, 4.47)
    b(t * R, H - 0.26, 0, 0.22, 0.25, 4.7, dark)
    b(t * 1.37, H + 2.62, 0, 2.83, 0.15, 5.29, red, METAL, 0, 0, -t * 0.236)
    b(0, H + 2.31, 2.12 * t, 4.92, 0.19, 0.17, oak)
    for (let j = 0; j < 6; j++) {
      const y = H + 0.079 + j * 0.157
      b(t * 2.22, y, 0, 0.082, 0.148, 4.49, j === 5 ? 0xa63e28 : oak)
      b(0, y, -2.22, 4.46, 0.147, 0.082, j === 5 ? 0xa63e28 : oak)
      b(1.55 * t, y, 2.22, 1.26, 0.148, 0.082, j === 5 ? 0xa63e28 : oak)
    }
    h(t * 1.55, H + 0.48, 2.22, 1.26, 0.96, 0.1)
  }
  h(0, H * 0.47, -R, R * 2, H * 0.93, 0.24)
  h(0, H + 0.48, -2.22, 4.48, 0.96, 0.1)
  h(0, H - 0.095, 0, 4.72, 0.19, 4.72)
  h(0, H + 2.56, 0, 5.2, 0.52, 5.2)
  for (let i = 0; i < 22; i++) b(0, H - 0.083, -2.36 + ((i + 0.5) * 4.72) / 22, 4.72, 0.166, 0.213, oak)
  const run = 0.249,
    rise = H / 30
  for (let i = 0; i < 30; i++) {
    const y = H - rise * i,
      z = 2.36 + run * (i + 0.5)
    b(0, y - 0.058, z, 1.67, 0.116, 0.263, oak)
    h(0, y - 0.086, z, 1.61, 0.172, run)
    if (i % 5 === 0)
      for (const t of sides) {
        b(0.776 * t, y + 0.346, z, 0.085, 1.214, 0.085, dark)
        if (i > 1 && i < 26) {
          b(0.741 * t, y / 2 - 0.13, z, 0.14, y, 0.14, dark)
          h(0.741 * t, y / 2, z, 0.156, y, 0.156)
        }
      }
  }
  for (const t of sides) {
    beam([t * 0.734, H - 0.12, 2.36], [t * 0.734, -0.16, 9.85], 0.17, 0.17, dark)
    beam([t * 0.776, H + 1, 2.36], [t * 0.776, 1, 9.85], 0.082, 0.094, oak)
    for (let i = 0; i < 15; i++)
      h(0.776 * t, H + 0.27 - rise * 2 * i, 2.36 + (i * 2 + 1) * run, 0.086, 1.03, 0.498)
  }
}

function relay(s: Shape) {
  const b = s.box.bind(s),
    h = s.solid.bind(s),
    beam = s.beam.bind(s),
    rod = s.rod.bind(s)
  const r = 0.69,
    H = 22
  for (const t of sides)
    for (const a of sides) {
      h(t * r, H / 2, a * r, 0.18, H, 0.18)
      b(t * r, H / 2, a * r, 0.19, H, 0.19, red, METAL)
      for (let j = 0; j < H; j += 2) {
        const tint = j % 4 === 0 ? linen : red
        beam([r * t, j, r * a], [-r * t, j + 2, r * a], 0.079, 0.079, tint, METAL)
        beam([r * t, j, r * a], [r * t, j + 2, -r * a], 0.079, 0.079, tint, METAL)
        b(r * t, j, r * a, 0.21, 0.206, 0.216, iron, METAL)
      }
      rod([0, H, 0], [t * 5, 0.26, 5 * a], 0.024, iron, METAL)
      b(5 * t, 0.15, 5 * a, 0.4, 0.52, 0.43, stone, ROCK)
    }
  for (const y of [15, 19, 22]) {
    b(0, y, 0, 4.4, 0.19, 0.34, linen, METAL)
    for (const t of sides) {
      s.taper([t * 2, y, 0.17], [t * 2, y, 0.63], 0.19, 0.76, linen, METAL, 19)
      s.taper([t * 2, y, 0.64], [t * 2, y, 0.74], 0.71, 0.63, 0x86918d, METAL, 19)
      rod([t * 2, y, 0.74], [t * 2, y, 1.34], 0.055, iron, METAL)
    }
  }
  rod([0, 22, 0], [0, 25, 0], 0.106, red, METAL)
  b(0, 25, 0, 0.34, 0.36, 0.34, 0xff4821)
}

function cabin(s: Shape) {
  const b = s.box.bind(s),
    h = s.solid.bind(s),
    beam = s.beam.bind(s),
    rod = s.rod.bind(s)
  for (const t of sides) {
    h(t * 3, 1.35, 0, 0.22, 2.7, 5.26)
    h(t * 1.91, 1.35, 2.5, 2.24, 2.7, 0.22)
    for (let i = 0; i < 14; i++) {
      const y = 0.2 * i + 0.07
      b(t * 3, y, 0, 0.192, 0.196, 5.33, dark)
      if (t > 0) b(0, y, -2.5, 6, 0.192, 0.21, 0x755038)
      if (i < 5 || i >= 10) b(t * 1.91, y, 2.5, 2.23, 0.196, 0.19, oak)
      else for (const a of sides) b(t * 1.91 + 0.84 * a, y, 2.5, 0.55, 0.196, 0.19, oak)
    }
    for (const a of [2.96, 0.79]) b(a * t, 1.37, 2.59, 0.22, 2.88, 0.24, dark)
    for (const a of sides) {
      b(t * 1.91 + a * 0.56, 1.47, 2.565, 0.094, 1.12, 0.17, teal)
      b(t * 1.91, 1.47 + 0.51 * a, 2.565, 1.31, 0.096, 0.253, teal)
    }
    b(t * 1.91, 1.47, 2.56, 0.045, 0.99, 0.076, teal)
    b(t * 1.91, 1.48, 2.56, 1.1, 0.043, 0.079, teal)
    for (let i = 0; i < 6; i++) b(t * 2.69, 1.026 + i * 0.165, 2.644, 0.39, 0.15, 0.08, teal, 0, 0, 0, 0.1 * t)
    b(t * 1.68, 3.47, 0, 3.96, 0.17, 6.58, 0x754337, METAL, 0, 0, -0.46 * t)
    for (let i = -9; i <= 9; i++)
      b(t * 1.68, 3.56, i * 0.35, 3.94, 0.085, 0.04, 0xa4553d, METAL, 0, 0, -0.46 * t)
    for (let i = -3; i <= 3; i++) beam([0, 4.13, i], [3.31 * t, 2.5, i], 0.145, 0.16, dark)
    beam([0, 4.23, 3.11], [3.41 * t, 2.51, 3.11], 0.176, 0.21, dark)
    b(2.82 * t, 1.23, 4.04, 0.17, 2.53, 0.17, dark)
    h(2.82 * t, 1.23, 4.04, 0.17, 2.53, 0.17)
    beam([2.82 * t, 1.71, 4.04], [2.15 * t, 2.29, 4.04], 0.14, 0.15, dark)
    for (const y of [0.4, 0.84]) b(1.89 * t, y, 4.04, 1.83, 0.1, 0.14, dark)
    b(1.02 * t, 0.467, 4.04, 0.12, 1, 0.14, teal)
    h(1.89 * t, 0.47, 4.04, 1.93, 0.94, 0.15)
  }
  for (let i = 0; i < 8; i++)
    for (const t of sides) b(0, 2.67 + i * 0.2, 2.5 * t, 6.17 - i * 0.78, 0.21, 0.14, dark)
  h(0, 1.39, -2.5, 6, 2.78, 0.22)
  h(0, 3.42, 0, 6, 1.4, 5)
  for (let i = 0; i < 18; i++)
    b(-2.14, i * 0.275 + 0.12, -1.6, 0.69, 0.271, 0.7, i % 3 === 1 ? 0x876152 : 0x895948, ROCK)
  h(-2.14, 1.31, -1.6, 0.69, 2.62, 0.7)
  b(-2.14, 4.96, -1.6, 0.87, 0.175, 0.91, stone, ROCK)
  b(-2.14, 5.052, -1.6, 0.55, 0.016, 0.56, iron, ROCK)
  for (let i = 0; i < 16; i++) b(-2.906 + i * 0.388, 2.548, 3.49, 0.381, 0.083, 1.91, teal, 0, 0.168)
  b(0, 2.33, 4.04, 6.14, 0.16, 0.167, dark)
  h(0, 2.49, 3.54, 6, 0.32, 1.86)
  for (let i = 0; i < 8; i++) b(0, -0.031, 2.56 + i * 0.23, 5.87, 0.129, 0.225, oak)
  for (let i = 0; i < 23; i++) b(0, -0.027, -2.37 + i * 0.214, 5.87, 0.092, 0.211, 0x967250)
  b(0, 0.026, 0.93, 2.77, 0.017, 1.96, 0x805844, CLOTH)
  for (const a of sides)
    for (let i = 0; i < 3; i++) b(0, 0.036, 0.93 + a * (0.73 + 0.059 * i), 2.72, 0.005, 0.022, linen, CLOTH)
  b(0, 2.215, 2.62, 1.44, 0.286, 0.103, teal)
  // A simple hand-painted pine sign over the threshold.
  for (const a of sides)
    for (const x of [-0.38, 0, 0.38]) beam([x + 0.12 * a, 2.132, 2.68], [x, 2.318, 2.68], 0.03, 0.016, linen)
  for (let i = 0; i < 13; i++) {
    const y = Math.floor(i / 5),
      z = i % 5
    rod(
      [3.06, 0.12 + y * 0.201, 0.47 + 0.19 * z],
      [4.26 + s.rand() * 0.32, 0.12 + y * 0.201, 0.47 + 0.19 * z],
      0.103,
      dark
    )
  }
  h(3.74, 0.31, 0.84, 1.4, 0.62, 0.92)
  // Shelf in the rear, weathered bench and folded blankets.
  for (const x of [-0.64, 1.85]) b(x, 1.03, -2.25, 0.11, 2.14, 0.36, dark)
  for (const y of [0.22, 0.98, 1.88]) b(0.6, y, -2.2, 2.54, 0.085, 0.45, oak)
  h(0.6, 1.04, -2.23, 2.59, 2.08, 0.46)
  for (let i = 0; i < 8; i++) {
    const x = -0.44 + i * 0.256
    const top = 1.29 + s.rand() * 0.13
    s.taper([x, 1.02, -2.19], [x, top, -2.19], 0.093, 0.079, i % 2 ? teal : 0x806034)
    s.taper([x, top, -2.19], [x, top + 0.04, -2.19], 0.081, 0.028, i % 2 ? teal : 0x806034)
    rod([x, top + 0.04, -2.19], [x, top + 0.14, -2.19], 0.031, dark)
    if (i % 3) rod([x, 1.105, -2.19], [x, 1.21, -2.19], 0.093, linen, CLOTH)
  }
  for (let i = 0; i < 3; i++)
    b(1.04, 0.39 + 0.16 * i, -2.22, 1.17, 0.142, 0.364, i % 2 === 0 ? linen : teal, CLOTH)
}

function basalt(s: Shape) {
  const h = s.solid.bind(s),
    b = s.box.bind(s),
    rod = s.rod.bind(s)
  const rock = 0x6c7372
  for (const a of sides)
    for (let i = -3; i <= 3; i++) {
      s.boulder(a * 4.42, 0.95, i * 1.7, 4.51, 6.19 + s.rand(), 4.06, 0x555d5e)
      h(a * 4.13, 1.91, i * 1.7, 3.83, 3.82, 2.42)
      s.boulder(a * 2.4, 4.92, i * 1.7, 7.61, 3.97, 5.19, rock)
      for (let j = 0; j < 4; j++) {
        const x = a * (2.86 + s.rand() * 0.46),
          z = i * 1.7 + j * 0.43
        s.taper([x, -0.36, z], [x + a * 0.28, 3.68 + s.rand() * 0.56, z - 0.31], 0.74, 0.66, rock, ROCK, 6)
        const y = 0.41 + s.rand() * 0.38
        s.boulder(a * 2.14, 0.064, z, 0.63, y, 0.92, 0x5c625d)
      }
      for (let j = 0; j < 2; j++) {
        const x = a * (1.35 + s.rand() * 0.78),
          z = i * 1.7 + s.rand()
        s.taper([x, 3.9, z], [x + 0.084, 2.22 + s.rand() * 0.74, z], 0.29, 0.025, rock, ROCK, 6)
      }
    }
  h(0, 4.31, 0, 7, 3.32, 13.1)
  h(0, 1.52, -5.25, 5, 3.04, 2)
  b(0, 1.22, -4.71, 6.7, 5.32, 1.78, 0x454e50, ROCK)
  for (const a of sides)
    for (let j = 0; j < 5; j++) {
      const x = a * (1.66 + j * 0.34)
      s.taper([x, -0.38, -3.61], [x + a * 0.27, 3.87, -3.62], 0.65, 0.5, rock, ROCK, 6)
    }
  b(0, -0.044, 1.47, 4.53, 0.115, 10.88, 0x6b685d, ROCK)
  for (let j = 0; j < 180; j++) {
    const x = s.rand() * 4.4 - 2.2,
      z = s.rand() * 10.09 - 3.15
    s.boulder(
      x,
      0.018,
      z,
      0.053 + s.rand() * 0.13,
      0.024 + s.rand() * 0.047,
      0.068 + s.rand() * 0.089,
      j % 3 ? rock : 0x948476
    )
  }
  for (const a of sides) {
    for (let i = 0; i < 6; i++) {
      const x = a * (1.76 + i * 0.76),
        z = 6.04 - s.rand() * 0.71
      s.taper(
        [x, -0.47, z],
        [x + 0.15 * a, 2.91 - i * 0.31 + s.rand() * 1.29, z - 0.32],
        0.77,
        0.58,
        0x67716e,
        ROCK,
        6
      )
      s.boulder(x, 0.16, z + 0.34, 1.32, 0.54 + s.rand(), 1.53, stone)
    }
    h(a * 3.7, 1.5, 5.93, 4.74, 3, 1.38)
    for (let i = 0; i < 6; i++) s.boulder(a * (0.44 + i * 0.88), 3.91, 5.63, 2.26, 2.15, 2.45, rock)
    for (let i = 0; i < 24; i++) {
      const x = a * (1.4 + s.rand() * 0.51),
        z = -3.02 + i * 0.327
      s.boulder(
        x,
        0.036,
        z,
        0.11 + s.rand() * 0.47,
        0.09 + s.rand() * 0.16,
        0.26 + s.rand() * 0.26,
        i % 3 === 0 ? 0x9b755d : stone
      )
    }
  }
  // Survivor's tally marks and skiff on the back wall.
  b(0, 1.31, -3.54, 2.57, 2.91, 0.68, 0x454e50, ROCK)
  h(0, 1.31, -3.54, 2.57, 2.91, 0.68)
  for (let i = 0; i < 6; i++)
    rod(
      [-0.48 + i * 0.184, 1.67, -3.19],
      [-0.443 + i * 0.184, 1.99 + s.rand() * 0.07, -3.19],
      0.014,
      linen,
      ROCK
    )
  for (const t of sides) {
    rod([t * 0.34, 1.02, -3.19], [t * 0.56, 1.21, -3.19], 0.014, linen, ROCK)
    rod([0, 1.21, -3.19], [t * 0.56, 1.21, -3.19], 0.014, linen, ROCK)
    rod([0, 1.02, -3.19], [t * 0.34, 1.02, -3.19], 0.014, linen, ROCK)
  }
  rod([0, 1.21, -3.19], [0, 1.59, -3.19], 0.014, linen, ROCK)
  rod([0, 1.59, -3.19], [0.29, 1.3, -3.19], 0.014, linen, ROCK)
  rod([0, 1.3, -3.19], [0.29, 1.3, -3.19], 0.014, linen, ROCK)
}

export function landmark(k: string, s: Shape) {
  const b = s.box.bind(s),
    h = s.solid.bind(s),
    rod = s.rod.bind(s)
  if (k === 'tower') lookout(s)
  if (k === 'radioSite') relay(s)
  if (k === 'cabin') cabin(s)
  if (k === 'cave') basalt(s)
  if (k === 'camp') {
    for (const t of sides) {
      b(1.24 * t, 1.17, 0, 3.47, 0.067, 5, 0x88875c, CLOTH, 0, 0, -0.769 * t)
      h(t * 1.74, 0.85, 0, 1.48, 1.7, 5)
      for (const z of [-2.51, 2.51]) {
        rod([2.46 * t, 0, z], [0, 2.39, z], 0.049, dark)
        rod([1.24 * t, 1.17, z], [3.31 * t, 0, z * 1.21], 0.013, linen)
      }
      rod([1.11 * t, 0.14, -2.19], [1.11 * t, 0.14, 2.19], 0.14, 0x616b49, CLOTH)
    }
    rod([0, 2.38, -2.86], [0, 2.38, 2.86], 0.079, dark)
    rod([0, 2.38, -2.54], [0, 0, -2.54], 0.081, dark)
    h(0, 1.21, -2.54, 0.18, 2.42, 0.18)
  }
  if (k === 'wreck') {
    for (const t of sides)
      for (let i = 0; i < 13; i++) {
        const z = i - 6,
          x = t * (2.41 - 0.032 * z * z),
          y = 1.21 + s.rand() * 0.75
        for (let j = 0; j < y * 4; j++)
          b(
            x + 0.07 * t * j,
            j * 0.25,
            z,
            0.17,
            0.243,
            1.11,
            j === 2 ? linen : j < 3 ? red : dark,
            0,
            0,
            -0.063 * z * t,
            -t * 0.19
          )
        h(x + 0.18 * t, y / 2, z, 0.49, y, 1.06)
        b(x + 0.06 * t, y * 0.5 - 0.12, z, 0.15, y + 0.46, 0.1, iron, METAL, 0, 0, -t * 0.26)
        if (i % 2 === 1) rod([x - 0.1 * t, 0, z], [x + 0.33 * t, y + 0.28, z], 0.074, dark)
      }
    rod([0, 0, -3], [0.83, 8.5, -2], 0.176, dark)
    h(0.176, 1, -3, 0.51, 2, 0.4)
    rod([0.7, 7, -2.2], [2.47, 0.73, 4], 0.032, linen)
    b(0.82, 6.4, -2, 6.2, 0.18, 0.21, oak, 0, 0, 0, -0.099)
    for (let i = 0; i < 16; i++) {
      const x = -2.06 + i * 0.38,
        y = 6.36 - 0.1 * (x - 0.82),
        len = (i < 7 ? 2.66 - i * 0.258 : i > 10 ? (i - 9) * 0.258 : 0.16) + s.rand() * 0.34
      b(x, y - len * 0.48, -1.92, 0.389, len, 0.031, linen, CLOTH, -0.13, 0, -0.098)
    }
  }
}
