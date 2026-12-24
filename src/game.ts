import * as T from 'three'
import { Island, type Resource } from './island'
import { Builder } from './build'
import { Life, type Predator } from './life'
import { Hands } from './hands'
import { Sound } from './audio'
import { setSeed, height, water, sites, spawn } from './land'
import { clamp, uid, type Piece, type Stack } from './shared'
import { Motion, newPlayer, footRadius, type Player } from './motion'
import { Angling } from './angling'
import { Beacon, strength } from './radio'
import { advance, settings, environment, survive, save, healthDrain, type World } from './world'
import { items, plans, bag, count, pay, put, use, has, make, wear, rotten, radioCost, type Cost } from './items'

const names: Record<string, string> = {
  tree: '林木',
  rock: '岩石',
  coal: '煤脉',
  ore: '铁矿脉',
  cache: '遗留的木箱',
  note: '航海手记',
  radio: '中继电台',
  rabbit: '野兔',
  deer: '鹿',
  wolf: '灰狼',
  boar: '野猪',
  bird: '林鸟',
  fish: '游鱼',
}
const loot: Record<string, Cost> = {
  branch: { branch: 5 },
  stone: { stone: 5, gravel: 1 },
  berry: { berry: 5, seed: 2 },
  tree: { wood: 9, branch: 3, bark: 2 },
  rock: { stone: 7, gravel: 4 },
  coal: { coal: 5, stone: 2 },
  ore: { ore: 6, gravel: 2 },
  clay: { clay: 5 },
  mushroom: { mushroom: 4 },
  fiber: { fiber: 6, grain: 2, herb: 1 },
  rabbit: { raw: 1, leather: 1 },
  deer: { raw: 4, leather: 2 },
  wolf: { raw: 2, leather: 1 },
  boar: { raw: 3, leather: 2 },
  bird: { raw: 1, feather: 3 },
  fish: { fish: 1 },
  'cache-cabin': { wire: 1, water: 3, cloth: 3, berry: 4, rod: 1, plank: 6 },
  'cache-wreck': { part: 1, wire: 1, battery: 1, ingot: 1 },
  'cache-tower': { part: 1, wire: 2, torch: 1 },
  'cache-camp': { battery: 1, bandage: 3, bread: 3 },
  'cache-cave': { coal: 6, ore: 8, ironpick: 1 },
  'cache-radio': { wire: 1, water: 1 },
}
export const notes: Record<string, string> = {
  'note-cabin':
    '八月十日　海雾把航标吞了。林务员留给我一把钥匙，让我把线圈藏好。东边那条斜桅杆还露着，白帆号上有我们最后一台调谐器。潮退时游过去，留意氧气。',
  'note-wreck':
    '八月十二日　船长把蓄电池用帆布裹了三层。甲板裂开的那一刻，我才明白，他始终没打算独自走。若还有人听得见，北峰的天线就在云上。',
  'note-camp':
    '八月十七日　湖西的炊烟是我们的约定。我在箱子里留下第二块电池。从这里向东穿过山谷能找到瞭望塔，守塔人那儿应该还有备件。',
  'note-tower':
    '八月廿一日　最后一盏航标灯灭了。备用调谐器和铜线留在塔下。我们轮流在北峰值夜，每到整点就向海峡呼叫三次。',
  'note-cave':
    '九月三日　玄武岩的深缝里渗出水声。有人在岩壁上刻了六道短线，下面还有一只小小的船。矿石够用了，明晨出发。',
  'note-radio':
    '九月七日　那晚听到的不是杂音。她在报我们的名字，一个接一个。换上调谐器，接回两根铜线，装好电池，只要灯亮起来，就再叫一次。',
}
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z)
export const audio = new Sound()
export class Game {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.035, 2400)
  motion = new Motion()
  island: Island
  builder: Builder
  life: Life
  hands: Hands
  plan = ''
  rot = 0
  cool = 0
  autosave = 0
  heat = 0
  shelter = false
  damage = 0
  injury: { cause: string; loss: number; until: number } | null = null
  lethalCause = ''
  held = false
  angling = new Angling(this.scene)
  beacon: Beacon
  private coastX = 0
  private coastZ = 0
  private nextCoastSample = 0
  target: Piece | null = null
  res: Resource | null = null
  living: ReturnType<Life['target']> = null
  preview: ReturnType<Builder['preview']> = null
  focus: Piece | null = null
  constructor(
    public w: World,
    public notice: (s: string) => void,
    public open: (s: string) => void
  ) {
    setSeed(w.seed)
    this.beacon = new Beacon(this.scene)
    const c = this.camera,
      p = w.p
    c.position.set(p.x, p.y + 1.61, p.z)
    c.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    this.scene.add(c)
    this.island = new Island(this.scene, c, w.changes, w.pieces, settings)
    this.builder = new Builder(
      this.scene,
      c,
      w.pieces,
      (x, z, r) => this.island.blocked(x, z, r),
      (box) => this.island.intersects(box)
    )
    this.island.rainTop = (x, z, y) => this.builder.rainTop(x, z, y)
    this.builder.coversPickup = (box) =>
      this.island.coveredPickup(box) ||
      w.drops.some(
        (o) =>
          o.x > box.min.x - 0.09 &&
          o.x < box.max.x + 0.09 &&
          o.z > box.min.z - 0.09 &&
          o.z < box.max.z + 0.09 &&
          o.y + 0.25 > box.min.y &&
          o.y < box.max.y + 0.02
      )
    this.life = new Life(
      this.scene,
      c,
      w.drops,
      (x, y, z, r) => this.blocked(x, y, z, r, 1.1),
      this.hurt,
      (k, p, d) => audio.animal(k, p, d),
      (x, z, kind) => this.island.forage(x, z, kind)
    )
    this.hands = new Hands(c)
    this.island.configure(settings.quality, settings.distance, settings.shadow)
    this.island.update(0, environment(w))
  }
  blocked = (x: number, y: number, z: number, r: number, h: number) =>
    this.island.blocked(x, z, r, y) || this.builder.blocked(x, y, z, r, h)
  covered = (q: Piece) => this.builder.sheltered(q.x, q.y, q.z)
  floor = (x: number, y: number, z: number) =>
    Math.max(this.builder.floor(x, y, z), this.island.surface(x, z, footRadius, y))
  onRock = (x: number, y: number, z: number) =>
    Math.abs(y - this.island.surface(x, z, footRadius, y + 0.001)) < 0.002
  get embedded() {
    const p = this.w.p
    return this.builder.blocked(p.x, p.y + 0.025, p.z, footRadius, 1.13)
  }
  // Legacy coordinates inside a solid building can prevent even a crouched
  // step. Offer a nearby exit only for this overlap, never for normal travel.
  unstick() {
    if (!this.embedded) return false
    const p = this.w.p
    for (let i = 1; i <= 20; i++)
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8
        const x = p.x + Math.sin(a) * i * 0.1,
          z = p.z + Math.cos(a) * i * 0.1
        if (Math.max(Math.abs(x), Math.abs(z)) > 1110) continue
        const y = this.floor(x, p.y + 0.45, z)
        if (
          y < water(x, z) ||
          Math.abs(y - p.y) > 0.55 ||
          this.blocked(x, y + 0.02, z, footRadius + 0.025, 1.75) ||
          !this.builder.canExit(p, x, z, footRadius)
        )
          continue
        Object.assign(p, { x, y, z })
        this.motion = new Motion()
        this.camera.position.set(x, y + this.motion.eye, z)
        return true
      }
    return false
  }
  // A trunk can grow through a mineral. Only an existing overlap above the
  // walkable top calls for lateral recovery. Never bypass a wall or a low roof.
  freeTrunk(p: Player, floor: number) {
    const y = Math.max(p.y, floor) + 0.02
    if (!this.island.blocked(p.x, p.z, footRadius, y)) return false
    for (let i = 1; i <= 12; i++)
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8,
          r = i * 0.08
        const x = p.x + Math.sin(a) * r,
          z = p.z + Math.cos(a) * r
        if (Math.max(Math.abs(x), Math.abs(z)) > 1110) continue
        const bottom = Math.max(p.y, this.floor(x, p.y + 0.06, z)) + 0.02
        if (
          this.blocked(x, bottom, z, footRadius, 1.74) ||
          this.builder.blocked((x + p.x) / 2, y, (z + p.z) / 2, footRadius + r / 2, 1.74)
        )
          continue
        p.x = x
        p.z = z
        return true
      }
    return false
  }
  hurt = (n: number, source?: Predator) => {
    const p = this.w.p
    if (p.health <= 0 || n <= 0) return
    const cause = source === 'wolf' ? '灰狼咬伤' : source === 'boar' ? '野猪撞伤' : '高处摔伤'
    this.injury = { cause, loss: Math.min(n, p.health), until: this.w.sec + 2.4 }
    p.health = clamp(p.health - n)
    if (p.health <= 0) this.lethalCause = cause
    this.damage = 0.64
    audio.play('hurt')
  }
  mark(s: string) {
    if (!this.w.milestones.includes(s)) this.w.milestones.push(s)
  }
  stations() {
    const w = this.w
    return new Set(
      w.pieces
        .filter((o) => dist(w.p, o) < 4.3 && Math.abs(o.y - w.p.y) < 2.5 && (o.kind !== 'fire' || o.lit))
        .map((o) => o.kind)
    )
  }
  /** A consumed lump of coal leaves residual heat only in the furnace that was used. */
  stokeKiln(coal: number) {
    const { p, pieces } = this.w
    let kiln: Piece | undefined,
      distance = 4.3
    for (const q of pieces) {
      if (q.kind !== 'furnace' || Math.abs(q.y - p.y) >= 2.5) continue
      const d = dist(q, p)
      if (d < distance) {
        kiln = q
        distance = d
      }
    }
    if (kiln) kiln.fuel = Math.min(4.5, (kiln.fuel || 0) + 1.5 * coal)
  }
  aim() {
    const sight = this.builder.sight(4.52)
    this.target = sight.hit?.id && sight.range < 3.9 ? sight.hit : null
    const axe = this.w.bag[this.w.slot]?.id.endsWith('axe')
    this.living = this.life.target(sight.range + 0.05, axe)
    const hunting = axe && this.living && 'kind' in this.living
    this.res = this.island.target(sight.range, hunting ? this.life.targetDepth : Infinity)
    if (this.res || this.living) this.target = null
    this.preview = this.builder.preview(
      this.plan,
      this.rot,
      this.plan ? has(this.w.bag, plans[this.plan].c) : false
    )
  }
  nearWater(fresh = true) {
    let p = this.w.p
    for (let d = 0; d <= 3; d++)
      for (let i = 0; i < 12; i++) {
        const x = p.x + Math.sin(i * 0.524) * d,
          z = p.z + Math.cos(i * 0.524) * d,
          w = water(x, z)
        if ((!fresh || w > 0) && height(x, z) < w - 0.05 && Math.abs(p.y - w) < 2.4) return true
      }
    return false
  }
  prompt() {
    let q = this.target,
      a = this.living,
      r = this.res
    if (this.angling.active)
      return this.angling.biting
        ? '鱼上钩了！　左键收线　' + (this.angling.window * 2.8).toFixed(1) + ' 秒'
        : '观察浮漂　·　等鱼咬钩'
    if (this.preview)
      return (
        (this.preview.ok ? '右键 放置' : '× ' + this.preview.reason) +
        '　' +
        plans[this.plan].name +
        '　 R 旋转 · Esc 收起'
      )
    if (a && 'stack' in a) return 'E　拾取 ' + items[a.stack.id].name + ' ×' + a.stack.n
    if (q) {
      const k = q.kind
      let title = names[k] || plans[k]?.name
      if (k === 'door') title = q.open ? '关门' : '开门'
      if (k === 'farm')
        title = q.plant
          ? q.growth! >= 1
            ? '收获作物'
            : '浇水 · 生长 ' + Math.floor(q.growth! * 100) + '%  湿度 ' + Math.round(q.moist! * 100) + '%'
          : '播种'
      if (k === 'lamp') title = q.lit ? '熄灯' : '点灯'
      if (k === 'bed') title = '睡到清晨'
      if (k === 'furnace' && q.fuel) title = '熔炉 · 余热 ' + q.fuel.toFixed(1) + ' 小时'
      if (k === 'fire') title = q.lit ? '烹饪 · 余火 ' + q.fuel!.toFixed(1) + ' 小时　G 添柴' : '添柴生火'
      return (
        ([
          'cache',
          'note',
          'radio',
          'fire',
          'bench',
          'bed',
          'chest',
          'farm',
          'door',
          'furnace',
          'lamp',
          'pot',
        ].includes(k)
          ? 'E　'
          : '') +
        title +
        (plans[k] ? '　·　X 管理' : '')
      )
    }
    if (r) {
      const tool = this.w.bag[this.w.slot]?.id || ''
      if (!(r.kind in names)) return 'E　拾取 ' + items[r.kind].name
      const tree = r.kind === 'tree'
      const ready = tool.endsWith(tree ? 'axe' : 'pick')
      return (
        names[r.kind] +
        '　' +
        (ready
          ? '按住左键 ' +
            (tree ? '砍伐' : '开采') +
            '　' +
            r.hp +
            '/' +
            ({ tree: 6, ore: 6, rock: 4, coal: 5 } as Record<string, number>)[r.kind]
          : '需要' + (tree ? '斧头' : '镐') + '　Tab 制作')
      )
    }
    if (a && 'kind' in a) return names[a.kind]
    if (this.w.bag[this.w.slot]?.id === 'rod') return '对准水面　·　左键抛竿'
    if (this.nearWater()) return 'E　饮用淡水　·　用水壶取水'
    return ''
  }
  drop(
    stack: Stack,
    x = this.w.p.x - Math.sin(this.w.p.yaw) * 1.05,
    z = this.w.p.z - Math.cos(this.w.p.yaw) * 1.05
  ) {
    const p = this.w.p,
      dx = x - p.x,
      dz = z - p.z
    // 从脚下向前找落点，防止丢出的物品穿过薄墙、箱子或紧闭的门。
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.16)
    let y = p.y
    x = p.x
    z = p.z
    for (let i = 1; i <= steps; i++) {
      const u = p.x + (dx * i) / steps,
        v = p.z + (dz * i) / steps,
        h = this.floor(u, y + 0.45, v)
      if (h > y + 0.48 || this.blocked(u, Math.max(h, y) + 0.032, v, 0.125, 0.38)) break
      x = u
      z = v
      y = h
    }
    this.w.drops.push({ id: uid(), x, y: this.floor(x, y + 0.19, z), z, stack: { ...stack } })
  }
  harvest(r: Resource) {
    const yieldItems = loot[r.kind]
    if (r.kind === 'tree') return this.grant(yieldItems)
    // 最后一块矿物落在破碎的矿脉处，其余直接入包，掉落与入包总数守恒。
    const k = r.kind === 'rock' ? 'stone' : r.kind
    this.grant({ ...yieldItems, [k]: yieldItems[k] - 1 })
    this.drop(make(k, 1, this.w.t), r.x, r.z)
    this.notice('地面还有 ' + items[k].name + ' ×1　·　按 E 拾取')
  }
  grant(c: Cost) {
    for (const [id, n] of Object.entries(c)) {
      const s = make(id, n, this.w.t),
        rest = put(this.w.bag, s)
      if (rest) this.drop({ ...s, n: rest })
      this.notice(items[id].name + ' +' + (n - rest) + (rest ? '　地上 ×' + rest : ''))
      this.mark(id)
    }
  }
  consume(i: number) {
    const w = this.w,
      p = w.p,
      s = w.bag[i]
    if (!s) return
    const it = items[s.id]
    if (!it.hp && !it.drink && !it.food) return
    const bad = rotten(s, w.t) || ['raw', 'fish'].includes(s.id)
    if (bad) {
      p.sick = 50
      this.notice('胃部不适 · 使用绷带缓解')
    }
    const cured = p.sick > 0 && !bad && (s.id === 'stew' || s.id === 'bandage')
    if (cured) p.sick = 0
    const { drink, food, health } = p
    p.drink = clamp(p.drink + (it.drink || 0))
    p.food = clamp(p.food + (it.food || 0))
    p.health = clamp(p.health + (it.hp || 0))
    const gains = [it.name]
    const addGain = (label: string, amount: number) => {
      const value = Number(amount.toFixed(1))
      if (value > 0) gains.push(label + ' +' + value)
    }
    addGain('饱食', p.food - food)
    addGain('水分', p.drink - drink)
    addGain('生命', p.health - health)
    if (cured) gains.push('食物中毒已解除')
    this.notice(gains.join('　'))
    use(w.bag, i)
    const action = s.id === 'water' ? 'drink' : 'eat'
    this.hands.play(action, s.id)
    audio.play(action)
  }
  anim(action: string, sound = action) {
    this.hands.play(action)
    audio.play(sound)
  }
  fuel(q = this.target) {
    if (q?.kind !== 'fire') return
    if (!pay(this.w.bag, { wood: 1 })) return this.notice('需要木材 ×1')
    q.lit = true
    q.fuel = (q.fuel || 0) + 4
    this.notice('篝火续燃 4 小时')
    audio.play('fire')
  }
  interact() {
    this.aim()
    let q = this.target,
      a = this.living,
      r = this.res,
      w = this.w,
      p = w.p,
      b = w.bag
    if (a && 'stack' in a && w.drops.includes(a)) {
      const n = put(b, a.stack)
      this.notice(items[a.stack.id].name + ' +' + (a.stack.n - n) + (n ? '　空间不足' : ''))
      if (!n) w.drops.splice(w.drops.indexOf(a), 1)
      else a.stack.n = n
      if (w.grave && !w.drops.some((o) => dist(o, w.grave!) < 2)) w.grave = null
      this.anim('take')
      return
    }
    if (q) {
      this.focus = q
      const k = q.kind
      if (k === 'note') {
        if (!w.notes.includes(q.id)) w.notes.push(q.id)
        this.open('note')
      } else if (k === 'cache' || k === 'chest') {
        if (!q.items) {
          q.items = bag(18)
          for (const [id, n] of Object.entries(loot[q.id] || {})) put(q.items, make(id, n, w.t))
        }
        this.open('chest')
      } else if (k === 'door') {
        q.open = !q.open
        this.builder.refresh(q)
        if (this.builder.blocked(p.x, p.y + 0.02, p.z, 0.26, 1.65)) {
          q.open = !q.open
          this.builder.refresh(q)
          return this.notice('请让开门口')
        }
        audio.play('door')
      } else if (k === 'lamp') q.lit = !q.lit
      else if (k === 'fire' && !q.lit) this.fuel(q)
      else if (['fire', 'bench', 'pot', 'furnace'].includes(k)) this.open('bag')
      else if (k === 'bed') this.open('sleep')
      else if (k === 'radio') this.open(w.signal ? 'end' : 'radio')
      else if (k === 'farm') {
        if (!q.plant) {
          const id = b[w.slot]?.id === 'grain' || !count(b, 'seed') ? 'grain' : 'seed'
          if (!pay(b, { [id]: 1 })) return this.notice('采摘野果或野草获取种子')
          q.plant = id
          q.moist = 0.24
          q.growth = 0
          this.notice('播种完成 · 按 E 浇水')
        } else if (q.growth! >= 1) {
          this.grant(q.plant === 'grain' ? { wheat: 6, grain: 2 } : { carrot: 5, seed: 2 })
          delete q.plant
          delete q.growth
        } else if (pay(b, { water: 1 })) {
          q.moist = 1
          this.notice('土壤已湿润')
        } else this.notice('需要饮用水 ×1')
        this.builder.refresh(q)
      } else this.open('manage')
      return
    }
    if (r) {
      if (r.kind in names)
        return this.notice(r.kind === 'tree' ? '选中斧头后按住左键' : '选中石镐或铁镐，按住左键')
      if (this.island.hit(r, 1)) {
        this.grant(loot[r.kind])
        this.anim('take')
      }
    } else if (this.nearWater()) {
      const recovered = Number(Math.min(40, 100 - p.drink).toFixed(1))
      p.drink = clamp(p.drink + 40)
      this.anim('drink')
      this.notice(recovered > 0 ? '饮用淡水　水分 +' + recovered : '水分已满')
    } else if (this.nearWater(false)) this.notice('海水不能直接饮用')
  }
  useTool(repeat = false) {
    if (this.plan || this.cool > 0) return
    this.aim()
    const w = this.w,
      b = w.bag,
      i = w.slot,
      id = b[i]?.id || '',
      r = this.res,
      a = this.living
    const axe = id.endsWith('axe'),
      pick = id.endsWith('pick')
    if (repeat && !axe && !pick) return
    this.cool = 0.38
    if (id === 'rod') {
      if (this.angling.active) {
        const caught = this.angling.biting && this.life.fish(this.angling.point)
        this.angling.stop()
        this.anim('take', caught ? 'fish' : 'splash')
        if (caught) this.grant({ fish: 1 })
        else this.notice('收线太早，等浮漂下沉再收线')
        if (wear(b, i)) this.notice('钓竿已损坏')
      } else {
        if (this.motion.under || !this.angling.cast(this.camera, this.hands, this.builder.sight(7.4).range))
          return this.notice('靠近岸边，对准稍深的水面抛竿')
        this.anim('use', 'splash')
      }
      return
    }
    if (id === 'bottle') {
      if (!this.nearWater()) return this.notice('请靠近河流或湖泊')
      this.grant({ water: 3 })
      this.anim('take', 'water')
      wear(b, i)
      return
    }
    if (id === 'torch') return this.light()
    if (id && (items[id].food || items[id].drink || items[id].hp)) return this.consume(i)
    if (this.target && !r) return
    if (r) {
      if (!(r.kind in names)) return this.interact()
      if (r.kind === 'tree' ? !axe : !pick)
        return this.notice(r.kind === 'tree' ? '需要斧头 · Tab 制作' : '需要镐 · Tab 制作')
      this.anim('use', axe ? 'chop' : 'mine')
      if (this.island.hit(r, id.startsWith('iron') ? 4 : 2)) this.harvest(r)
      if (wear(b, i)) this.notice('工具已损坏')
    } else if (a && 'kind' in a && axe) {
      const interrupted = this.life.attacker === a
      if (this.life.hit(a, 1)) this.grant(loot[a.kind])
      else if (interrupted) this.notice(a.kind === 'wolf' ? '已打断灰狼扑咬' : '已打断野猪冲撞')
      wear(b, i)
      this.anim('use', 'chop')
    } else if (a && 'stack' in a) this.interact()
    else this.hands.play('use')
  }
  light() {
    if (!count(this.w.bag, 'torch')) return this.notice('需要火把 · Tab 制作')
    if (this.motion.under) return this.notice('水下无法点燃火把')
    this.w.light = !this.w.light
    if (this.w.light && this.w.p.temp < 34)
      this.notice(this.motion.swim ? '上岸后可用火把取暖' : '火把取暖中 · 淋雨时请尽快避雨')
  }
  radio(send: boolean) {
    const w = this.w
    if (this.focus?.kind !== 'radio' || w.signal || dist(w.p, this.focus) > 4.5) return
    if (!send && !w.repaired) {
      if (!pay(w.bag, radioCost)) return this.notice('修复材料不足，探索遗迹或在工作台制作')
      w.repaired = true
      this.open('radio')
      this.persist()
      audio.start()
      audio.play('craft')
    } else if (send && strength(w) >= 87) {
      w.signal = true
      w.signalTime = w.t
      this.open('end')
      this.persist()
      audio.start()
      audio.play('success')
    }
  }
  place() {
    this.aim()
    if (!this.plan) return this.interact()
    const a = this.preview
    if (!a?.ok) return this.notice(a?.reason || '无法放置')
    if (!pay(this.w.bag, plans[this.plan].c)) return
    const q = a.piece
    if (q.kind === 'fire') {
      q.lit = true
      q.fuel = 6
    }
    if (q.kind === 'chest') q.items = bag(18)
    if (q.kind === 'lamp') q.lit = true
    this.builder.add(q)
    this.anim('build')
    this.mark(q.kind)
    this.notice('已建造 ' + plans[q.kind].name)
    this.aim()
  }
  manage(repair: boolean) {
    const q = this.focus!
    if (!plans[q.kind] || !this.w.pieces.includes(q)) return
    if (repair) {
      if (q.hp >= 99.999) return this.notice('建筑完好')
      if (!pay(this.w.bag, { wood: 1 })) return this.notice('需要木材 ×1')
      q.hp = 100
      this.notice('修理完成')
    } else {
      const reason = this.builder.removable(q)
      if (reason) return this.notice(reason)
      this.builder.remove(q)
      if (this.w.home === q.id) this.w.home = ''
      for (const d of this.w.drops) if (dist(d, q) < 3.6) d.y = this.floor(d.x, d.y + 0.02, d.z)
      for (const [id, n] of Object.entries(plans[q.kind].c)) if (n >= 2) this.grant({ [id]: Math.floor(n / 2) })
      this.notice('已拆除 ' + plans[q.kind].name)
    }
    audio.play('build')
    this.open('')
  }
  sleep() {
    const w = this.w,
      p = w.p,
      dawn = (Math.floor((w.t - 7) / 24) + 1) * 24 + 7,
      h = dawn - w.t
    this.injury = null
    w.home = this.focus!.id
    advance(w, h, this.covered)
    w.t = dawn
    p.fatigue = 0
    p.health = clamp(p.health + 35)
    p.food = clamp(p.food - h * 0.95)
    p.drink = clamp(p.drink - h * 1.3)
    p.wet = 0
    p.temp = 36.7
    p.sick = 0
    p.energy = p.oxygen = 100
    this.open('')
    this.notice('清晨 07:00　重生点已更新')
    this.persist()
  }
  respawn() {
    const w = this.w,
      p = w.p
    if (w.bag.some(Boolean)) w.grave = { x: p.x, z: p.z }
    let i = 0
    for (const s of w.bag)
      if (s) {
        const r = 0.23 * Math.sqrt(i + 1),
          a = i++ * 2.39996
        this.drop(s, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)
      }
    const bed = w.pieces.find((o) => o.id === w.home)
    w.bag = bag()
    w.p = newPlayer()
    w.light = false
    const u = bed || spawn
    // A bed may be kilometres from the death site. Load its trees and rocks before choosing a free space.
    this.camera.position.set(u.x, bed?.y ?? height(u.x, u.z), u.z)
    this.island.update(0, environment(w))
    for (let i = 0; i < 96; i++) {
      const x = u.x + Math.sin(i * 2.4) * i * 0.047,
        z = u.z + Math.cos(i * 2.4) * i * 0.047,
        y = this.floor(x, (bed?.y ?? height(x, z)) + 0.9, z)
      if (!this.blocked(x, y + 0.02, z, 0.27, 1.78)) {
        Object.assign(w.p, { x, y, z })
        break
      }
    }
    this.motion = new Motion()
    this.injury = null
    this.lethalCause = ''
    this.damage = 0
    this.plan = ''
    this.open('')
    this.persist()
  }
  async persist(show = false) {
    try {
      await save(this.w)
      this.autosave = 0
      if (show) {
        this.notice('已保存到本机')
        audio.play('save')
      }
      return true
    } catch {
      this.notice('保存失败，请导出备份并检查浏览器空间')
      return false
    }
  }
  update(dt: number) {
    const w = this.w,
      p = w.p,
      m = this.motion
    this.cool -= dt
    this.damage = Math.max(0, this.damage - dt)
    const swimming = m.swim
    const footstep = (s: string) => {
      if (s === 'water' && !m.under) this.island.ripple(p.x, p.z, m.run ? 1.4 : 0.95)
      audio.play(s)
    }
    for (let n = dt; n > 0.00001; n -= 1 / 60)
      m.update(Math.min(n, 1 / 60), p, this.camera, this, settings.bob, footstep, this.hurt)
    if (!swimming && m.swim && w.sec > 0.25) {
      this.island.ripple(p.x, p.z, 1.8)
      audio.play('splash')
    }
    let fire = 0,
      firePan = 0
    const rightX = Math.cos(p.yaw),
      rightZ = -Math.sin(p.yaw)
    for (const q of w.pieces)
      if ((q.kind === 'fire' && q.lit) || (q.kind === 'furnace' && q.fuel)) {
        const d = Math.hypot(dist(p, q), p.y - q.y)
        if (1 - d / 6 > fire) {
          fire = 1 - d / 6
          firePan = clamp(((q.x - p.x) * rightX + (q.z - p.z) * rightZ) / Math.max(0.55, d), -1, 1)
        }
      }
    this.heat = fire
    this.shelter = this.builder.sheltered(p.x, p.y, p.z)
    const alive = p.health > 0
    const wasLit = w.light
    survive(w, dt, m.run, m.swim, m.under, this.shelter, fire > 0.18, this.covered)
    if (wasLit && !w.light) this.notice(m.under ? '火把已被水浇灭' : '火把已熄灭')
    if (alive && p.health <= 0) {
      const causes: string[] = []
      healthDrain(p, causes)
      this.lethalCause = causes.join('、')
    }
    if (w.weather === 5 && Math.random() < 0.085 * dt) {
      w.flash = 1
      audio.play('thunder')
    }
    w.flash = Math.max(0, w.flash - dt * 2.7)
    for (const s of sites)
      if (!w.visited.includes(s.kind) && dist(p, s) < 24) {
        this.notice('发现　' + s.name)
        w.visited.push(s.kind)
      }
    const e = environment(w, m.under)
    e.sheltered = this.shelter
    this.island.update(dt, e)
    this.builder.update(dt, w.sec)
    // Resolve held strikes before a pending bite in the same simulation frame.
    if (this.held) this.useTool(true)
    this.life.update(dt, e, p.y)
    this.beacon.update(w)
    this.aim()
    this.hands.update(dt, this.plan ? '' : w.bag[w.slot]?.id || '', m.speed, settings.bob, w.light)
    const fish = this.angling.update(
      dt,
      this.hands,
      this.camera,
      !this.plan && !m.under && w.bag[w.slot]?.id === 'rod'
    )
    if (fish === 'bite') {
      this.island.ripple(this.angling.point.x, this.angling.point.z, 0.8)
      audio.play('splash')
    }
    if (fish === 'lost') this.notice('鱼线松了，重新抛竿试试')
    const waterLevel = water(p.x, p.z),
      amp = clamp(1 - Math.abs(p.y - waterLevel) * 0.16, 0, 1)
    if (amp && w.sec >= this.nextCoastSample) {
      this.nextCoastSample = w.sec + 0.18
      const dx = height(p.x - 4, p.z) - height(p.x + 4, p.z),
        dz = height(p.x, p.z - 4) - height(p.x, p.z + 4)
      const norm = Math.max(0.8, Math.hypot(dx, dz))
      this.coastX = dx / norm
      this.coastZ = dz / norm
    }
    audio.update(
      dt,
      e,
      waterLevel ? 0 : amp,
      waterLevel ? amp : 0,
      fire,
      firePan,
      clamp(this.coastX * rightX + this.coastZ * rightZ, -1, 1)
    )
    if (p.health <= 0) {
      this.angling.stop()
      this.open('dead')
    }
    if ((this.autosave += dt) > 45) {
      this.autosave = 0
      this.persist()
    }
  }
  dispose() {
    this.beacon.dispose()
    this.angling.dispose()
    this.island.dispose()
    this.builder.dispose()
    this.hands.dispose()
    this.life.dispose()
    this.scene.clear()
  }
}
