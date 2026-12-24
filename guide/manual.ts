import { items, plans, recipes, radioCost, type Cost } from '../src/items.ts'
import { icon, mark } from '../src/icons.ts'
import { compareSupplies } from './stock.ts'

type Kind = 'item' | 'plan' | 'recipe'
interface Entry {
  key: string
  name: string
  symbol: string
  text: string
  desc: string
  costs: Cost
  extra?: string
  out?: string
  qty?: number
  at?: string
  tool?: string
}

const get = (id: string) => document.getElementById(id)!
const query = get('query') as HTMLInputElement
get('brand').innerHTML = mark
for (const el of document.querySelectorAll<HTMLElement>('[data-icon]')) el.innerHTML = icon(el.dataset.icon!)
const keys = [
  ['W A S D', '移动'],
  ['鼠标|方向键', '观察'],
  ['Shift', '奔跑'],
  ['空格', '跳跃 / 上浮'],
  ['C|Ctrl', '蹲伏 / 下潜'],
  ['E', '交互 / 拾取'],
  ['左键', '使用 / 取消预览'],
  ['右键', '放置 / 交互'],
  ['1–9|滚轮', '切换快捷格'],
  ['Tab', '行囊与制作'],
  ['B', '建造目录'],
  ['R', '旋转构件'],
  ['X', '修理与拆除'],
  ['G', '给篝火添柴'],
  ['F', '点燃或收起火把'],
  ['M', '地图与手记'],
  ['H', '切换引导提示'],
  ['F2', '保存无界面风景照'],
  ['Esc', '暂停 / 返回'],
]
get('keys').innerHTML = keys
  .map(
    ([k, v]) =>
      `<div class="keys"><i>${k
        .split('|')
        .map((part) => `<kbd>${part}</kbd>`)
        .join(' ')}</i><span>${v}</span></div>`
  )
  .join('')
const costText = (c: Cost) =>
  Object.entries(c)
    .map(([id, n]) => items[id].name + ' × ' + n)
    .join('　')
