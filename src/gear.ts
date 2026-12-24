import { Forms, type XYZ } from './organic'
const twine = 0xedc88b

export function binding(f: Forms, y: number, r: number, n: number) {
  f.rod(0x5d3a25, [0, y, 0], [0, y + 0.009 * n, 0], r, r, 15)
  for (let i = 0; i < n; i++) {
    const pts: XYZ[] = []
    for (let j = 0; j <= 16; j++) {
      const a = (j * Math.PI) / 8
      pts.push([r * Math.cos(a), y + (i + j / 16) * 0.0085 + 0.003, r * Math.sin(a)])
    }
    f.strand(i % 4 ? twine : 0x9c7045, pts, 0.0043, 6, 21)
  }
}

// The turns of a cable share an axis, with small differences in tension and winding.
// Bindings and loose ends keep the coil legible even when the silhouette is only a few pixels wide.
export function coil(f: Forms, wire: boolean) {
  const color = wire ? [0xc57448, 0xb65a33, 0xe29b64, 0xa95229] : [0xb8844b, 0xd6af72, 0xd9b378, 0xc39968]
  const n = wire ? 9 : 5
  const radius = wire ? 0.0054 : 0.0083
  for (let i = 0; i < n; i++) {
    const r = 0.063 + (wire ? ((i % 3) - 1) * 0.009 : (i % 2) * 0.013) + 0.003 * Math.sin(i * 2.35)
    const x = wire ? (Math.floor(i / 3) - 1) * 0.009 : (Math.floor(i / 2) - 1) * 0.012
    const pts: XYZ[] = []
    for (let j = 0; j <= 24; j++) {
      const t = (j * Math.PI) / 12
      const a = Math.sin(t),
        b = Math.cos(t)
      pts.push([
        x + 0.0028 * Math.sin(t * 2 + i),
        0.036 + a * r * 1.1,
        b * r * (wire ? 0.97 : 0.86) + 0.004 * a,
      ])
    }
    f.strand(color[i % 4], pts, radius, 6, 34)
  }
  for (const dir of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const y = 0.036 + k * 0.006,
        z = dir * 0.063
      const pts: XYZ[] = []
      for (let j = 0; j <= 12; j++) {
        const t = (j * Math.PI) / 6
        pts.push([0.02 * Math.cos(t), y + 0.002 * Math.cos(t), z + 0.023 * Math.sin(t)])
      }
      f.strand(wire ? (k ? 0x363733 : 0x5d6052) : k ? 0x815936 : 0xb88b57, pts, 0.0039, 5, 16)
    }
  }
  if (wire) {
    f.strand(
      0xbe6e3b,
      [
        [-0.013, 0.102, 0.015],
        [-0.024, 0.081, 0.051],
        [-0.019, 0.039, 0.068],
        [-0.034, 0.033, 0.052],
        [-0.04, 0.07, 0.045],
        [-0.043, 0.097, 0.073],
      ],
      0.0041,
      6,
      23
    )
    f.rod(0xffc586, [-0.043, 0.097, 0.073], [-0.044, 0.114, 0.088], 0.003)
    f.strand(
      0xe28d50,
      [
        [0.004, 0.106, -0.019],
        [-0.011, 0.113, -0.046],
        [-0.015, 0.108, -0.073],
        [-0.022, 0.122, -0.099],
      ],
      0.0036,
      6,
      14
    )
  } else {
    f.strand(
      0xd8aa6d,
      [
        [-0.01, 0.047, 0.058],
        [-0.026, 0.035, 0.055],
        [-0.049, 0.012, 0.053],
        [-0.042, -0.056, 0.067],
      ],
      0.007,
      7,
      18
    )
    for (let i = -2; i <= 2; i++)
      f.rod(
        0xecc78e,
        [-0.042, -0.054, 0.067],
        [-0.042 + i * 0.004, -0.079, 0.068 + 0.007 * Math.cos(i * 2)],
        0.0021,
        0.0006,
        5
      )
  }
}

