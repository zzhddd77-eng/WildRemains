import * as T from 'three'
import { Forms, grainMaterial } from './organic'
import { binding, coil, flask, harvestBundle } from './gear'

const wood = 0xb87c4d,
  twine = 0xedc88b
export function itemShape(id: string) {
  const f = new Forms()
  const metal = id.startsWith('iron'),
    head = metal ? 0xa5b5bb : 0x95948b
  if (['axe', 'ironaxe', 'pick', 'ironpick', 'saw', 'torch', 'rod', 'branch'].includes(id)) {
    const rod = id === 'rod'
    f.rod(wood, [0, -0.156, 0], [0, rod ? 1.4 : 0.372, 0], 0.024, rod ? 0.004 : 0.017, 11, 0.08)
    for (let i = 0; i < 7; i++) {
      const a = i * 0.46
      f.strand(
        i % 2 ? 0xc68c50 : 0x704621,
        [
          [0.021 * Math.cos(a), 0.037, 0.021 * Math.sin(a)],
          [0.02 * Math.cos(a + 0.1), 0.12, 0.02 * Math.sin(a + 0.1)],
          [0.019 * Math.cos(a), 0.218, 0.019 * Math.sin(a)],
        ],
        0.00095,
        4,
        7
      )
    }
    binding(f, -0.128, 0.025, 7)
    if (id === 'torch') {
      f.egg(0x3f2d28, 0, 0.316, 0, 0.05, 0.09, 0.05, 0, 13, 0.25)
      binding(f, 0.245, 0.052, 10)
      for (let i = 0; i < 9; i++) {
        const x = 0.035 * Math.cos(i * 0.7),
          z = 0.035 * Math.sin(i * 0.7)
        f.rod(0x372825, [x, 0.317, z], [x * 1.17, 0.402 + Math.sin(i * 7) * 0.019, z * 1.17], 0.017, 0.013)
      }
    } else if (rod) {
      f.rod(0x3d4340, [0, 0.08, 0], [0, 0.08, 0.067], 0.03)
      f.rod(0xe3d8ac, [0, 1.4, 0], [0, 0.08, 0.067], 0.0013)
    } else if (id === 'branch') {
      f.rod(wood, [0, 0.14, 0], [0, 0.29, -0.116], 0.014, 0.007)
    } else if (id === 'saw') {
      f.box(0x8c9396, 0, 0.273, 0.032, 0.011, 0.35, 0.09)
      for (let i = 0; i < 18; i++)
        f.rod(0x9ea6ab, [0, 0.12 + i * 0.018, -0.01], [0, 0.11 + i * 0.018, -0.027], 0.011, 0.001, 4)
    } else {
      if (id.endsWith('axe')) {
        f.profile(
          head,
          [
            [0, 0.294, -0.149, 0, 0.078],
            [0, 0.291, -0.144, 0.011, 0.078],
            [0, 0.305, -0.098, 0.024, 0.061],
            [0, 0.315, -0.052, 0.033, 0.045],
            [0, 0.313, 0.017, 0.041, 0.052],
            [0, 0.311, 0.061, 0.03, 0.043],
            [0, 0.312, 0.066, 0, 0],
          ],
          0x515355,
          12,
          metal ? 0.025 : 0.28
        )
        f.strand(
          metal ? 0xe1ece9 : 0xada79d,
          [
            [0, 0.214, -0.146],
            [0, 0.269, -0.151],
            [0, 0.317, -0.149],
            [0, 0.371, -0.145],
          ],
          0.003,
          5,
          9
        )
      } else
        f.profile(
          head,
          [
            [0, 0.238, -0.195, 0, 0],
            [0, 0.287, -0.122, 0.016, 0.02],
            [0, 0.316, -0.05, 0.029, 0.034],
            [0, 0.317, 0, 0.041, 0.047],
            [0, 0.309, 0.05, 0.03, 0.033],
            [0, 0.293, 0.112, 0.027, 0.022],
            [0, 0.248, 0.181, 0.036, 0.012],
            [0, 0.246, 0.183, 0, 0],
          ],
          0x4e5454,
          10,
          metal ? 0.03 : 0.23
        )
      binding(f, 0.192, 0.022, 7)
      if (!metal)
        for (let i = 0; i < 6; i++) {
          const z = 0.006 * (i - 2.5),
            sign = i % 2 ? 1 : -1
          f.strand(
            i % 3 ? twine : 0x936342,
            [
              [0.014, 0.243, z],
              [0.03, 0.278, z + sign * 0.015],
              [0.044, 0.318, z],
              [0.029, 0.353, z - sign * 0.015],
              [0.015, 0.367, z],
              [-0.015, 0.367, z],
              [-0.032, 0.347, z + sign * 0.015],
              [-0.045, 0.315, z],
              [-0.03, 0.281, z - sign * 0.015],
              [-0.015, 0.24, z],
            ],
            0.0046,
            7,
            36
          )
        }
      else for (const s of [-1, 1]) f.egg(0x65503c, s * 0.04, 0.317, 0, 0.005, 0.013, 0.013)
    }
  } else if (id === 'water' || id === 'bottle') {
    flask(f, id === 'bottle')
  } else if (id === 'mushroom' || id === 'roast') {
    f.rod(0xf5ddbb, [0, 0, 0], [0, 0.116, 0], 0.031, 0.02)
    f.egg(id === 'roast' ? 0x6a3526 : 0xb65228, 0, 0.113, 0, 0.089, 0.048, 0.089)
  } else if (id === 'stew') {
    f.vertical(0xbe7447, [
      [0, 0, 0, 0, 0],
      [0, 0.06, 0, 0.064, 0.064],
      [0, 0.12, 0, 0.098, 0.098],
      [0, 0.12, 0, 0.088, 0.088],
      [0, 0.108, 0, 0, 0],
    ])
    f.rod(0xae5424, [0, 0.111, 0], [0, 0.115, 0], 0.088)
    for (let i = 0; i < 8; i++)
      f.egg(i % 2 ? 0xe09f4c : 0x668935, 0.048 * Math.sin(i), 0.115, 0.048 * Math.cos(i), 0.017, 0.008, 0.012)
  } else if (id === 'berry') {
    f.rod(0x688b39, [0, -0.023, 0], [0, 0.154, 0], 0.009, 0.003)
    for (let i = 0; i < 9; i++) {
      const x = 0.032 * Math.sin(i * 2.5),
        z = 0.032 * Math.cos(i * 2.5)
      f.egg(i % 3 === 1 ? 0xff5145 : 0xcd2739, x, 0.069 + i * 0.009, z, 0.024, 0.024, 0.024, 0, 14, 0.054)
      f.egg(0x612130, x * 1.63, 0.069 + i * 0.009, z * 1.63, 0.005, 0.005, 0.005)
    }
    for (const s of [-1, 1]) f.egg(0x81a746, s * 0.021, 0.152, 0, 0.038, 0.006, 0.019, 0, 10, 0.02, s * 0.37)
  } else if (id === 'wood' || id === 'plank' || id === 'bark') {
    if (id === 'wood') f.rod(0x724329, [0, -0.1, 0], [0, 0.32, 0], 0.086, 0.075, 10, 0.22)
    else if (id === 'plank') {
      f.box(0xc58f54, 0, 0.06, 0, 0.042, 0.377, 0.132)
      for (let i = 0; i < 4; i++)
        f.rod(0x97522c, [-0.021, -0.1, i * 0.029 - 0.05], [-0.021, 0.23, i * 0.026 - 0.035], 0.0014, 0.0005)
    } else
      for (let j = -2; j <= 2; j++) {
        const x = 0.004 * j * j,
          z = 0.027 * j
        f.rod(
          j % 2 ? 0x694630 : 0x916141,
          [x, -0.056, z],
          [x + 0.008, 0.21 - 0.022 * Math.abs(j), z - 0.008],
          0.018,
          0.011,
          6,
          0.38
        )
      }
  } else if (id === 'battery') {
    f.box(0x3d5150, 0, 0.065, 0, 0.102, 0.165, 0.148)
    f.box(0x252a2c, 0, 0.145, 0, 0.113, 0.03, 0.158)
    f.box(0xddad59, -0.052, 0.073, 0, 0.003, 0.079, 0.089)
    for (const j of [-1, 1]) {
      f.rod(j > 0 ? 0xd53923 : 0x34393d, [0, 0.16, j * 0.046], [0, 0.178, j * 0.046], 0.019)
      f.rod(0xc2af85, [0, 0.178, j * 0.046], [0, 0.187, j * 0.046], 0.012)
      f.box(0x342824, -0.054, 0.073, j * 0.024, 0.002, 0.004, 0.021)
      if (j > 0) f.box(0x342824, -0.054, 0.073, j * 0.024, 0.002, 0.021, 0.004)
    }
  } else if (id === 'part') {
    f.box(0x235543, 0, 0.062, 0, 0.018, 0.168, 0.109)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        f.rod(0xd29d51, [s * 0.011, 0.015 + i * 0.027, 0.04], [s * 0.011, 0.022 + i * 0.027, -0.03], 0.002)
      f.box(0x58616a, s * 0.02, 0.08, -0.009, 0.028, 0.064, 0.07)
      f.rod(0x232627, [s * 0.034, 0.08, -0.009], [s * 0.057, 0.08, -0.009], 0.022)
      f.rod(0xe9c58b, [s * 0.027, 0.132, 0.034], [s * 0.027, 0.158, 0.034], 0.009)
    }
  } else if (id === 'ingot') {
    f.vertical(
      0xa3abb3,
      [
        [0, -0.056, 0, 0, 0],
        [0, -0.05, 0, 0.062, 0.045],
        [0, -0.028, 0, 0.066, 0.045],
        [0, 0.188, 0, 0.065, 0.043],
        [0, 0.204, 0, 0.053, 0.036],
        [0, 0.205, 0, 0, 0],
      ],
      8,
      0.018
    )
    f.box(0x565c64, -0.043, 0.112, 0, 0.004, 0.03, 0.038)
    f.box(0xc2c8c7, -0.046, 0.112, 0, 0.003, 0.017, 0.022)
  } else if (id === 'bandage') {
    f.rod(0xf1e2bd, [0, -0.039, 0], [0, 0.116, 0], 0.056, 0.053, 18)
    for (let i = 0; i < 11; i++)
      f.rod(0xcdbfa5, [0, -0.038 + i * 0.014, 0], [0, -0.036 + i * 0.014, 0], 0.056, 0.056, 16)
    f.rod(0x73533b, [0, 0.116, 0], [0, 0.118, 0], 0.019, 0.019, 16)
    f.rod(0xb25734, [0, 0.023, 0], [0, 0.054, 0], 0.057, 0.057, 16)
  } else if (['leather', 'cloth', 'coat'].includes(id)) {
    const color = id === 'cloth' ? 0xe8d4a5 : id === 'coat' ? 0x746b4c : 0x975936
    for (let i = 0; i < 3; i++) f.egg(color, 0, 0.008 + i * 0.048, 0, 0.056, 0.049, 0.095, 0.05 * i, 13, 0.046)
    if (id === 'coat') {
      for (const j of [-1, 1]) f.egg(0x96845d, -0.034, 0.079, j * 0.062, 0.033, 0.084, 0.039, -j * 0.41)
      f.egg(0xd2b788, 0, 0.151, 0, 0.045, 0.031, 0.074)
      for (let i = 0; i < 3; i++) f.egg(0xac8645, -0.058, 0.058 + i * 0.033, 0, 0.008, 0.008, 0.008)
    } else
      for (const j of [-1, 1]) {
        f.strand(
          0x543923,
          [
            [0, -0.035, j * 0.044],
            [-0.053, -0.018, j * 0.044],
            [-0.056, 0.11, j * 0.044],
            [0, 0.15, j * 0.044],
            [0.056, 0.12, j * 0.044],
            [0.054, -0.017, j * 0.044],
            [0, -0.035, j * 0.044],
          ],
          0.0035
        )
      }
  } else if (id === 'fish') {
    f.egg(0x75a39f, 0, 0.09, 0, 0.046, 0.165, 0.07)
    f.egg(0xb68a66, 0, -0.066, 0, 0.012, 0.08, 0.085)
    f.egg(0x151718, -0.031, 0.195, -0.012, 0.009, 0.009, 0.009)
  } else if (id === 'bread') {
    f.egg(0xb07134, 0, 0.069, 0, 0.068, 0.101, 0.077, 0.05, 16, 0.081)
    for (let i = -1; i <= 1; i++)
      f.strand(
        0xecc48a,
        [
          [-0.034, 0.069 + i * 0.039, -0.054],
          [-0.066, 0.079 + i * 0.039, 0],
          [-0.032, 0.083 + i * 0.039, 0.05],
        ],
        0.005
      )
  } else if (id === 'meat' || id === 'raw') {
    const c = id === 'meat' ? 0x9a4528 : 0xd65a4e
    f.egg(0xf0b496, 0, 0.059, 0, 0.032, 0.123, 0.086, 0.34, 14, 0.15)
    for (const s of [-1, 1]) {
      f.egg(c, s * 0.016, 0.059, 0, 0.021, 0.112, 0.077, 0.34, 14, 0.14)
      for (let i = -1; i <= 1; i++)
        f.rod(
          id === 'meat' ? 0x51271a : 0xec9582,
          [s * 0.032, 0.061 + i * 0.044, -0.043],
          [s * 0.033, 0.088 + i * 0.044, 0.054],
          0.0035
        )
    }
  } else if (id === 'ore') {
    f.egg(0x6b635f, 0, 0.059, 0, 0.074, 0.092, 0.11, 0.11, 9, 0.37)
    for (let i = 0; i < 8; i++)
      f.egg(
        i % 2 ? 0xb65a28 : 0xdb9350,
        0.065 * Math.cos(i * 2.4),
        0.025 + (i % 4) * 0.025,
        0.089 * Math.sin(i * 2.4),
        0.031,
        0.031,
        0.037,
        i,
        6,
        0.25
      )
  } else if (['herb', 'seed', 'grain', 'wheat', 'fiber', 'feather', 'carrot'].includes(id)) {
    harvestBundle(f, id)
  } else if (id === 'rope' || id === 'wire') {
    coil(f, id === 'wire')
  } else {
    const tint: Record<string, number> = { coal: 0x302d29, clay: 0xb67752 }
    if (id === 'gravel')
      for (let i = 0; i < 8; i++)
        f.egg(
          tint[id] || head,
          0.033 * Math.sin(i),
          0.05 + 0.036 * (i % 3),
          0.036 * Math.cos(i),
          0.033,
          0.034,
          0.033
        )
    else f.egg(tint[id] || head, 0, 0.061, 0, 0.071, 0.079, 0.123, 0.36, 10, 0.33)
  }
  return f.geometry()
}

