import { height, water, sites, seed, random, biome } from './land'
import { clamp } from './shared'
import type { World } from './world'
let cached: HTMLCanvasElement, old: number
const size = 960,
  span = 2240,
  scale = size / span
function terrain() {
  const map = document.createElement('canvas')
  map.width = map.height = size
  const c = map.getContext('2d')!,
    img = c.createImageData(size, size)
  const rand = random(seed ^ 0x18938)
  const prev = new Float32Array(size)
  for (let j = 0; j < size; j++) {
    let last = 0
    for (let i = 0; i < size; i++) {
      const x = (i - size / 2) / scale,
        z = (j - size / 2) / scale
      const h = height(x, z),
        w = water(x, z),
        d = h - w
      const rgba =
        d < 0
          ? d < -6
            ? [37, 68, 74]
            : [56, 100, 106]
          : d < 3
            ? [211, 189, 141]
            : h > 182
              ? [171, 159, 122]
              : h > 104
                ? [148, 143, 104]
                : [112, 132, 94]
      let t = Math.min(1.3, Math.max(0.56, 1 + (last + prev[i] - 2 * h) * 0.08 + (rand() - 0.5) * 0.09))
      if (d > 0 && Math.floor(last / 15) !== Math.floor(h / 15)) t *= 0.78
      if (d > 0 && d < 1) t *= 1.18
      const o = (j * size + i) * 4
      img.data[o] = rgba[0] * t
      img.data[o + 1] = rgba[1] * t
      img.data[o + 2] = rgba[2] * t
      img.data[o + 3] = 255
      prev[i] = last = h
    }
  }
  c.putImageData(img, 0, 0)
  c.strokeStyle = '#f9e3b522'
  for (let i = -1000; i <= 1000; i += 250) {
    let t = i * scale + size / 2
    c.beginPath()
    c.moveTo(0, t)
    c.lineTo(size, t)
    c.moveTo(t, 0)
    c.lineTo(t, size)
    c.stroke()
  }
  return map
}

type Point = { x: number; z: number }
const mapRange = span / 2,
  half = size / 2