function station(at?: string) {
  return at ? (at === 'fire' ? '燃烧的篝火' : plans[at].name) : ''
}
const groups: Record<Kind, Entry[]> = {
  recipe: recipes.map((r, i) => ({
    key: 'r' + i,
    name: items[r.out].name,
    symbol: items[r.out].icon,
    text: costText(r.c),
    desc: r.tool
      ? '需随身携带' + items[r.tool].name + '，每次消耗 1 耐久。'
      : r.at
        ? '需靠近' + station(r.at) + '。'
        : '随身制作',
    costs: r.c,
    out: r.out,
    qty: r.n,
    extra: '× ' + r.n,
    at: r.at,
    tool: r.tool,
  })),
  plan: Object.entries(plans).map(([key, p]) => ({
    key,
    name: p.name,
    symbol: p.icon,
    text: costText(p.c),
    desc: p.tip,
    costs: p.c,
  })),
  item: Object.entries(items).map(([key, m]) => ({
    key,
    name: m.name,
    symbol: m.icon,
    text: m.desc,
    costs: {},
    desc: [
      m.d && '耐久 ' + m.d,
      m.food && '饱食 +' + m.food,
      m.drink && '水分 +' + m.drink,
      m.hp && '健康 +' + m.hp,
      m.life && '保鲜 ' + m.life + ' 小时',
    ]
      .filter(Boolean)
      .join('　'),
  })),
}
const beacon: Entry = {
  key: 'beacon',
  name: '修复中继台',
  symbol: 'radio',
  text: costText(radioCost),
  desc: '',
  costs: radioCost,
}
const register = new Map([...groups.recipe, ...groups.plan, beacon].map((e) => [e.key, e]))
const counts = new Map<string, number>()
const stock = compareSupplies(refresh)
let selected: Kind = 'recipe'
const filters = document.querySelectorAll<HTMLButtonElement>('#filters button')
function render() {
  const words = query.value.trim().split(/\s+/)
  const rows = groups[selected].filter((e) =>
    words.every((word) => (e.name + ' ' + e.text + ' ' + e.desc).includes(word))
  )
  get('total').textContent = '共 ' + rows.length + ' 项'
  get('rule').textContent =
    selected === 'item' ? '物品效果与用途' : selected === 'recipe' ? '单次用料　/　次数' : '每件用料　/　数量'
  get('entries').innerHTML =
    rows
      .map(
        (e) => `<div class="row"><span class="glyph">${icon(e.symbol)}</span>
 <div><h3>${e.name}${e.extra ? '<span>' + e.extra + '</span>' : ''}</h3><p>${e.text}</p>${e.desc ? '<p class="desc">' + e.desc + '</p>' : ''}</div>
 ${
   selected === 'item'
     ? ''
     : `<div class="count" data-key="${e.key}">
 <button data-step="-1" aria-label="减少${e.name}">−</button><output></output><button data-step="1" aria-label="添加${e.name}">＋</button></div>`
 }</div>`
      )
      .join('') || '<p class="empty">没有匹配项。可试试“木材”或“篝火”。</p>'
  get('entries').scrollTop = 0
  refresh()
}
function selectTab(kind: Kind) {
  selected = kind
  for (const b of filters) {
    const active = b.dataset.kind === kind
    b.setAttribute('aria-pressed', String(active))
    b.classList.toggle('active', active)
  }
  query.value = ''
  render()
}
function refresh() {
  for (const row of document.querySelectorAll<HTMLElement>('.count')) {
    const n = counts.get(row.dataset.key!) || 0
    row.querySelector('output')!.textContent = String(n)
    row.querySelectorAll('button').forEach((b) => (b.disabled = b.dataset.step === '1' ? n >= 99 : n === 0))
  }
  const materials: Cost = {}
  const tools: Cost = {}
  const facilities = new Set<string>()
  const names: string[] = []
  for (const [k, n] of counts) {
    const e = register.get(k)!
    const title = e.name + (e.out ? ' × ' + e.qty + '（' + e.text + '）' : '')
    names.push(
      `<div class="pick"><span>${title}</span><b>${n}${e.out ? ' 次' : ' 件'}</b><button data-remove="${k}" aria-label="移除${e.name}">×</button></div>`
    )
    for (const [id, qty] of Object.entries(e.costs)) materials[id] = (materials[id] || 0) + n * qty
    if (e.out) materials[e.out] = (materials[e.out] || 0) - n * e.qty!
    if (e.at) facilities.add(station(e.at))
    if (e.tool) tools[e.tool] = (tools[e.tool] || 0) + n
  }
  for (const [t, uses] of Object.entries(tools)) {
    const held = stock.active ? '，现有 ' + stock.available(t, 'durability') + ' 耐久' : ''
    facilities.add(items[t].name + '（需 ' + uses + ' 耐久' + held + '）')
  }
  get('order').innerHTML = names.join('') || '<p>备料单为空。选择上方示例，或在目录里点 ＋。</p>'
  const needed = Object.entries(materials).filter(([, n]) => n > 0)
  if (stock.active && needed.length) {
    let missing = 0
    const table = needed
      .map(([id, n]) => {
        const have = stock.available(id),
          gap = Math.max(n - have, 0)
        if (gap) missing++
        return `<tr data-material="${id}" data-gap="${gap}"><td>${icon(items[id].icon)}${items[id].name}</td><td>${n}</td><td>${have}</td><td><b class="${gap ? '' : 'enough'}">${gap || '足够'}</b></td></tr>`
      })
      .join('')
    get('need').innerHTML =
      `<h4>${missing ? '还缺 ' + missing + ' 种材料' : '材料已备齐'}</h4><table aria-label="已选存档的材料余缺"><thead><tr><th>材料</th><th>需用</th><th>现有</th><th>还缺</th></tr></thead><tbody>${table}</tbody></table>` +
      (facilities.size ? '<p>需备好 ' + [...facilities].join('、') + '</p>' : '')
  } else
    get('need').innerHTML = needed.length
      ? `<h4>材料合计</h4><ul>${needed.map(([id, n]) => `<li data-material="${id}">${icon(items[id].icon)}${items[id].name}<b>${n}</b></li>`).join('')}</ul>${facilities.size ? '<p>需备好 ' + [...facilities].join('、') + '</p>' : ''}`
      : ''
  ;(get('reset') as HTMLButtonElement).disabled = !counts.size
}
function setCount(key: string, n: number) {
  if (n <= 0) counts.delete(key)
  else counts.set(key, Math.min(99, n))
  refresh()
}
for (const b of filters) {
  const kind = b.dataset.kind as Kind
  b.textContent = { recipe: '制作', item: '物品', plan: '建造' }[kind] + '　' + groups[kind].length
  b.onclick = () => selectTab(kind)
}
query.addEventListener('input', render)
get('entries').onclick = (ev) => {
  const b = (ev.target as Element).closest<HTMLElement>('[data-step]')
  if (!b) return
  const key = b.parentElement!.dataset.key!
  setCount(key, (counts.get(key) || 0) + Number(b.dataset.step))
}
get('order').onclick = (ev) => {
  const k = (ev.target as HTMLElement).dataset.remove
  if (k) setCount(k, 0)
}
get('reset').onclick = () => {
  counts.clear()
  refresh()
}
function preset(list: Cost, kind: Kind) {
  counts.clear()
  for (const [key, n] of Object.entries(list)) {
    const id = register.has(key) ? key : groups.recipe.find((e) => e.out === key)!.key
    counts.set(id, n)
  }
  get('order').scrollTop = 0
  selectTab(kind)
}
function hut() {
  preset(
    { foundation: 1, wall: 2, window: 1, door: 1, roof: 1, plank: 2, chest: 1, bed: 1, bench: 1, fire: 1 },
    'plan'
  )
}
get('hut').onclick = hut
const loft = () =>
  preset(
    {
      foundation: 2,
      wall: 2,
      window: 3,
      door: 2,
      floor: 1,
      stairs: 1,
      roof: 1,
      bench: 1,
      plank: 2,
      chest: 1,
      bed: 1,
    },
    'plan'
  )
