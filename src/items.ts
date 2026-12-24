import type { Bag, Stack } from './shared.ts'
export type Cost = Record<string, number>
type Item = {
  name: string
  icon: string
  desc: string
  d?: number
  food?: number
  drink?: number
  hp?: number
  life?: number
}
export const items: Record<string, Item> = {}
function def(id: string, name: string, icon: string, desc: string, extra: Partial<Item> = {}) {
  items[id] = { name, icon, desc, ...extra }
}
def('wood', '木材', 'logs', '建造主材，亦可投入营火。')
def('branch', '树枝', 'stick', '海滩和林地可拾取，可做工具柄与钓竿。')
def('bark', '树皮', 'leaf', '加工绳索与火把。')
def('stone', '石头', 'rock', '基础工具、地基和炉灶的原料。')
def('gravel', '碎石', 'stone', '用于铺设农田，也可压成石块。')
def('fiber', '植物纤维', 'grass', '采集野草后可搓绳或织布。')
def('rope', '绳索', 'rope', '捆扎钓竿，制作水壶或木工锯。')
def('clay', '黏土', 'stone', '河岸矿泥，用于炉灶和水器。')
def('ore', '铁矿石', 'rock', '在熔炉中与煤炭一同冶炼。')
def('coal', '煤炭', 'rock', '冶炼铁矿的燃料，也能用来制作蓄电池。')
def('ingot', '金属锭', 'bar', '金属工具与无线电的原料。')
def('plank', '木板', 'board', '加工木材得到的精制建材。')
def('cloth', '布料', 'cloth', '缝制衣物，或搭配药草制作绷带。')
def('leather', '皮革', 'hide', '鞣制兽皮，可制成保温衣及水壶。')
def('feather', '羽毛', 'leaf', '钓鱼浮标与保温衣填充物。')
def('berry', '野果', 'berry', '酸甜多汁，可直接食用。', { food: 10, drink: 8, life: 48 })
def('mushroom', '蘑菇', 'cap', '可直接食用，烤熟后更耐饥。', { food: 7, life: 24 })
def('fish', '鲜鱼', 'fish', '可在火边烤熟，生食会生病。', { food: 9, life: 12 })
def('raw', '生肉', 'steak', '可在火边烤熟，生食会生病。', { food: 8, life: 12 })
def('meat', '熟肉', 'steak', '补充饱食与健康，也可以做成炖汤。', { food: 36, hp: 4, life: 48 })
def('water', '饮用水', 'drop', '恢复口渴值，也可用来灌溉。', { drink: 38 })
def('seed', '胡萝卜籽', 'seed', '在农田播种。', {})
def('grain', '小麦种子', 'seed', '在农田播种。')
def('carrot', '胡萝卜', 'carrot', '刚采收的根茎。', { food: 20, drink: 5, life: 72 })
def('wheat', '小麦', 'grass', '在炊具旁制成面包。')
def('bread', '麦香面包', 'bread', '适合长途远行。', { food: 44, life: 120 })
def('roast', '烤菌菇', 'cap', '烤至边缘微焦的蘑菇。', { food: 19, hp: 2, life: 36 })
def('stew', '山野炖汤', 'pot', '营养丰富，舒缓不适。', { food: 58, drink: 25, hp: 18, life: 32 })
def('axe', '石斧', 'axe', '左键砍伐树木。', { d: 64 })
def('pick', '石镐', 'pick', '左键开采岩石与矿脉。', { d: 72 })
def('saw', '木工锯', 'saw', '随身携带时可把原木锯成更多木板。', { d: 50 })
def('ironaxe', '铁斧', 'axe', '提高伐木效率。', { d: 200 })
def('ironpick', '铁镐', 'pick', '提高采矿效率。', { d: 200 })
def('torch', '火把', 'fire', '按 F 点燃或收起。陆地上缓慢取暖，潜入水下会熄灭。', { d: 540 })
def('rod', '钓竿', 'rod', '朝水面左键抛竿，浮漂下沉时再按左键收线。', { d: 42 })
def('bottle', '水壶', 'bottle', '在河湖岸边使用，采集饮用水。', { d: 60 })
def('coat', '保暖衣', 'coat', '留在行囊内自动保温。')
def('wire', '铜线', 'rope', '修复电路。可在遗迹中搜寻。')
def('battery', '蓄电池', 'battery', '向中继台供电，在废墟中可找到。')
def('part', '调谐器', 'radio', '修复中继台。搜查瞭望塔或沉船。')
def('herb', '药草', 'leaf', '少量恢复健康，也可包扎伤口。', { hp: 6 })
def('bandage', '绷带', 'bandage', '治疗伤势与食物中毒。', { hp: 32 })
export interface Recipe {
  out: string
  n: number
  c: Cost
  at: string
  tool?: string
}
export const recipes: Recipe[] = []
function r(out: string, c: Cost, n = 1, at = '', tool?: string) {
  recipes.push({ out, c, n, at, tool })
}
r('axe', { branch: 2, stone: 2 })
r('pick', { branch: 2, stone: 3 })
r('rope', { fiber: 2 })
r('rope', { bark: 2 })
r('plank', { wood: 1 }, 2)
r('plank', { wood: 1 }, 5, '', 'saw')
r('torch', { branch: 1, bark: 1 })
r('stone', { gravel: 2 })
r('cloth', { fiber: 3 })
r('rod', { branch: 2, rope: 1 })
r('rod', { branch: 1, feather: 1, fiber: 1 })
r('bandage', { herb: 1, cloth: 1 })
r('meat', { raw: 1 }, 1, 'fire')
r('meat', { fish: 1 }, 1, 'fire')
r('roast', { mushroom: 1 }, 1, 'fire')
r('bottle', { clay: 2, rope: 1 }, 1, 'fire')
r('bottle', { leather: 1, rope: 1 }, 1, 'bench')
r('saw', { stone: 2, wood: 1, rope: 1 }, 1, 'bench')
r('coat', { leather: 1, cloth: 2 }, 1, 'bench')
r('coat', { feather: 3, cloth: 3 }, 1, 'bench')
r('ingot', { ore: 2, coal: 1 }, 1, 'furnace')
r('ironaxe', { ingot: 2, wood: 1 }, 1, 'bench')
r('ironpick', { ingot: 2, wood: 1 }, 1, 'bench')
r('bread', { wheat: 2, water: 1 }, 1, 'pot')
r('stew', { meat: 1, carrot: 1, water: 1 }, 1, 'pot')
r('wire', { ingot: 1 }, 2, 'bench')
r('battery', { ingot: 2, coal: 3, clay: 1 }, 1, 'bench')
r('part', { ingot: 3, wire: 2 }, 1, 'bench')
export const radioCost = { wire: 2, battery: 1, part: 1 }
export const plans: Record<string, { name: string; c: Cost; icon: string; tip: string }> = {}
function plan(k: string, name: string, c: Cost, tip: string, icon = k) {
  plans[k] = { name, c, tip, icon }
}
plan('foundation', '地基', { wood: 3, stone: 1 }, '在平坦陆地落脚，连接相邻基座。')
plan('floor', '木地板', { wood: 2 }, '可拼接地板或铺设二层。')
plan('wall', '木墙', { wood: 2 }, '吸附到地板边缘。')
plan('window', '带窗墙', { wood: 2 }, '通风采光。', 'window')
plan('frame', '门框', { wood: 1 }, '保留入口。')
plan('door', '木门', { wood: 2 }, '按 E 开关木门。')
plan('roof', '坡屋顶', { wood: 2 }, '对准墙上缘封顶，按 R 旋转屋脊。')
plan('stairs', '楼梯', { wood: 3 }, '高端朝向邻格的二层木地板。')
plan('pillar', '柱子', { wood: 1 }, '在角落支撑上层。')
plan('fence', '围栏', { branch: 3 }, '划分院落边界。')
plan('platform', '平台', { wood: 3 }, '架空通道与露台。', 'floor')
plan('bench', '工作台', { wood: 3, branch: 1 }, '解锁木工与金属工具。')
plan('chest', '储物箱', { plank: 3 }, '按 E 整理储物。')
plan('bed', '床', { wood: 2, fiber: 3 }, '休息到清晨，同时设置重生点。')
plan('fire', '篝火', { branch: 2, stone: 2 }, '放置后自动点燃，可加木材续燃。')
plan('furnace', '熔炉', { clay: 3, stone: 4 }, '在炉旁冶炼金属。')
plan('farm', '农田', { wood: 2, gravel: 1 }, '选择种子播种，浇水促进生长。')
plan('lamp', '落地灯', { torch: 1, branch: 1 }, '按 E 开关。', 'fire')
plan('pot', '炊具', { stone: 2, clay: 2, wood: 1 }, '烘焙或炖煮食物。')
export const bag = (n = 45): Bag => Array(n).fill(null)
export const make = (id: string, n = 1, born = 0): Stack => ({
  id,
  n,
  ...(items[id].d ? { d: items[id].d } : {}),
  ...(items[id].life ? { born } : {}),
})
export const count = (b: Bag, id: string) => b.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0)
export const has = (b: Bag, c: Cost) => Object.entries(c).every(([id, n]) => count(b, id) >= n)
export const rotten = (s: Stack, t: number) => !!items[s.id].life && t - (s.born ?? 0) >= items[s.id].life!
export const usable = (b: Bag, id: string, t: number) =>
  b.reduce((n, s) => n + (s?.id === id && !rotten(s, t) ? s.n : 0), 0)
