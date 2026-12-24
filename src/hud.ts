import { icon } from './icons'
import { items, rotten, recipes, plans, usable } from './items'
import { Game, dist } from './game'
import { windupSeconds } from './life'
import { settings, weathers, day, format, healthDrain, type World } from './world'
import type { Stack } from './shared'
export const el = (id: string) => document.getElementById(id)!
// Small regeneration ticks should not make a seven point hit look like six.
export const shownHealth = (v: number) => (v > 0 ? Math.max(1, Math.round(v)) : 0)
export const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export function toast(text: string) {
  const node = document.createElement('div')
  const log = el('log')
  node.textContent = text
  log.prepend(node)
  if (log.children.length > 5) log.lastElementChild?.remove()
  setTimeout(() => node.remove(), 3400)
}
export const tile = (s: Stack | null, i: number, w: World, key = '', sel = false) => {
  const it = s ? items[s.id] : null
  const d = it?.d && s?.d ? s.d / it.d : 0,
    decay = s && rotten(s, w.t)
  const color = decay
    ? '#a68c66'
    : s?.id === 'water'
      ? '#99d5e8'
      : it?.food
        ? '#f0ad76'
        : it?.hp
          ? '#c3df94'
          : d
            ? '#e5c48b'
            : '#e4dac1'
  return `<div class="cell ${i === w.slot && !key.startsWith('c') ? 'on' : ''} ${sel ? 'sel' : ''}" ${key ? 'data-slot="' + key + '" draggable="' + !!s + '"' : ''}>${i < 9 && !key.startsWith('c') ? '<b>' + (i + 1) + '</b>' : ''}${it && s ? `<span style="color:${color}">${icon(it.icon)}</span>${s.n > 1 ? '<em>' + s.n + '</em>' : ''}${d ? '<i style="width:' + d * 88 + '%"></i>' : ''}${decay ? '<small>腐</small>' : ''}` : ''}</div>`
}
export function hud() {
  el('hud').innerHTML =
    `<div id="shade"></div><div id="day"></div><div id="bearing"><div id="ticks"></div><div id="pin"></div></div><div id="mission"></div><div id="reticle"></div><div id="threat"></div><div id="injury"></div><span id="prompt"></span><div id="vitals"></div><div id="bar"></div><div id="equipped"></div><div id="keys"><kbd>Tab</kbd> 行囊　<kbd>B</kbd> 建造　<kbd>M</kbd> 地图</div><div id="warnings"></div><div id="fps"></div>`
  let s = ''
  for (let j = -18; j <= 54; j++) {
    const k = (j + 36) % 36
    s += `<i style="left:${j * 34 + 600 + (j % 9 === 4 || j % 9 === -5 ? 17 : 0)}px">${['北', '东北', '东', '东南', '南', '西南', '西', '西北'][k / 4.5] || ({ 4: '东北', 13: '东南', 22: '西南', 31: '西北' } as any)[k] || ''}</i>`
  }
  el('ticks').innerHTML = s
  last = ''
}
let last = ''
const m = (id: string, s: string) => {
  const o = el(id)
  if (o.dataset.last !== s) {
    o.innerHTML = s
    o.dataset.last = s
  }
}
export function draw(g: Game, fps: number) {
  const w = g.w,
    p = w.p,
    angle = ((((-p.yaw / Math.PI) * 180) % 360) + 360) % 360
  el('ticks').style.transform = `translateX(${-600 - angle * 3.4}px)`
  const wp = w.way || w.grave
  if (wp) {
    const dx = (((Math.atan2(wp.x - p.x, p.z - wp.z) * 180) / Math.PI - angle + 900) % 360) - 180
    el('pin').style.transform = 'translateX(' + Math.max(-148, Math.min(148, dx * 3.4)) + 'px)'
    m('pin', '◆ ' + Math.round(dist(p, wp)) + 'm')
  } else m('pin', '')
  const state = g.motion.under
    ? '水下'
    : g.motion.swim
      ? '游泳'
      : g.motion.duck
        ? '蹲伏'
        : g.heat > 0.18
          ? '火边'
          : w.light
            ? '火把取暖'
            : g.shelter
              ? '屋檐下'
              : p.wet > 12
                ? '湿度 ' + Math.floor(p.wet) + '%'
                : ''
  m(
    'day',
    `${icon(w.weather >= 3 && w.weather <= 5 ? 'rain' : w.weather ? 'cloud' : w.t % 24 > 18.5 || w.t % 24 < 5.6 ? 'moon' : 'sun')}<div><strong>第 ${day(w.t)} 天　${format(w.t)}</strong><br>${weathers[w.weather]}　${p.temp.toFixed(1)} °C　${state}</div>`
  )
  const bar = w.slot + JSON.stringify(w.bag.slice(0, 9)) + Math.floor(w.t)
  if (bar !== last) {
    last = bar
    m(
      'bar',
      w.bag
        .slice(0, 9)
        .map((s, i) => tile(s, i, w))
        .join('')
    )
  }
  const s = w.bag[w.slot]
  m('equipped', s ? items[s.id].name + (s.d ? '　' + Math.ceil(s.d) + ' / ' + items[s.id].d : '') : '徒手')
  function ring(v: number, k: string, c: string) {
    return `<div style="--v:${v}%;--ink:${v < 22 ? '#ff7054' : c}"><span>${icon(k)}</span><b>${Math.ceil(v)}</b></div>`
  }
  m(
    'vitals',
    ring(shownHealth(p.health), 'heart', '#ed8874') +
      ring(p.food, 'food', '#efbb71') +
      ring(p.drink, 'drop', '#87d6e6') +
      ring(p.energy, 'bolt', '#c6d893')
  )
  const hazard = g.life.attacker
  if (hazard) {
    const pos = hazard.mesh.position
    const phi = Math.atan2(pos.x - p.x, p.z - pos.z) + p.yaw
    const direction = ['前方', '右前', '右侧', '右后', '后方', '左后', '左侧', '左前'][
      ((Math.round((phi * 4) / Math.PI) % 8) + 8) % 8
    ]
    const canStrike = s?.id.endsWith('axe') && !g.plan
    m(
      'threat',
      `<b>${direction} · ${hazard.kind === 'wolf' ? '灰狼扑咬' : '野猪冲撞'}</b><span>${canStrike ? '闪避或斧击打断' : '拉开距离'}</span>`
    )
    el('threat').style.setProperty('--ready', String(hazard.windup / windupSeconds))
  } else m('threat', '')
  const hit = g.injury
  m(
    'injury',
    hit && hit.until > w.sec ? hit.cause + '　<b>生命 −' + Math.max(0.1, +hit.loss.toFixed(1)) + '</b>' : ''
  )
  const draining: string[] = []
  healthDrain(p, draining)
  const warn = [
    p.oxygen < 99 ? '氧气 ' + Math.floor(p.oxygen) + '%' : '',
    p.health <= 30 ? '重伤' : '',
    p.food > 0 && p.food < 18 ? '饥饿' : '',
    p.drink > 0 && p.drink < 18 ? '口渴' : '',
    p.temp >= 33 && p.temp < 34 ? '体温偏低' : '',
    p.fatigue > 83 && p.fatigue < 100 ? '疲劳' : '',
    draining.length ? '<strong>持续掉血 · ' + draining.join('、') + '</strong>' : '',
  ].filter(Boolean)
  m('warnings', warn.join('　'))
  m('prompt', g.prompt())
  el('prompt').className = g.preview && !g.preview.ok ? 'bad' : ''
  el('shade').style.opacity = String(Math.max(g.damage, (25 - p.health) * 0.019))
  m('fps', settings.fps ? fps + ' 帧 / 秒' : '')
  let steps = [
    ['branch', '拾取树枝', '低头对准脚边的树枝，按 E'],
    ['stone', '收集石头', '拾取沙地上的灰色小石块'],
    ['axe', '制作石斧', '按 Tab 打开行囊，选择石斧'],
    ['wood', '收集木材', '选中石斧，对树干按住左键'],
    ['bench', '搭建工作台', '按 B 选择工作台，右键放置'],
    ['foundation', '安营扎寨', '用 B 铺设地基，沿边缘建墙'],
    ['bed', '安放床铺', '采集植物纤维，建床后按 E 休息'],
  ]
  const step = w.signal || w.notes.length >= 2 ? undefined : steps.find((a) => !w.milestones.includes(a[0]))
  const track = recipes[w.pinned],
    target = g.plan ? plans[g.plan] : null
  if (target || (track && !w.milestones.includes('hide'))) {
    const obj = target || track
    const ingredients = Object.entries(obj.c)
      .map(([k, n]) => {
        const available = usable(w.bag, k, w.t)
        return `<span class="${available < n ? 'bad' : ''}">${items[k].name} ${available}/${n}</span>`
      })
      .join('　')
    const name = target?.name || items[track.out].name
    const at = !target && track.at ? '　·　' + plans[track.at].name : ''
    m('mission', `<small>${target ? '正在建造' : '配方追踪' + at}</small><b>${name}</b>${ingredients}`)
  } else
    m(
      'mission',
      !w.milestones.includes('hide')
        ? step
          ? `<small>荒岛手记　${steps.indexOf(step) + 1} / 7</small><b>${step[1]}</b>${step[2]}`
          : w.signal
            ? ''
            : `<small>可选目标</small><b>${w.repaired ? '调谐并发报' : '重启北峰中继台'}</b>按 M 查看手记与航标`
        : ''
    )
}