get('loft').onclick = loft
get('loftList').onclick = loft
const views = [
  ['17-松风小楼', get('houseName').innerText, get('houseText').innerText, get('houseCaption').innerText],
  [
    '',
    '南北两格，出入口错开',
    '先在北面铺一块地基，站到上面，瞄准南边约三米处吸附第二块。北格的西侧装木墙，北侧装窗墙，东侧装木门。南格留给楼梯。把工作台放在北窗下面，留出从东侧进出的路。',
    '上北下南。青色线段是窗，金色弧线是门的开启方向。每格边长 3 米。',
  ],
  [
    '18-外楼梯',
    '先铺楼板，再接楼梯',
    '从一楼瞄准墙上部，放一块木地板。转身瞄准南面地基中央，按 R 让楼梯的高端朝北。出东门绕到楼梯脚下。坡地上的地基有时高出地面一截，按空格跳上去，再向前走。',
    '楼梯向北上升 2.7 米。脚下用地基承托，顶端和二层木地板平齐。',
  ],
  [
    '19-二楼卧室',
    '给门和床之间留一条路',
    '进入二层，瞄准离边缘约一掌宽的楼板，围上西墙、北窗、东窗和南门。瞄准墙上部封顶。在东北角放箱子，按 R 把床转成长边贴西墙。对床按 E 休息到天亮。',
    '箱子里有 8 份树皮。从北窗能看到林间的守林人小屋。',
  ],
]
const switches = document.querySelectorAll<HTMLButtonElement>('[data-house]')
for (const b of switches)
  b.onclick = () => {
    const [photo, title, text, caption] = views[Number(b.dataset.house)]
    for (const btn of switches) btn.setAttribute('aria-pressed', String(btn === b))
    get('houseName').textContent = title
    get('houseText').textContent = text
    get('houseCaption').textContent = caption
    get('housePhoto').hidden = !photo
    get('floorPlan').toggleAttribute('hidden', !!photo)
    if (photo) {
      const shot = get('houseShot') as HTMLImageElement
      shot.alt = caption
      shot.src = 'screenshots/' + photo + '.jpg'
      ;(get('housePhoto') as HTMLAnchorElement).href = shot.src
    }
  }
get('kit').onclick = () => preset({ axe: 1, pick: 1, torch: 1 }, 'recipe')
get('radio').onclick = () => preset({ ingot: 7, wire: 2, battery: 1, part: 1, beacon: 1 }, 'recipe')
hut()