export function flask(f: Forms, sealed: boolean) {
  const colors = sealed ? [0x688f86, 0x496962] : [0x81a6ad, 0x4f7e81]
  f.vertical(
    colors[0],
    [
      [0, -0.066, 0, 0, 0],
      [0, -0.065, 0, 0.043, 0.031],
      [0, -0.057, 0, 0.052, 0.039],
      [0, -0.042, 0, 0.053, 0.04],
      [0, 0.079, 0, 0.061, 0.044],
      [0, 0.106, 0, 0.058, 0.043],
      [0, 0.125, 0, 0.052, 0.038],
      [0, 0.139, 0, 0.04, 0.031],
      [0, 0.148, 0, 0.024, 0.023],
      [0, 0.155, 0, 0.023, 0.022],
      [0, 0.177, 0, 0.023, 0.021],
      [0, 0.178, 0, 0, 0],
    ],
    24,
    0.011
  )
  // Rolled rims and a leather keeper wrap the body instead of floating in front of it.
  for (const [y, rz, rx, c] of [
    [-0.048, 0.054, 0.041, 0x6b4832],
    [0.012, 0.057, 0.042, 0x835f42],
    [0.094, 0.061, 0.045, 0x70462d],
  ]) {
    f.vertical(
      c,
      [
        [0, y - 0.006, 0, rz - 0.003, rx - 0.003],
        [0, y - 0.004, 0, rz + 0.001, rx + 0.001],
        [0, y + 0.005, 0, rz + 0.001, rx + 0.001],
        [0, y + 0.007, 0, rz - 0.003, rx - 0.003],
      ],
      24,
      0.006
    )
    for (let i = 0; i < 7; i++) {
      const a = 0.085 + i * 0.21
      f.rod(
        0xe2b982,
        [-(rx + 0.0015) * Math.cos(a), y + 0.001, rz * Math.sin(a)],
        [-(rx + 0.0015) * Math.cos(a + 0.119), y + 0.001, rz * Math.sin(a + 0.119)],
        0.0008,
        0.0008,
        4
      )
    }
  }
  for (const j of [-1, 1]) {
    f.strand(
      0x664430,
      [
        [0, -0.047, j * 0.052],
        [0, 0.005, j * 0.056],
        [0, 0.093, j * 0.06],
        [0, 0.123, j * 0.051],
      ],
      0.0057,
      7,
      13
    )
    f.egg(0xc89d5c, -0.004, 0.094, j * 0.06, 0.004, 0.006, 0.006)
  }
  f.rod(0xba9352, [-0.038, 0.055, 0], [-0.045, 0.055, 0], 0.022, 0.022, 18)
  f.rod(0x384f45, [-0.044, 0.055, 0], [-0.046, 0.055, 0], 0.018, 0.018, 18)
  f.egg(0xf4cf85, -0.047, 0.051, 0, 0.0019, 0.0067, 0.0065)
  f.rod(0xf4cf85, [-0.047, 0.053, 0], [-0.047, 0.067, 0], 0.006, 0.0005, 7)
  if (sealed) {
    f.rod(0x61452d, [0, 0.167, 0], [0, 0.198, 0], 0.021, 0.024, 15)
    f.rod(0xc6986a, [0, 0.194, 0], [0, 0.2, 0], 0.024, 0.022, 15)
    f.strand(
      0x90592f,
      [
        [0, 0.188, 0.022],
        [-0.003, 0.195, 0.038],
        [-0.005, 0.179, 0.05],
        [0, 0.116, 0.055],
      ],
      0.003,
      6,
      12
    )
  } else {
    f.rod(0x294b51, [0, 0.169, 0], [0, 0.179, 0], 0.024)
    f.rod(0x6accd0, [0, 0.177, 0], [0, 0.18, 0], 0.017)
  }
  binding(f, 0.15, 0.027, 3)
}