function sameQuality(a: Stack, b: Stack) {
  const life = items[a.id].life
  return a.id === b.id && a.d === undefined && (!life || Math.abs((a.born || 0) - (b.born || 0)) <= life * 0.2)
}
function merge(a: Stack, b: Stack) {
  if (!sameQuality(a, b) || a.n >= 99) return
  const n = Math.min(99 - a.n, b.n)
  a.n += n
  b.n -= n
  if (b.born !== undefined) a.born = Math.min(a.born ?? b.born, b.born)
}
export function put(b: Bag, s: Stack) {
  let a = { ...s }
  for (const t of b) if (t && a.n) merge(t, a)
  while (a.n) {
    let i = b.indexOf(null)
    if (i < 0) break
    const n = Math.min(a.d ? 1 : 99, a.n)
    b[i] = { ...a, n }
    a.n -= n
  }
  return a.n
}
export function use(b: Bag, i: number, n = 1) {
  if (b[i] && (b[i]!.n -= n) <= 0) b[i] = null
}
export function pay(b: Bag, c: Cost) {
  if (!has(b, c)) return false
  for (const [id, qty] of Object.entries(c)) {
    let left = qty
    for (let i = b.length - 1; i >= 0 && left; i--)
      if (b[i]?.id === id) {
        let n = Math.min(left, b[i]!.n)
        use(b, i, n)
        left -= n
      }
  }
  return true
}
export function move(a: Bag, i: number, b: Bag, j: number, half = false) {
  const s = a[i],
    t = b[j]
  if (!s || (i === j && a === b) || j < 0 || j >= b.length) return
  if (half) {
    if (s.n < 2 || (t && t.id !== s.id)) return
    let n = Math.floor(s.n / 2),
      part = { ...s, n }
    if (t) {
      merge(t, part)
      n -= part.n
    } else b[j] = part
    s.n -= n
  } else if (t && sameQuality(t, s)) {
    merge(t, s)
    if (!s.n) a[i] = null
  } else {
    a[i] = t
    b[j] = s
  }
}
export function wear(b: Bag, i: number, n = 1) {
  let s = b[i]
  if (s?.d !== undefined && (s.d -= n) <= 0) {
    b[i] = null
    return true
  }
  return false
}
export function craft(b: Bag, r: Recipe, at: Set<string>, t: number) {
  if (r.at && !at.has(r.at)) return '需要靠近' + plans[r.at].name + (r.at === 'fire' ? '并点燃' : '')
  if (r.tool && !count(b, r.tool)) return '缺少' + items[r.tool].name
  if (!has(b, r.c)) return '材料不足'
  if (Object.entries(r.c).some(([id, n]) => usable(b, id, t) < n)) return '新鲜食材不足，腐败食物不能烹饪'
  const a = structuredClone(b)
  for (const [id, n] of Object.entries(r.c)) {
    let need = n
    for (let k = a.length - 1; k >= 0 && need; k--) {
      const s = a[k]
      if (!s || s.id !== id || rotten(s, t)) continue
      const amount = Math.min(need, s.n)
      use(a, k, amount)
      need -= amount
    }
  }
  if (r.tool)
    wear(
      a,
      a.findIndex((s) => s?.id === r.tool)
    )
  if (put(a, make(r.out, r.n, t))) return '行囊已满'
  b.splice(0, b.length, ...a)
  return ''
}
