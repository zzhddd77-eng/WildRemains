import { valid } from '../src/storage.ts'
import { items, rotten, type Cost } from '../src/items.ts'
import type { Bag } from '../src/shared.ts'

// Keep only the counts required for comparison. Never initialize game storage
// or retain a reference to a chosen world after reading it.
type Totals = { amount: Cost; durability: Cost }
const zero = (): Totals => ({ amount: {}, durability: {} })
function sum(contents: Bag[], time: number) {
  const totals = zero()
  for (const slots of contents) {
    for (const s of slots) {
      if (!s || rotten(s, time)) continue
      totals.amount[s.id] = (totals.amount[s.id] || 0) + s.n
      if (s.d !== undefined) totals.durability[s.id] = (totals.durability[s.id] || 0) + Math.ceil(s.d)
    }
  }
  return totals
}
export function compareSupplies(refresh: () => void) {
  const el = (n: string) => document.getElementById(n)!
  const file = el('pack-file') as HTMLInputElement
  const chests = el('use-chests') as HTMLInputElement
  const status = el('pack-status'),
    initial = status.textContent
  let supplies: { bag: Totals; boxes: Totals } | null = null
  let request = 0
  function error() {
    el('pack-error').hidden = false
    el('pack-error').textContent =
      '无法读取。请选择游戏导出的 5 MB 以内的 JSON。' + (supplies ? '仍按原存档计算。' : '')
  }
  function read(text: string) {
    const w = valid(JSON.parse(text))
    const boxes = w.pieces.filter((p) => p.kind === 'chest' && p.items).map((p) => p.items!)
    const used = w.bag.filter(Boolean).length
    supplies = { bag: sum([w.bag], w.t), boxes: sum(boxes, w.t) }
    chests.checked = false
    el('pack-status').textContent = `${w.name}　·　第 ${Math.floor(w.t / 24) + 1} 天　·　行囊 ${used}/45 格`
    el('pack-scope').hidden = !boxes.length
    el('chest-total').textContent = '（' + boxes.length + ' 个）'
    el('open-pack').textContent = '更换存档'
    el('clear-pack').hidden = false
    el('demo-pack').hidden = true
    el('pack-error').hidden = true
    refresh()
  }
  el('open-pack').onclick = () => file.click()
  file.onchange = async () => {
    const current = file.files?.[0]
    if (!current) return
    file.value = ''
    const id = ++request
    try {
      if (current.size > 5_000_000) throw Error('size')
      const text = await current.text()
      if (id === request) read(text)
    } catch {
      if (id === request) error()
    }
  }
  el('demo-pack').onclick = () => {
    request++
    try {
      const link = document.querySelector<HTMLAnchorElement>('a[download="白石溪农庄-第四天.json"]')!
      const bytes = Uint8Array.from(atob(link.href.split(',')[1]), (c) => c.charCodeAt(0))
      read(new TextDecoder().decode(bytes))
    } catch {
      error()
    }
  }
  el('clear-pack').onclick = () => {
    request++
    supplies = null
    status.textContent = initial
    el('pack-scope').hidden = el('clear-pack').hidden = el('pack-error').hidden = true
    el('demo-pack').hidden = false
    el('open-pack').textContent = '对照我的存档'
    chests.checked = false
    refresh()
  }
  chests.onchange = refresh
  return {
    get active() {
      return supplies !== null
    },
    available(id: string, metric: keyof Totals = 'amount') {
      if (!supplies || !Object.hasOwn(items, id)) return 0
      return (supplies.bag[metric][id] || 0) + (chests.checked ? supplies.boxes[metric][id] || 0 : 0)
    },
  }
}