export function harvestBundle(f: Forms, id: string) {
  if (id === 'feather') {
    for (const j of [-1, 0, 1]) {
      const z = j * 0.04
      f.strand(
        0xddc59a,
        [
          [0, -0.065, j * 0.005],
          [0.002, 0.073, z * 0.63],
          [0.01, 0.16, z],
          [0.019, 0.24, z * 1.24],
        ],
        0.0023
      )
      for (const side of [-1, 1])
        for (let i = 0; i < 19; i++) {
          if ((i + j * 7 + side * 11) % 23 === 0) continue
          const t = i / 19,
            width = 0.019 * Math.sin(Math.PI * (t * 0.9 + 0.045)) ** 0.56
          f.egg(
            i < 4 ? 0xdac9a5 : i > 14 ? 0x835839 : i % 6 < 3 ? 0xf7ebd2 : 0xcdb494,
            0.012 * t,
            0.062 + t * 0.166,
            z * (0.56 + t * 0.73) + side * width * 0.47,
            0.0023,
            0.016,
            width * 0.25 + 0.001,
            side * 0.57,
            6,
            0.03
          )
        }
    }
  } else if (id === 'seed' || id === 'grain') {
    f.vertical(
      0xc69858,
      [
        [0, -0.067, 0, 0, 0],
        [0, -0.062, 0, 0.033, 0.039],
        [0, 0.012, 0, 0.048, 0.051],
        [0, 0.047, 0, 0.052, 0.053],
        [0, 0.07, 0, 0.038, 0.04],
        [0, 0.093, 0, 0.044, 0.045],
        [0, 0.096, 0, 0.035, 0.036],
        [0, 0.069, 0, 0, 0],
      ],
      14,
      0.1
    )
    f.rod(0x765034, [0, 0.064, 0], [0, 0.075, 0], 0.041, 0.042, 14)
    for (let i = 0; i < 35; i++) {
      const r = 0.033 * Math.sqrt(i / 35)
      f.egg(
        id === 'seed' ? (i % 3 ? 0x9b6333 : 0xd8a669) : i % 3 ? 0xe9c286 : 0xf7db99,
        r * Math.sin(i * 2.4),
        0.097 - r * 0.27,
        r * Math.cos(i * 2.4),
        0.006,
        0.008,
        0.005,
        i * 2,
        6,
        0.1
      )
    }
    f.box(0xe9d2a3, -0.051, 0.021, 0, 0.004, 0.049, 0.04)
    if (id === 'seed') {
      f.rod(0xc9612d, [-0.054, 0.007, 0], [-0.054, 0.03, 0], 0.0009, 0.008)
      for (let j = -1; j <= 1; j++) f.rod(0x547144, [-0.054, 0.031, 0], [-0.054, 0.04, 0.006 * j], 0.002)
    } else
      for (let j = 0; j < 5; j++)
        f.egg(
          0xa96926,
          -0.054,
          0.008 + j * 0.007,
          ((j % 2) - 0.5) * 0.008,
          0.002,
          0.006,
          0.003,
          ((j % 2) - 0.5) * 1.4,
          6
        )
  } else if (id === 'carrot') {
    f.vertical(
      0xe27328,
      [
        [0, -0.115, 0, 0, 0],
        [0, -0.087, 0, 0.011, 0.012],
        [0, 0.061, 0, 0.041, 0.04],
        [0, 0.089, 0, 0.041, 0.041],
        [0, 0.106, 0, 0.019, 0.018],
        [0, 0.11, 0, 0, 0],
      ],
      13,
      0.12
    )
    for (let i = 0; i < 4; i++)
      f.rod(
        0xb04e19,
        [-0.026 - i * 0.004, 0.009 + i * 0.022, -0.01],
        [-0.027 - i * 0.004, 0.013 + i * 0.022, 0.012],
        0.0018,
        0.0012,
        5
      )
  }
  if (['wheat', 'fiber', 'herb', 'carrot'].includes(id)) {
    const green = id === 'herb' || id === 'carrot'
    for (let i = 0; i < (green ? 6 : 10); i++) {
      const z = ((i % 5) - 2) * 0.021,
        x = (i > 4 ? 1 : -1) * 0.016,
        h = 0.16 + (0.082 * ((i * 7) % 9)) / 9
      const color = green ? 0x728e41 : i % 2 ? 0xc69847 : 0xe2bf74
      f.rod(color, [x * 0.5, id === 'carrot' ? 0.083 : -0.085, z * 0.29], [x, h, z], 0.0032, 0.0018, 5)
      if (id === 'wheat')
        for (let j = 0; j < 8; j++) {
          const side = j % 2 ? 1 : -1
          f.egg(
            j % 3 ? 0xdcae58 : 0xf4d47a,
            x,
            h - 0.057 + j * 0.009,
            z + 0.005 * side,
            0.004,
            0.013,
            0.005,
            side * 0.41,
            7
          )
          f.rod(
            0xe7c178,
            [x, h - 0.056 + j * 0.009, z + 0.006 * side],
            [x, h - 0.021 + j * 0.009, z + 0.013 * side],
            0.001,
            0.0004,
            4
          )
        }
      if (green)
        for (const j of [-1, 1])
          f.egg(
            i % 2 ? 0x7ca348 : 0x497632,
            x,
            h - 0.011,
            z + j * 0.012,
            0.007,
            0.035,
            0.016,
            0.52 * j,
            9,
            0.19
          )
      if (id === 'fiber')
        f.strand(
          0xc7ad78,
          [
            [x, -0.068, z * 0.29],
            [x + 0.009, 0.061, z * 0.48],
            [x - 0.008, h, z],
            [x, h + 0.011, z * 1.49],
          ],
          0.0033,
          5,
          9
        )
    }
    if (!green) binding(f, 0.055, 0.028, 3)
  }
}
