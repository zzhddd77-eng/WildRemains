import { wheat, carrots } from './crops'
import { landmark } from './landmarks.ts'
import { Shape, METAL as M, ROCK as R, CLOTH as C } from './timber.ts'
const oak = 0xc19061,
  dark = 0x755338,
  iron = 0x837b6f,
  linen = 0xe7ce9e,
  red = 0xae4e33,
  stone = 0x8d877c,
  brass = 0xffc774
const sides = [-1, 1]
export function plan(k: string) {
  const s = new Shape(),
    b = s.box.bind(s),
    h = s.solid.bind(s),
    rod = s.rod.bind(s),
    beam = s.beam.bind(s)
  switch (k) {
    case 'roof': {
      // 脊线沿本地 Z 轴，盖板、封檐、山墙和屋脊瓦烘到同一网格中。
      // 采用分段碰撞面，站到屋顶或从下方搭建时均沿用这一高度。
      h(0, -0.081, 0, 3, 0.162, 3)
      for (let i = 0; i < 14; i++) b(0, -0.042, ((i - 6.5) * 3) / 14, 2.998, 0.09, 0.211, 0x856044)
      for (const t of sides) {
        b(1.419 * t, -0.117, 0, 0.164, 0.143, 3, dark)
        b(0, -0.116, 1.414 * t, 3, 0.141, 0.168, dark)
        for (let i = 0; i < 7; i++) {
          const x = ((i + 0.5) * 1.5) / 7,
            H = (1.5 - x) * 0.62 + 0.035
          h(x * t, H * 0.5, 0, 1.5 / 7, H, 2.96)
          const v = i * 0.122 + 0.058
          b(0, v, t * 1.456, 2 * (1.467 - v / 0.62), 0.12, 0.087, 0x97714b)
        }
        b(0, 0.412, 1.5 * t, 0.11, 0.86, 0.071, 0x5f412e)
        for (const a of sides) {
          beam([t * 0.03, 0.81, 1.5 * a], [t * 1.41, -0.044, 1.5 * a], 0.1, 0.11, 0x5a3822)
          beam([t * 0.01, 0.852, 1.571 * a], [t * 1.646, -0.147, 1.571 * a], 0.112, 0.096, 0x644127)
          b(t * 1.4, -0.129, 1.573 * a, 0.086, 0.083, 0.127, 0x79512f)
          rod([t * 1.443, -0.034, 1.607 * a], [t * 1.443, -0.034, 1.631 * a], 0.024, iron, M)
        }
        b(1.591 * t, -0.108, 0, 0.092, 0.119, 3.218, 0x765037)
        b(0.81 * t, 0.379, 0, 1.926, 0.075, 3.112, 0x4a3731, 0, 0, 0, -t * 0.554)
        for (let i = 0; i < 8; i++) {
          const x = (i + 0.51) * 0.207
          for (let j = 0; j < 12; j++) {
            const z = (j - 5.5) * 0.268
            b(
              t * (x + 0.016 * s.rand()),
              0.967 - x * 0.613,
              z,
              0.295,
              0.035 + s.rand() * 0.028,
              0.263,
              [0x49504d, 0x66584a, 0x555753, 0x645f52, 0x6c5d51][Math.floor(s.rand() * 5)],
              0,
              0,
              0,
              -0.5 * t
            )
          }
        }
      }
      for (let j = 0; j < 13; j++)
        rod([0, 0.967, j * 0.25 - 1.633], [0, 0.967, j * 0.25 - 1.34], 0.083, 0x8f6440, 0, 8)
      break
    }
    case 'foundation':
    case 'platform':
    case 'floor': {
      const base = k === 'foundation' || k === 'platform'
      h(0, base ? -0.51 : -0.08, 0, 3, base ? 1.02 : 0.16, 3)
      for (let i = 0; i < 14; i++) b(0, -0.038, (i * 3) / 14 - 1.393, 2.997, 0.076, 0.21, oak)
      for (const t of sides) {
        b(t * 1.39, -0.125, 0, 0.17, 0.15, 3, dark)
        b(0, -0.125, t * 1.4, 2.64, 0.15, 0.16, dark)
        if (base)
          for (const a of sides) {
            rod([1.3 * t, -1.1, 1.3 * a], [1.3 * t, -0.12, 1.3 * a], 0.15, dark)
            beam([1.3 * t, -0.7, 1.3 * a], [0.76 * t, -0.17, 1.3 * a], 0.115, 0.12, oak)
          }
        if (k === 'foundation')
          for (let i = 0; i < 4; i++) {
            b(1.433 * t, -0.298 - i * 0.21, 0, 0.115, 0.202, 2.83, dark)
            b(0, -0.298 - i * 0.21, t * 1.44, 3, 0.202, 0.113, dark)
            if (i === 0)
              for (const a of sides) {
                b(1.426 * t, -0.579, a * 1.427, 0.158, 1.058, 0.158, 0x513b2a)
                for (const y of [-0.158, -0.48]) {
                  b(1.426 * t, y, a * 1.427, 0.178, 0.066, 0.178, 0x6e6358, M)
                  b(1.426 * t, y, a * 1.523, 0.024, 0.024, 0.012, brass, M)
                }
              }
          }
      }
      break
    }
    case 'wall':
    case 'window':
    case 'frame':
    case 'door':
    case 'open':
    case 'leaf': {
      const win = k === 'window',
        closed = k === 'wall',
        w = win ? 0.7 : 0.59
      if (k !== 'leaf') {
        for (const t of sides) {
          b(t * 1.424, 1.31, 0, 0.135, 2.62, 0.175, dark)
          for (const y of [0.18, 0.27, 2.33, 2.42])
            rod([t * 1.424, y, -0.096], [t * 1.424, y, 0.096], 0.016, iron, M)
          for (const y of [0.21, 2.37]) b(t * 1.424, y, 0, 0.155, 0.177, 0.184, iron, M)
          if (!closed) {
            h((1.5 + w) * 0.5 * t, 1.25, 0, 1.5 - w, 2.5, 0.18)
            b((w + 0.05) * t, 1.16, 0, 0.105, 2.32, 0.16, dark)
          }
        }
        if (closed) h(0, 1.31, 0, 3, 2.62, 0.17)
        else h(0, 2.415, 0, w * 2, 0.41, 0.17)
        if (win) {
          h(0, 0.56, 0, 1.4, 1.12, 0.18)
          b(0, 1.11, 0, 1.65, 0.09, 0.34, dark)
        }
        for (let i = 0; i < 12; i++) {
          const y = 0.11 + 0.217 * i
          if (closed || i > 9 || (win && i < 5)) b(0, y, 0, 2.83, 0.214, 0.12, oak)
          else for (const t of sides) b((1.4 + w) * 0.5 * t, y, 0, 1.4 - w, 0.214, 0.12, oak)
        }
        b(0, 2.56, 0, 2.96, 0.14, 0.18, dark)
        if (closed || win) b(0, 0.09, 0, 2.89, 0.14, 0.151, dark)
        if (win) {
          b(0, 1.67, 0, 0.057, 1.14, 0.091, dark)
          b(0, 1.775, 0, 1.41, 0.052, 0.088, dark)
          b(0, 2.165, 0, 1.48, 0.118, 0.181, dark)
        }
        if (!win && !closed) {
          b(0, 2.204, 0, 1.32, 0.088, 0.18, dark)
          for (const y of [0.245, 1.92])
            rod([-0.57, y - 0.111, 0.035], [-0.57, y + 0.111, 0.035], 0.034, brass, M)
        }
      }
      if (k === 'door' || k === 'open' || k === 'leaf') {
        const open = k === 'open'
        h(open ? -0.55 : 0, 1.075, open ? 0.57 : 0, open ? 0.1 : 1.15, 2.15, open ? 1.15 : 0.1)
        const leaf = (
          x: number,
          y: number,
          z: number,
          w: number,
          h: number,
          d: number,
          tint: number,
          m = 0,
          rz = 0
        ) =>
          b(
            k === 'leaf' ? x + 0.57 : open ? -0.57 - z : x,
            y,
            open ? 0.57 + x : z,
            w,
            h,
            d,
            tint,
            m,
            0,
            open ? -Math.PI / 2 : 0,
            rz
          )
        for (let i = 0; i < 7; i++) leaf(-0.49 + i * 0.163, 1.082, 0, 0.159, 2.16, 0.085, 0x6a7765)
        for (const y of [0.245, 1.92]) {
          leaf(0, y, 0, 1.13, 0.125, 0.127, 0x95836e, M)
          for (let i = 0; i < 5; i++) leaf(-0.483 + 0.24 * i, y, 0, 0.025, 0.025, 0.14, brass, M)
        }
        for (const t of sides) {
          leaf(0, 1.078, 0.059 * t, 1.854, 0.131, 0.032, 0x526058, 0, 1.025)
          leaf(0.448, 0.981, t * 0.056, 0.101, 0.272, 0.038, iron, M)
          leaf(0.448, 0.994, 0.091 * t, 0.046, 0.067, 0.071, brass, M)
          leaf(0.384, 0.994, 0.12 * t, 0.176, 0.043, 0.041, brass, M)
        }
      }
      break
    }
    case 'stairs':
      for (let i = 0; i < 12; i++) {
        b(0, 0.177 + 0.225 * i, 1.066 - 0.223 * i, 1.51, 0.096, 0.23, oak)
        h(0, 0.1125 * (i + 1), 1.066 - 0.223 * i, 1.51, 0.225 * (i + 1), 0.223)
      }
      for (const t of sides) beam([0.63 * t, 0, 1.18], [0.63 * t, 2.6, -1.45], 0.15, 0.2, dark)
      break
    case 'pillar':
      h(0, 1.35, 0, 0.24, 2.7, 0.24)
      rod([0, 0, 0], [0, 2.7, 0], 0.15, dark)
      break
    case 'fence':
      h(0, 0.56, 0, 3, 1.12, 0.18)
      for (const t of sides) b(1.39 * t, 0.51, 0, 0.14, 1.33, 0.14, dark)
      for (const y of [0.44, 0.94]) b(0, y, 0.064, 3, 0.16, 0.08, oak)
      break
    case 'cache':
    case 'chest': {
      const old = k === 'cache',
        plank = old ? 0x648980 : 0xb97843
      h(0, 0.34, 0, 1.12, 0.68, 0.63)
      for (let i = 0; i < 5; i++) b(0, i * 0.103 + 0.057, 0, 1.092, 0.099, 0.59, plank)
      b(0, 0.52, 0, 1.081, 0.026, 0.579, 0x291e15)
      b(0, 0.563, 0, 1.123, 0.073, 0.611, old ? 0x41594d : dark)
      for (let i = 0; i < 7; i++)
        b(0, 0.628 - 0.005 * (i - 3) ** 2, 0.086 * (i - 3), 1.11, 0.091, 0.088, plank, 0, 0.107 * (i - 3))
      for (const t of sides) {
        b(0.374 * t, 0.302, 0, 0.059, 0.621, 0.621, iron, M)
        for (let i = 0; i < 7; i++)
          b(
            0.374 * t,
            0.664 - 0.005 * (i - 3) ** 2,
            0.086 * (i - 3),
            0.065,
            0.046,
            0.092,
            iron,
            M,
            0.107 * (i - 3)
          )
        for (const y of [0.069, 0.485, 0.56]) {
          rod([0.374 * t, y, -0.322], [0.374 * t, y, 0.322], 0.012, brass, M)
          if (y < 0.52) b(0, y, t * 0.294, 1.13, 0.057, 0.043, old ? 0x475954 : dark)
        }
        for (const a of sides) {
          b(0.53 * t, 0.278, 0.283 * a, 0.066, 0.47, 0.073, old ? 0x485850 : dark)
          rod([0.545 * t, 0.32, 0.105 * a], [0.592 * t, 0.32, 0.105 * a], 0.023, iron, M)
          rod([0.592 * t, 0.32, 0.105 * a], [0.592 * t, 0.233, 0.095 * a], 0.015, brass, M)
          if (old) beam([0.26 * t, 0.145, 0.309 * a], [0, 0.421, 0.309 * a], 0.034, 0.017, linen)
        }
        rod([0.592 * t, 0.233, -0.11], [0.592 * t, 0.233, 0.11], 0.021, brass, M)
      }
      b(0, 0.476, 0.32, 0.156, 0.204, 0.046, iron, M)
      b(0, 0.491, 0.347, 0.086, 0.132, 0.022, brass, M)
      rod([0, 0.472, 0.352], [0, 0.472, 0.382], 0.022, 0x322620, M)
      break
    }
    case 'bed':
    case 'bench': {
      const bed = k === 'bed',
        y = bed ? 0.34 : 0.92
      h(0, (bed ? 0.47 : 1.04) / 2, 0, 1.96, bed ? 0.47 : 1.04, 0.89)
      for (const t of sides) for (const a of sides) b(t * 0.82, y / 2, a * 0.32, 0.14, y, 0.14, dark)
      for (let i = 0; i < 5; i++) b(0, y - 0.06, 0.175 * i - 0.35, 1.96, 0.13, 0.17, oak)
      if (bed) {
        b(0.14, y + 0.067, 0, 1.67, 0.15, 0.86, 0x78825d, C)
        for (let i = 0; i < 5; i++)
          b(-0.694 + 0.07 * i, y + 0.152, 0, 0.106, 0.186 - 0.014 * i, 0.721, linen, C, 0, 0, -0.084)
        for (const x of [0.52, 0.58]) b(x, y + 0.1, 0, 0.032, 0.1, 0.87, linen, C)
        for (let i = 0; i < 11; i++)
          b(0.779, y + 0.164, 0.078 * (i - 5), 0.38, 0.064, 0.079, i % 2 === 0 ? 0x995e3b : 0xbd7957, C)
        rod([-0.271, y + 0.114, -0.43], [-0.271, y + 0.114, 0.43], 0.059, 0x63714b, C, 10)
      } else {
        for (const t of sides) {
          b(0, 0.32, t * 0.32, 1.74, 0.141, 0.093, dark)
          b(t * 0.824, 0.36, 0, 0.118, 0.13, 0.73, dark)
          b(t * 0.824, 1.18, -0.361, 0.091, 0.62, 0.083, dark)
          h(t * 0.824, 1.23, -0.36, 0.096, 0.55, 0.111)
          rod([t * 0.825, 0.28, 0.376], [t * 0.825, 0.28, 0.401], 0.019, iron, M)
        }
        for (let i = 0; i < 4; i++) b(0, 0.262, 0.16 * i - 0.24, 1.57, 0.069, 0.145, oak)
        for (let i = 0; i < 3; i++) b(0, 1.042 + i * 0.163, -0.401, 1.66, 0.157, 0.072, dark)
        h(0, 1.26, -0.372, 1.65, 0.49, 0.1)
        for (let i = 0; i < 5; i++) {
          const x = -0.665 + 0.177 * i
          rod([x, 1.085, -0.297], [x, 1.33, -0.297], 0.027, i % 2 ? oak : 0xb75536)
          b(x, 1.377, -0.297, 0.061, 0.105, 0.034, iron, M)
        }
        b(-0.31, 1.218, -0.272, 1.05, 0.043, 0.072, oak)
        for (let i = 0; i < 3; i++) {
          const x = 0.27 + i * 0.17
          rod([x, 1.418, -0.29], [x, 1.048, -0.29], 0.029, oak)
          b(x, 1.366, -0.29, 0.129, 0.078, 0.091, iron, M)
        }
        // Small screw vise, pinned blueprint and a roll of spare fabric.
        b(-0.687, 0.966, 0.22, 0.33, 0.085, 0.26, iron, M)
        for (const t of sides) b(-0.687, 1.059, 0.22 + t * 0.086, 0.277, 0.12, 0.067, 0x7e8581, M)
        rod([-0.69, 0.952, 0.34], [-0.69, 0.952, 0.461], 0.027, iron, M)
        rod([-0.69, 0.838, 0.461], [-0.69, 1.072, 0.461], 0.011, brass, M)
        b(0.182, 0.932, 0.124, 0.69, 0.012, 0.43, linen, C)
        for (let i = 0; i < 6; i++)
          b(0.09, 0.94, -0.034 + i * 0.045, 0.29 + (i % 3) * 0.044, 0.005, 0.01, 0x715740, C)
        rod([0.484, 0.971, -0.091], [0.484, 0.971, 0.353], 0.046, linen, C, 11)
        for (let i = 0; i < 4; i++)
          rod([-0.593, 0.35 + 0.111 * i, -0.133], [0.242, 0.35 + 0.111 * i, -0.133], 0.054, 0x794e34)
        b(0.377, 0.498, 0.016, 0.533, 0.406, 0.426, 0x476056)
      }
      break
    }
    case 'lamp':
      h(0, 0.938, 0, 0.267, 1.876, 0.267)
      rod([0, 0, 0], [0, 1.56, 0], 0.069, dark)
      for (const y of [0.047, 0.226, 1.34, 1.47]) rod([0, y - 0.04, 0], [0, y + 0.04, 0], 0.079, iron, M, 9)
      s.taper([0, 1.46, 0], [0, 1.551, 0], 0.079, 0.148, iron, M, 11)
      for (const t of sides)
        for (const u of sides) rod([t * 0.086, 1.54, u * 0.086], [t * 0.086, 1.843, u * 0.086], 0.009, brass, M)
      s.taper([0, 1.827, 0], [0, 1.929, 0], 0.176, 0.038, 0xac6c43, M, 10)
      rod([0, 1.914, 0], [0, 1.972, 0], 0.031, brass, M)
      break
    case 'fire':
    case 'pot':
    case 'furnace': {
      const kiln = k === 'furnace'
      const pot = k === 'pot'
      h(0, kiln ? 0.69 : pot ? 0.515 : 0.19, 0, 1.22, kiln ? 1.38 : pot ? 1.03 : 0.38, 1.22)
      for (let j = 0; j < (kiln ? 7 : 1); j++)
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6 + j * 0.1,
            r = 0.485 - 0.023 * j
          if (kiln && j < 3 && Math.cos(a) > 0.72) continue
          s.boulder(Math.sin(a) * r, 0.094 + 0.192 * j, Math.cos(a) * r, 0.37, 0.32, 0.34, stone)
        }
      for (let i = 0; i < 5; i++)
        rod(
          [-0.29, 0.09 + i * 0.032, -0.28 + i * 0.136],
          [0.29, 0.09 + i * 0.032, 0.28 - i * 0.136],
          0.068,
          0x553523
        )
      for (let i = 0; i < 21; i++)
        s.boulder(s.rand() * 0.51 - 0.25, 0.038, s.rand() * 0.47 - 0.235, 0.115, 0.077, 0.122, 0x342c29)
      if (kiln) {
        s.taper([0, 1.248, 0], [0, 1.36, 0], 0.42, 0.274, iron, M, 14)
        rod([0, 1.343, 0], [0, 1.52, 0], 0.231, iron, M, 14)
        rod([0, 1.52, 0], [0, 1.528, 0], 0.194, 0x201f19, R, 14)
        // Iron hoop and fire grate. Keep the front opening unobstructed.
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8,
            r = 0.555
          const q = Math.sin(a),
            v = Math.cos(a)
          b(q * r, 0.786, v * r, 0.23, 0.072, 0.024, 0x49443d, M, 0, a)
          rod([q * r, 0.786, v * r], [q * (r + 0.027), 0.786, v * (r + 0.027)], 0.017, 0xc59b63, M)
        }
        for (let i = -2; i <= 2; i++) rod([i * 0.084, 0.076, 0.49], [i * 0.084, 0.221, 0.49], 0.015, iron, M)
        b(0, 0.21, 0.49, 0.47, 0.034, 0.038, 0x3c3b37, M)
        rod([0, 1.47, 0], [0, 1.5, 0], 0.245, 0x785643, M, 16)
      }
      if (k === 'pot') {
        for (const t of sides) rod([0.51 * t, 0, 0], [0, 1.05, 0], 0.035, iron, M)
        s.taper([0, 0.41, 0], [0, 0.69, 0], 0.195, 0.285, iron, M, 16)
        rod([0, 0.69, 0], [0, 0.699, 0], 0.249, 0x845633, M, 16)
        for (const t of sides) rod([t * 0.26, 0.68, 0], [0, 1, 0], 0.015, iron, M)
      }
      break
    }
    case 'farm':
    case 'sprout':
    case 'crop':
    case 'wheatStage':
    case 'wheatCrop':
    case 'greens':
      h(0, 0.1, 0, 1.83, 0.2, 1.83)
      b(0, 0.018, 0, 1.8, 0.33, 1.8, 0x59412d, R)
      for (const t of sides) {
        b(0.88 * t, 0.08, 0, 0.09, 0.33, 1.85, dark)
        b(0, 0.08, 0.88 * t, 1.74, 0.33, 0.09, dark)
      }
      for (let i = -1; i <= 1; i++) {
        b(i * 0.54, 0.158, 0, 0.416, 0.069, 1.63, 0x543c2b, R)
        for (let n = 0; n < 12; n++)
          s.boulder(
            i * 0.54 + s.rand() * 0.34 - 0.17,
            0.181,
            s.rand() * 1.49 - 0.78,
            0.14,
            0.061,
            0.117,
            0x765340
          )
        if (k === 'farm') continue
        for (let j = -1; j <= 1; j++) {
          const x = i * 0.54 + s.rand() * 0.09 - 0.04,
            z = j * 0.54 + s.rand() * 0.08 - 0.04
          if (k === 'wheatCrop' || k === 'wheatStage') wheat(s, x, z, k === 'wheatCrop')
          else carrots(s, x, z, k)
        }
      }
      break
    case 'note':
      h(0, 0.43, 0, 0.66, 0.86, 0.59)
      for (let i = 0; i < 6; i++) b(0, 0.064 + i * 0.114, 0, 0.592, 0.109, 0.527, dark)
      for (const x of [-0.261, 0.261]) for (const z of [-0.237, 0.237]) b(x, 0.347, z, 0.075, 0.681, 0.069, oak)
      b(0, 0.679, 0, 0.635, 0.054, 0.58, oak)
      b(0, 0.717, 0, 0.482, 0.034, 0.37, red, C)
      for (const t of sides) {
        b(t * 0.112, 0.751, 0, 0.216, 0.036, 0.316, linen, C, 0, 0, t * 0.051)
        for (let i = 0; i < 7; i++) {
          const w = 0.068 + s.rand() * 0.112
          b(t * 0.112 + (w - 0.168) * 0.5, 0.772, -0.106 + i * 0.035, w, 0.006, 0.006, dark, 0, 0, t * 0.051)
        }
      }
      b(0.032, 0.769, 0.161, 0.022, 0.011, 0.076, red, C)
      rod([0.251, 0.722, -0.124], [0.285, 0.722, 0.11], 0.011, 0x423423)
      break
    case 'radio':
      h(0, 0.84, 0, 1.45, 1.68, 0.77)
      b(0, 0.84, 0, 1.42, 1.68, 0.74, 0x51625a, M)
      for (let i = 0; i < 8; i++) b(-0.31, 0.82 + i * 0.086, 0.38, 0.59, 0.032, 0.024, iron, M)
      b(0.33, 1.26, 0.39, 0.43, 0.23, 0.07, brass, M)
      for (let i = 0; i < 3; i++)
        rod([0.19 + i * 0.14, 0.94, 0.37], [0.19 + i * 0.14, 0.94, 0.455], 0.054, iron, M)
      break
    default:
      landmark(k, s)
  }
  return s.bake()
}