// Sleeve geometry runs along local +Z. The wrist follows the grip, while the elbow
// stays below and outside the lens even when the player turns an axe head down.
function makeSleeve() {
  const f = new Forms()
  f.rod(0x4c605a, [0, 0, 0.39], [0, 0, 0], 0.1, 0.065, 18, 0.055)
  f.rod(0x6c7060, [0, 0, 0.057], [0, 0, -0.01], 0.077, 0.065, 18, 0.04)
  f.rod(0x313d37, [0, 0, 0.052], [0, 0, 0.04], 0.078, 0.077, 18)
  f.rod(0x475245, [0, 0, -0.004], [0, 0, -0.013], 0.069, 0.068, 18)
  return f.geometry()
}
function glove() {
  const f = new Forms(),
    hide = 0x885632,
    edge = 0x49301e,
    skin = 0xd89c74
  f.rod(0x573424, [0.051, -0.048, 0.121], [0.041, -0.032, 0.061], 0.061, 0.058, 18)
  f.rod(0x6b452d, [0.053, -0.052, 0.133], [0.036, -0.006, 0.027], 0.054, 0.051, 18)
  for (let i = 0; i < 2; i++) {
    const h = 0.075 + i * 0.04
    f.rod(
      0xa87446,
      [0.044 + i * 0.006, -0.036 - i * 0.01, h],
      [0.044 + i * 0.006, -0.036 - i * 0.01, h - 0.005],
      0.062,
      0.061,
      20
    )
  }
  f.egg(hide, 0.041, -0.006, 0.008, 0.044, 0.063, 0.069, 0.22, 18, 0.05, -0.17)
  f.egg(edge, 0.04, -0.017, 0.008, 0.044, 0.056, 0.062, 0.22, 18, 0.04)
  f.egg(0x9a6138, 0.032, 0.002, 0.033, 0.04, 0.053, 0.04, 0.33, 18, 0.06)
  for (let i = 0; i < 4; i++) {
    const y = 0.037 - i * 0.025,
      r = 0.014 - i * 0.00078,
      x = -0.038 + i * 0.001
    f.strand(
      hide,
      [
        [0.06, y, -0.014],
        [0.027, y, -0.04],
        [-0.012, y, -0.04],
        [x, y, -0.022],
        [x, y, -0.012],
      ],
      r + 0.0015,
      10,
      16
    )
    f.egg(edge, x, y, -0.013, r + 0.0016, r + 0.0016, 0.005, 0.04, 11)
    f.egg(skin, x + 0.002, y, 0.004, r, r, 0.023, 0.01, 16, 0.018, -0.1)
    f.egg(0xeeae8e, x - r * 0.72, y, 0.011, 0.0045, r * 0.58, 0.008, 0, 12, 0.015)
  }
  f.strand(
    hide,
    [
      [0.051, 0.001, 0.058],
      [0.018, 0.034, 0.044],
      [-0.008, 0.047, 0.038],
    ],
    0.021,
    12,
    18
  )
  f.egg(edge, -0.007, 0.045, 0.04, 0.005, 0.022, 0.021, 0, 12, 0.01, -0.24)
  f.egg(skin, -0.023, 0.05, 0.041, 0.027, 0.017, 0.017, 0, 16, 0.024, -0.24)
  f.egg(0xefaf90, -0.034, 0.055, 0.053, 0.012, 0.011, 0.006, 0, 14, 0.015, -0.23)
  for (let i = 0; i < 5; i++) {
    const x = 0.015 + i * 0.006,
      y = 0.049 - i * 0.005
    f.rod(0xe0ad70, [x, y, 0.052], [x + 0.004, y - 0.003, 0.054], 0.0011)
  }
  const mark = f.mark
  f.box(0x392c20, -0.012, -0.039, 0.091, 0.012, 0.037, 0.034)
  for (const j of [-1, 1]) {
    f.box(0xb58d50, -0.018, -0.039 + j * 0.018, 0.091, 0.004, 0.004, 0.04)
    f.box(0x987144, -0.018, -0.039, 0.091 + j * 0.018, 0.004, 0.04, 0.004)
  }
  f.egg(0xc59554, -0.019, -0.039, 0.091, 0.003, 0.005, 0.005)
  f.transform(mark, new T.Matrix4().makeRotationY(0.27).setPosition(-0.024, 0, 0))
  return f.geometry()
}