const nearest = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.z - q.z)
export function atlas(canvas: HTMLCanvasElement, w: World) {
  if (!cached || old !== seed) {
    cached = terrain()
    old = seed
  }
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  let zoom = 1,
    cx = 0,
    cz = 0
  let drag: null | { x: number; z: number; u: number; v: number; moved: boolean } = null
  const $ = (id: string) => document.getElementById(id)!
  const home = w.pieces.find((p) => p.id === w.home)
  const project = (p: Point) => ({ x: (p.x - cx) * scale * zoom + half, z: (p.z - cz) * scale * zoom + half })
  function at(e: MouseEvent) {
    const rect = canvas.getBoundingClientRect()
    const u = ((e.clientX - rect.left) * size) / rect.width,
      v = ((e.clientY - rect.top) * size) / rect.height
    return { x: (u - half) / scale / zoom + cx, z: (v - half) / scale / zoom + cz, u, v }
  }
  function render() {
    const bound = mapRange - mapRange / zoom
    cx = clamp(cx, -bound, bound)
    cz = clamp(cz, -bound, bound)
    const origin = project({ x: -mapRange, z: -mapRange })
    c.drawImage(cached, origin.x, origin.z, size * zoom, size * zoom)
    c.strokeStyle = '#f9edbd24'
    c.lineWidth = 1
    const grid = zoom >= 6 ? 25 : zoom >= 2 ? 100 : 250
    if (zoom >= 2)
      for (let i = -1125; i <= 1125; i += grid) {
        const { x, z } = project({ x: i, z: i })
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x, size)
        c.moveTo(0, z)
        c.lineTo(size, z)
        c.stroke()
      }
    const me = project(w.p)
    if (w.way) {
      const to = project(w.way)
      c.setLineDash([6, 8])
      c.strokeStyle = '#ffe297dc'
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(me.x, me.z)
      c.lineTo(to.x, to.z)
      c.stroke()
      c.setLineDash([])
    }
    c.lineJoin = 'round'
    c.textBaseline = 'middle'
    const occupied: { x: number; y: number; w: number }[] = []
    function tag(p: Point, text: string, color: string, sym: string, left = false) {
      const { x, z } = project(p)
      if (x < -20 || x > size + 20 || z < -20 || z > size + 20) return
      c.font = 'bold 21px "Microsoft YaHei"'
      c.fillStyle = '#122c28'
      c.strokeStyle = color
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, z, sym ? 16 : 9, 0, 2 * Math.PI)
      c.fill()
      c.stroke()
      if (sym) {
        c.textAlign = 'center'
        c.fillStyle = color
        c.fillText(sym, x, z + 0.5)
      }
      if (!text) return
      c.font = '600 24px "Microsoft YaHei"'
      c.textAlign = 'left'
      const tw = c.measureText(text).width
      const tx = clamp(left ? x - 25 - tw : x + 25, 10, size - tw - 10)
      let ty = clamp(z + (left ? -13 : 0), 21, size - 21)
      for (
        let n = 0;
        n < 5 && occupied.some((t) => Math.abs(t.y - ty) < 31 && t.x + t.w + 6 > tx && tx + tw + 6 > t.x);
        n++
      )
        ty += z < size / 2 ? 33 : -33
      occupied.push({ x: tx, y: ty, w: tw })
      c.lineWidth = 6
      c.strokeStyle = '#112c29db'
      c.strokeText(text, tx, ty)
      c.fillStyle = color
      c.fillText(text, tx, ty)
    }
    for (const s of sites) {
      const seen = w.visited.includes(s.kind)
      tag(
        s,
        seen || s.kind === 'radio' ? s.name : '',
        seen ? '#f5d083' : '#fff3cd',
        seen ? '✓' : s.kind === 'radio' ? '台' : '?',
        s.kind === 'cabin'
      )
    }
    if (zoom >= 2.1)
      for (const p of w.pieces)
        if (p.kind === 'bench' || (p.kind === 'bed' && p !== home) || (p.kind === 'chest' && zoom >= 5)) {
          tag(
            p,
            zoom >= 5 ? (p.kind === 'bench' ? '工作台' : p.kind === 'bed' ? '床' : '储物箱') : '',
            '#f6d2a0',
            ''
          )
        }
    if (home) tag(home, '营地', '#bce3a1', '家', true)
    if (w.grave) tag(w.grave, '遗落物资', '#ff9978', '×')
    if (w.way) tag(w.way, '路标', '#ffe35d', '◆')
    c.save()
    c.translate(me.x, me.z)
    c.rotate(-w.p.yaw)
    c.fillStyle = '#fffdef'
    c.strokeStyle = '#163834'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(0, -20)
    c.lineTo(-12, 13)
    c.lineTo(0, 7)
    c.lineTo(12, 13)
    c.closePath()
    c.stroke()
    c.fill()
    c.restore()
    c.font = 'bold 22px "Microsoft YaHei"'
    c.textAlign = 'center'
    c.fillStyle = '#fff4cb'
    c.strokeStyle = '#122e29'
    c.lineWidth = 5
    c.strokeText('北', size - 53, 42)
    c.fillText('北', size - 53, 42)
    c.beginPath()
    c.moveTo(size - 53, 57)
    c.lineTo(size - 66, 98)
    c.lineTo(size - 53, 89)
    c.lineTo(size - 40, 98)
    c.closePath()
    c.stroke()
    c.fill()
    c.textAlign = 'left'
    const width = grid * scale * zoom
    c.fillStyle = '#102a2ac9'
    c.fillRect(16, 16, Math.max(115, width + 38), 58)
    c.fillStyle = '#f7edc1'
    c.fillRect(35, 58, width, 3)
    c.fillText(grid + ' 米', 34, 37)
    $('scale').textContent = zoom.toFixed(1) + ' 倍'
    $('where').textContent = w.way
      ? '路标　' + biome(w.way.x, w.way.z) + '　·　' + Math.round(nearest(w.p, w.way)) + ' 米'
      : '点击设置路标，罗盘会显示方向与距离'
  }
  function magnify(f: number, p: Point = { x: cx, z: cz }) {
    const next = clamp(zoom * f, 1, 12)
    cx = p.x - ((p.x - cx) * zoom) / next
    cz = p.z - ((p.z - cz) * zoom) / next
    zoom = next
    render()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    magnify(e.deltaY < 0 ? 1.32 : 1 / 1.32, at(e))
  }
  canvas.onpointerdown = (e) => {
    if (e.button === 2) {
      w.way = null
      render()
      return
    }
    const { u, v } = at(e)
    drag = { u, v, x: cx, z: cz, moved: false }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const { u, v } = at(e)
    if (Math.hypot(drag.u - u, drag.v - v) > 5) drag.moved = true
    if (!drag.moved) return
    cx = drag.x + (drag.u - u) / scale / zoom
    cz = drag.z + (drag.v - v) / scale / zoom
    render()
  }
  canvas.onpointerup = (e) => {
    if (!drag) return
    if (!drag.moved) {
      const p = at(e)
      const points = [home, w.grave, ...sites].filter((d): d is NonNullable<typeof d> => !!d)
      points.sort((a, b) => nearest(a, p) - nearest(b, p))
      const q = nearest(p, points[0]) < 18 / (scale * zoom) ? points[0] : p
      w.way = { x: clamp(q.x, -1110, 1110), z: clamp(q.z, -1110, 1110) }
    }
    drag = null
    render()
  }
  canvas.onpointercancel = () => {
    drag = null
  }
  $('map-in').onclick = () => magnify(1.6)
  $('map-out').onclick = () => magnify(1 / 1.6)
  $('map-me').onclick = () => {
    zoom = 5
    cx = w.p.x
    cz = w.p.z
    render()
  }
  $('map-all').onclick = () => {
    zoom = 1
    render()
  }
  $('map-reset').onclick = () => {
    w.way = null
    render()
  }
  for (const [id, pt] of [
    ['map-home', home],
    ['map-lost', w.grave],
    ['map-relay', sites.find((s) => s.kind === 'radio')],
  ] as const) {
    if (pt && $(id))
      $(id).onclick = () => {
        w.way = { x: pt.x, z: pt.z }
        render()
      }
  }
  render()
}