function firelight() {
  const geom = new T.PlaneGeometry(0.217, 0.295)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 v;
    void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v; uniform float uTime;
    void main(){
      float y=v.y,t=uTime*6.,x=v.x-.5;
      x+=.097*y*sin(y*9.-t)+.037*y*sin(22.*y-t*1.6);
      float body=.333-abs(x)-y*.386+.035*sin(t*1.9-y*18.+x*13.)+.034*sin(x*46.+y*6.-t);
      float a=smoothstep(-.036,.031,body)*smoothstep(0.,.115,y-1.18*x*x)*(1.-smoothstep(.72,1.,y));
      vec3 c=mix(vec3(1.,.28,.025),vec3(1.,.98,.61),smoothstep(.014,.181,body));
      gl_FragColor=vec4(c,a);
    }`,
  })
  const flame = new T.Mesh(geom, material)
  flame.position.set(-0.041, 0.453, 0.051)
  flame.rotation.y = -0.67
  return flame
}

export class Hands {
  private rig = new T.Group()
  get foreground() {
    return [this.grip, this.offhand]
  }
  private grip = new T.Group()
  private offhand = new T.Group()
  private mat = grainMaterial(0.76)
  private hand = new T.Mesh(glove(), this.mat)
  private rightSleeve = new T.Mesh(makeSleeve(), this.mat)
  private leftSleeve = this.rightSleeve.clone()
  private readonly axis = new T.Vector3(0, 0, 1)
  private elbow = new T.Vector3()
  private inverse = new T.Quaternion()
  private flame = firelight()
  private tool = new T.Mesh(new T.BufferGeometry(), this.mat)
  private torch = new T.Mesh(itemShape('torch'), this.mat)
  private lamp = new T.PointLight(0xffbb70, 0, 13, 1.65)
  private item = ''
  private action = ''
  private actionItem = ''
  private clock = 0
  private phase = 0
  private anim = 0
  constructor(private camera: T.PerspectiveCamera) {
    this.grip.add(this.hand, this.tool, this.flame, this.rightSleeve)
    this.offhand.add(this.hand.clone(), this.torch, this.leftSleeve)
    this.rightSleeve.position.set(0.051, -0.047, 0.105)
    this.leftSleeve.position.copy(this.rightSleeve.position)
    this.grip.scale.setScalar(0.44)
    this.offhand.scale.set(-0.44, 0.44, 0.44)
    this.rig.add(this.grip, this.offhand)
    camera.add(this.rig, this.lamp)
    this.lamp.position.set(0, 0.085, -0.62)
  }
  play(action: string, held = '') {
    this.action = action
    this.actionItem = held
    this.anim = 1
  }
  rodTip(out: T.Vector3) {
    return this.tool.localToWorld(out.set(0, 1.4, 0))
  }
  private poseSleeve(hand: T.Group, sleeve: T.Mesh, sign: number) {
    // Solve in grip space, including the mirrored scale of the torch hand.
    this.elbow
      .set(sign * 0.235, -0.196, -0.017)
      .sub(hand.position)
      .applyQuaternion(this.inverse.copy(hand.quaternion).invert())
      .divide(hand.scale)
      .sub(sleeve.position)
    sleeve.scale.z = this.elbow.length() / 0.39
    sleeve.quaternion.setFromUnitVectors(this.axis, this.elbow.normalize())
  }
  update(dt: number, item: string, speed: number, bob: boolean, light: boolean) {
    const raise = ['eat', 'drink'].includes(this.action),
      building = this.action === 'build',
      grab = this.action === 'take' || building
    if (building && this.anim > 0.1) item = ''
    if (raise && this.anim > 0.22) {
      if (this.actionItem) item = this.actionItem
      else if (this.action === 'drink') item = 'water'
      else if (!item) item = this.item
    }
    if (item !== this.item) {
      this.item = item
      this.tool.geometry.dispose()
      this.tool.geometry = item ? itemShape(item) : new T.BufferGeometry()
      const large = [
        'wood',
        'stone',
        'water',
        'bottle',
        'plank',
        'meat',
        'raw',
        'bread',
        'stew',
        'ore',
        'coal',
        'clay',
        'wire',
        'rope',
        'gravel',
        'seed',
        'grain',
        'fish',
        'leather',
        'coat',
        'cloth',
        'battery',
        'part',
        'bandage',
        'ingot',
      ].includes(item)
      this.tool.scale.setScalar(large ? 0.83 : 1)
      const ring = item === 'wire' || item === 'rope'
      this.tool.position.set(
        large ? -0.006 : 0,
        ring ? 0.032 : large ? 0.076 : 0,
        ring ? 0 : large ? -0.023 : 0
      )
    }
    this.tool.visible = !!item
    this.clock += dt
    this.phase += dt * speed * 2.8
    const p = this.phase,
      b = bob ? Math.min(1, speed * 0.32) : 0
    this.anim = Math.max(0, this.anim - dt * (raise ? 1.55 : 2.6))
    const a = Math.sin(Math.PI * this.anim)
    // Counter the perspective camera's focal length in the two screen axes.
    // Keep Z unchanged so the flask and fingers never cross the near plane at wide FOV.
    const f = 0.726542528, // tan(72° / 2)
      sf = Math.tan((this.camera.fov * Math.PI) / 360) / f
    this.rig.scale.set(sf, sf, 1)
    const x = Math.min(0.265, 0.255 * this.camera.aspect * f) + Math.sin(p) * 0.014 * b
    const y = -f * (item ? 0.317 : 0.46) + Math.sin(this.clock * 2) * 0.003 + Math.cos(p * 2) * 0.009 * b
    this.grip.position
      .set(x - 0.136 * a, y + a * (raise ? 0.128 : grab ? -0.036 : 0.076), -0.46 + a * (raise ? 0.124 : -0.165))
      .multiplyScalar(0.44)
    const strike = !raise && !grab && item !== 'rod' ? a : 0
    this.grip.rotation.set(
      (item === 'rod' ? -1.1 : -0.29) + a * (raise ? 0.977 : grab ? -0.28 : item === 'rod' ? -0.29 : -0.86),
      0.42,
      0.032 * Math.sin(p) * b - 0.14 + a * 0.38
    )
    this.tool.rotation.x = item.endsWith('axe') || item.endsWith('pick') ? -0.35 * strike : 0
    this.poseSleeve(this.grip, this.rightSleeve, 1)
    this.offhand.visible = light && item !== 'torch'
    this.offhand.position
      .set(-x - 0.059, -0.391 * f + 0.007 * Math.sin(this.clock * 2 + b * p), -0.485)
      .multiplyScalar(0.44)
    this.offhand.rotation.set(-0.295, -0.27, 0.183)
    if (this.offhand.visible) this.poseSleeve(this.offhand, this.leftSleeve, -1)
    const flicker = 0.94 + 0.06 * Math.sin(this.clock * 24) + 0.04 * Math.sin(this.clock * 41)
    this.lamp.visible = light
    this.lamp.intensity = light ? 6 * flicker : 0
    this.flame.visible = light
    const hand = this.offhand.visible ? this.offhand : this.grip
    if (this.flame.parent !== hand) hand.add(this.flame)
    this.flame.material.uniforms.uTime.value = this.clock
  }
  dispose() {
    this.camera.remove(this.rig, this.lamp)
    for (const m of [this.hand, this.tool, this.flame, this.torch]) m.geometry.dispose()
    this.rightSleeve.geometry.dispose()
    this.flame.material.dispose()
    this.mat.map?.dispose()
    this.mat.dispose()
  }
}
