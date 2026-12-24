import * as T from 'three'
import './style.css'
import { restore, initStorage, recovery, renameWorld } from './storage'
import { Lens } from './lens'
import { Pointer } from './pointer'
import { tuningDisplay, strength } from './radio'
import { Game, audio } from './game'
import { el, hud, toast, draw } from './hud'
import * as ui from './panels'
import { atlas } from './atlas'
import { height, setSeed } from './land'
import { plans, recipes, craft, move, put, bag, items } from './items'
import { list, read, create, settings, defaults, environment, importWorld, exportWorld, erase } from './world'
import type { Bag } from './shared'

const view = el('view') as HTMLCanvasElement,
  screen = el('screen'),
  tip = el('tip')
const gl = view.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
if (!gl) {
  el('boot').textContent = '未能启动 WebGL 2。请开启硬件加速，使用新版 Edge 或 Chrome 重新打开。'
  throw Error('WebGL2')
}
const renderer = new T.WebGLRenderer({ canvas: view, context: gl, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
const lens = new Lens(renderer)
renderer.info.autoReset = false
let game: Game | null = null,
  background: Game | null = null,
  page = 'menu',
  chosen = '',
  from = '',
  confirmId = '',
  renameId = '',
  note = '',
  last = performance.now(),
  fps = 0,
  frames = 0,
  next = last,
  menuTime = 0,
  category = 'all',
  lastDraw = 0
function size() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45) * [0.72, 0.88, 1][settings.quality])
  renderer.setSize(innerWidth, innerHeight, false)
  for (const g of [game, background])
    if (g) {
      g.camera.aspect = innerWidth / innerHeight
      g.camera.updateProjectionMatrix()
    }
}
function configure() {
  try {
    localStorage.setItem('wr.settings', JSON.stringify(settings))
  } catch {}
  audio.setVolume(settings.volume)
  renderer.shadowMap.enabled = settings.shadow !== 0
  for (const g of [game, background])
    if (g) {
      g.island.configure(settings.quality, settings.distance, settings.shadow)
      if (g === game) g.camera.fov = settings.fov
    }
  size()
  lens.configure(settings.quality, settings.lens)
  if (game && page) {
    game.island.update(0, environment(game.w, game.motion.under))
    renderer.info.reset()
    lens.render(game.scene, game.camera, environment(game.w, game.motion.under))
  }
}
function landscape() {
  if (background) return
  setSeed(7124)
  const w = create('海岸', 7124)
  w.t = 6.9
  background = new Game(
    w,
    () => {},
    () => {}
  )
  const c = background.camera
  c.fov = 55
  c.updateProjectionMatrix()
  c.position.set(-0.5, height(-0.5, 780.4) + 1.35, 780.4)
  c.remove(...c.children)
}
const pointer = new Pointer(
  view,
  () => !page && !!game,
  (x, y) => {
    if (game) game.motion.look(game.w.p, x, y, settings.sens)
  },
  (button, down) => {
    if (!game) return
    if (!down) {
      game.held = false
      return
    }
    if (button === 2) game.place()
    if (button === 0) {
      if (game.plan) {
        game.plan = ''
        game.aim()
      } else {
        game.held = true
        game.useTool()
      }
    }
  },
  () => {
    if (game) {
      game.plan = ''
      game.aim()
      show('pause')
    }
  }
)
function lock() {
  pointer.lock()
}
function show(which: string) {
  category = 'all'
  page = which
  tip.textContent = ''
  chosen = ''
  from = ''
  el('hud').hidden = !!page
  screen.className = page === 'menu' || page === 'cover' ? 'homepage' : ''
  if (game) {
    game.motion.keys.clear()
    game.motion.pushJump = game.held = false
  }
  if (!page) {
    screen.innerHTML = ''
    last = performance.now()
    audio.start()
    lock()
    return
  }
  pointer.free()
  if (!game) landscape()
  audio.pause()
  renderUI()
}
function renderUI() {
  let html = '',
    scroll = screen.querySelector('.scroll')?.scrollTop || 0
  switch (page) {
    case 'menu':
    case 'cover':
      html = ui.menu(page)
      break
    case 'new':
      html = ui.newWorld()
      break
    case 'help':
      html = ui.help()
      break
    case 'saves':
      html = ui.archives(confirmId)
      break
    case 'rename':
      html = ui.rename(read(renameId))
      break
    case 'settings':
      html = ui.options()
      break
    case 'pause':
      html = ui.pause(game!.w, game!.embedded)
      break
    case 'bag':
    case 'chest':
      html = ui.inventory(game!, page === 'chest', chosen, category)
      break
    case 'build':
      html = ui.building(game!)
      break
    case 'map':
      html = ui.mapPanel(game!.w)
      break
    default:
      html = ui.dialogue(page, game!, note)
  }
  screen.innerHTML = html
  if (page === 'rename') (el('world-title') as HTMLInputElement).select()
  if (page === 'map') atlas(el('atlas') as HTMLCanvasElement, game!.w)
  if (page === 'radio') tuningDisplay(game!.w)
  if (page === 'bag' || page === 'chest') screen.querySelector('.scroll')?.scrollTo(0, scroll)
}
function back() {
  if (!page) {
    if (game?.plan) {
      game.plan = ''
      game.aim()
      lock()
      return
    }
    return show('pause')
  }
  if (page === 'dead') return
  if (page === 'settings') configure()
  if (page === 'note' && note) {
    note = ''
    return show('map')
  }
  if (page === 'rename') return show('saves')
  if (!game) return show('menu')
  if (['help', 'settings', 'saveFailed'].includes(page)) return show('pause')
  show('')
}
function enter(id?: string) {
  const w = id
    ? read(id)
    : create(
        (el('name') as HTMLInputElement).value.trim() || '潮汐岛',
        Number((el('seed') as HTMLInputElement).value)
      )
  background?.dispose()
  background = null
  setSeed(w.seed)
  game = new Game(w, toast, show)
  hud()
  configure()
  game.update(0.001)
  draw(game, 0)
  if (!id) game.persist()
  show(w.p.health > 0 ? '' : 'dead')
}
function get(key: string): [Bag, number] {
  return [key.startsWith('c') ? game!.focus!.items! : game!.w.bag, Number(key.slice(1))]
}
function transfer(key: string) {
  if (page !== 'chest' || !key) return
  const [b, i] = get(key),
    a = b[i]
  if (!a) return
  const n = put(key.startsWith('b') ? game!.focus!.items! : game!.w.bag, a)
  if (n) a.n = n
  else b[i] = null
}
function split(key: string) {
  if (!key) return
  const [b, i] = get(key),
    j = b.indexOf(null)
  if (j === -1) return toast('需要一个空格')
  if ((b[i]?.n || 0) < 2) return toast('无法拆分')
  move(b, i, b, j, true)
}
async function action(command: string, bulk = false) {
  const [act, id] = command.split(':'),
    g = game!,
    w = g?.w
  switch (act) {
    case 'new':
    case 'menu':
    case 'settings':
    case 'help':
    case 'cover':
    case 'build':
      return show(act)
    case 'saves':
      confirmId = ''
      return show(act)
    case 'back':
      return back()
    case 'continue':
      return enter(list()[0].id)
    case 'load':
      return enter(id)
    case 'backup':
      return exportWorld(read(id))
    case 'rename':
      confirmId = ''
      renameId = id
      return show('rename')
    case 'export':
      return exportWorld(w)
    case 'import':
      return el('file').click()
    case 'restore':
      try {
        await restore(id)
        toast('已将上一次保存恢复为独立副本')
      } catch {
        toast('恢复失败，请检查存储空间')
      }
      if (page !== 'saves') return
      break
    case 'del':
      confirmId = id
      break
    case 'erase':
      if (confirmId === id) {
        try {
          await erase(id)
        } catch {
          toast('未能删除存档，原记录已保留')
        }
        confirmId = ''
        if (page !== 'saves') return
      }
      break
    case 'save':
      if (!(await g.persist(true)) && g === game && page === 'pause') show('saveFailed')
      return
    case 'resume':
      return show('')
    case 'unstick':
      if (page !== 'pause' || !g.embedded) return
      if (!g.unstick()) return toast('附近没有安全落脚点，请导出当前存档后尝试恢复上次存档')
      show('')
      return toast('已移到附近的安全位置')
    case 'leave':
    case 'discard':
      if (act === 'discard' && page !== 'saveFailed') return
      if (act === 'leave') {
        const panel = screen.firstElementChild
        const saved = await g.persist()
        // A pending write cannot close a world the player has already resumed.
        if (game !== g || screen.firstElementChild !== panel) return
        if (!saved) return show('saveFailed')
      }
      g.dispose()
      game = null
      el('log').innerHTML = ''
      return show('menu')
    case 'reset':
      Object.assign(settings, defaults)
      configure()
      break
    case 'fullscreen':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('浏览器未允许全屏，请尝试 F11'))
      return
    case 'note':
      note = id
      return show('note')
    case 'clear':
      w.way = null
      break
    case 'sleepNow':
      return g.sleep()
    case 'install':
    case 'transmit':
      return g.radio(act === 'transmit')
    case 'respawn':
      return g.respawn()
    case 'repair':
    case 'dismantle':
      return g.manage(act === 'repair')
    case 'plan':
      g.plan = id
      g.rot = 0
      g.aim()
      return show('')
    case 'filter':
      category = id
      screen.querySelector('.scroll')?.scrollTo(0, 0)
      break
    case 'craft': {
      const r = recipes[+id]
      let made = 0
      for (let j = 0; j < (bulk ? 5 : 1); j++) {
        const reason = craft(w.bag, r, g.stations(), w.t)
        if (reason) {
          if (!made) return toast(reason)
          break
        }
        made += r.n
      }
      if (r.at === 'furnace' && r.c.coal) g.stokeKiln((made / r.n) * r.c.coal)
      g.mark(r.out)
      audio.play('craft')
      const i = w.bag.findIndex((s) => s?.id === r.out)
      if (items[r.out].d && i >= 0 && i < 9) w.slot = i
      toast('制成　' + items[r.out].name + ' ×' + made)
      break
    }
    case 'sort': {
      const rest = bag(36)
      for (const t of w.bag
        .slice(9)
        .filter((t) => !!t)
        .sort((a, b) => items[a.id].name.localeCompare(items[b.id].name, 'zh')))
        put(rest, t)
      w.bag.splice(9, 36, ...rest)
      chosen = ''
      toast('已整理，保留快捷栏')
      break
    }
    case 'transfer':
      transfer(chosen)
      break
    case 'takeall':
      g.focus!.items!.forEach((_, i) => transfer('c' + i))
      break
    case 'split':
      split(chosen)
      break
    case 'eat':
    case 'drop': {
      if (!chosen.startsWith('b')) return toast('请先选择行囊物品')
      const [b, i] = get(chosen),
        s = b[i]
      if (!s) return
      if (act === 'drop') {
        g.drop(s)
        b[i] = null
        toast('已放在脚边')
      } else if (items[s.id].food || items[s.id].hp || items[s.id].drink) g.consume(i)
      else {
        if (i >= 9) move(b, i, b, w.slot)
        else w.slot = i
        toast('已装备到快捷栏 ' + (w.slot + 1))
      }
      break
    }
  }
  tip.textContent = ''
  renderUI()
}
screen.onsubmit = async (e) => {
  e.preventDefault()
  if (page === 'new') return enter()
  if (page !== 'rename') return
  const input = el('world-title') as HTMLInputElement
  if (!input.value.trim()) {
    input.select()
    return toast('请输入世界名称')
  }
  try {
    await renameWorld(renameId, input.value)
    if (input.isConnected) show('saves')
    toast('世界名称已保存')
  } catch {
    toast('改名失败，原存档已保留')
  }
}
screen.oninput = (e) => {
  const a = e.target as HTMLInputElement,
    k = a.dataset.opt
  if (a.id === 'tuner' && game && page === 'radio') {
    const before = strength(game.w)
    game.w.tuning = Number(a.value)
    tuningDisplay(game.w)
    if (before < 87 && strength(game.w) >= 87) {
      audio.start()
      audio.play('save')
    }
    return
  }
  if (!k) return
  const v = a.type === 'checkbox' ? a.checked : +a.value
  Object.assign(settings, { [k]: v })
  if (a.type === 'range') a.nextElementSibling!.textContent = a.value
  if (k === 'volume') audio.setVolume(settings.volume)
}
screen.onchange = async (e) => {
  const o = e.target as HTMLInputElement
  if (o.id === 'file' && o.files?.length) {
    try {
      if (o.files[0].size > 5e6) throw Error()
      await importWorld(await o.files[0].text())
      toast('已导入独立副本')
      if (page === 'saves') renderUI()
    } catch {
      toast('导入失败，请检查文件与存储空间')
      o.value = ''
    }
  }
}
const cell = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('[data-slot]')?.dataset.slot || ''
screen.onclick = (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a) return action(a, e.shiftKey)
  const k = cell(e)
  if (k) {
    if (e.shiftKey) transfer(k)
    else chosen = k
    tip.textContent = ''
    renderUI()
  }
}
screen.onmousemove = (e) => {
  const k = cell(e)
  if (k && !from) {
    const [b, i] = get(k),
      s = b[i]
    if (s) {
      tip.innerHTML = ui.info(s, game!.w.t)
      tip.style.left = Math.min(innerWidth - 290, e.clientX + 14) + 'px'
      tip.style.top = Math.min(innerHeight - tip.offsetHeight - 10, e.clientY + 14) + 'px'
      return
    }
  }
  tip.textContent = ''
}
screen.ondragstart = (e) => {
  from = cell(e)
  if (!from) return e.preventDefault()
  e.dataTransfer!.setData('text/plain', from)
  tip.textContent = ''
}
screen.ondragover = (e) => {
  if (from) e.preventDefault()
}
screen.ondrop = (e) => {
  e.preventDefault()
  const k = cell(e)
  if (from && k) {
    move(...get(from), ...get(k), e.shiftKey)
    chosen = k
    renderUI()
  }
  from = ''
}
screen.ondragend = () => {
  from = ''
}
document.oncontextmenu = (e) => {
  e.preventDefault()
  const key = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (page === 'bag' && game && key?.startsWith('craft:')) {
    const i = Number(key.split(':')[1]),
      w = game.w
    w.pinned = w.pinned === i ? -1 : i
    toast(w.pinned === -1 ? '已取消追踪' : '正在追踪　' + items[recipes[i].out].name)
    return renderUI()
  }
  const k = cell(e)
  if (k) {
    split(k)
    tip.textContent = ''
    renderUI()
  }
}
document.onfullscreenchange = () => {
  if (page === 'settings') renderUI()
}
window.onblur = () => {
  if (!page && game) show('pause')
}
document.onvisibilitychange = () => {
  if (document.hidden && game) {
    if (!page) show('pause')
    game.persist()
  }
}
window.onpagehide = () => game?.persist()
window.onresize = size
// Render once in the key event. Capture before WebGL discards its drawing buffer
// and restore only the objects that were visible. Torch lighting stays in the shot.
let takingPhoto = false
function photograph(g: Game) {
  if (takingPhoto) return
  const foreground = [...g.hands.foreground, g.angling.shape, g.builder.ghost].filter((o) => o.visible)
  const name =
    '荒野余生_' + g.w.seed + '_' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-') + '.png'
  takingPhoto = true
  try {
    for (const o of foreground) o.visible = false
    lens.render(g.scene, g.camera, environment(g.w, g.motion.under))
    view.toBlob((blob) => {
      takingPhoto = false
      if (!blob) return toast('照片保存失败，请稍后重试')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 15000)
      toast('已生成风景照　·　请查看浏览器下载')
    }, 'image/png')
  } catch {
    takingPhoto = false
    toast('照片保存失败，请检查浏览器权限')
  } finally {
    for (const o of foreground) o.visible = true
  }
}
window.onkeydown = (e) => {
  const k = e.code
  if (k === 'Escape' && !e.repeat) {
    e.preventDefault()
    back()
    return
  }
  const g = game
  if (!g) return
  if (!page && k.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) {
    if (k === 'Tab') e.preventDefault()
    return
  }
  if (
    k === 'Tab' ||
    (!page && ['Space', 'ControlLeft', 'ShiftLeft', 'KeyW', 'KeyS', 'KeyD', 'KeyA'].includes(k))
  )
    e.preventDefault()
  if (page) {
    if (
      (k === 'Tab' && ['bag', 'chest'].includes(page)) ||
      (k === 'KeyB' && page === 'build') ||
      (k === 'KeyM' && page === 'map')
    )
      back()
    else if (k === 'KeyB' && page === 'bag') show('build')
    return
  }
  if (k === 'F2') {
    e.preventDefault()
    return photograph(g)
  }
  g.motion.keys.add(k)
  if (k === 'Space') g.motion.pushJump = true
  if (/^Digit[1-9]$/.test(k)) {
    g.w.slot = +k.slice(-1) - 1
    g.plan = ''
  } else if (k === 'Tab') show('bag')
  else if (k === 'KeyM') show('map')
  else if (k === 'KeyB') show('build')
  else if (k === 'KeyE') g.interact()
  else if (k === 'KeyF') g.light()
  else if (k === 'KeyG') g.fuel()
  else if (k === 'KeyR') g.rot += Math.PI / 2
  else if (k === 'KeyX' && g.target && plans[g.target.kind]) {
    g.focus = g.target
    show('manage')
  } else if (k === 'KeyH') {
    const m = g.w.milestones
    if (m.includes('hide')) m.splice(m.indexOf('hide'), 1)
    else g.mark('hide')
  }
}
window.onkeyup = (e) => game?.motion.keys.delete(e.code)
view.onwheel = (e) => {
  if (!page && game) {
    game.w.slot = (game.w.slot + (e.deltaY > 0 ? 1 : 8)) % 9
    game.plan = ''
  }
}
let due = 0
let warningVisible = false
function frame(t: number) {
  if (!page && game && settings.frameLimit) {
    if (t < due - 0.5) {
      requestAnimationFrame(frame)
      return
    }
    const gap = 1000 / settings.frameLimit
    due = (t - due > gap ? t : due) + gap
  } else due = 0
  const dt = Math.min(0.12, Math.max(0.0001, (t - last) / 1000))
  last = t
  if (!page && game) {
    if (t > next) {
      fps = Math.round((frames * 1000) / (1000 + t - next))
      frames = 0
      next = t + 1000
    }
    frames++
    game.update(dt)
    renderer.info.reset()
    lens.render(game.scene, game.camera, environment(game.w, game.motion.under))
    if (t - lastDraw > 42 || warningVisible !== !!game.life.attacker) {
      draw(game, fps)
      warningVisible = !!game.life.attacker
      lastDraw = t
    }
  } else if (background && t - menuTime >= 33) {
    const { camera: c, w, island, builder, scene } = background
    menuTime = t
    w.sec += 1 / 30
    c.rotation.set(0.035, -0.48 + Math.sin(w.sec * 0.085) * 0.066, 0, 'YXZ')
    island.update(0.033, environment(w))
    builder.update(0.033, w.sec)
    renderer.info.reset()
    lens.render(scene, c, environment(w))
  }
  requestAnimationFrame(frame)
}
view.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (game) {
    game.persist()
    show('pause')
  }
  toast('图形设备已重置，正在恢复')
})
view.addEventListener('webglcontextrestored', () => location.reload())
window.addEventListener('wr-save-warning', (e) => toast((e as CustomEvent).detail))
async function start() {
  configure()
  await initStorage()
  show('menu')
  el('boot').remove()
  requestAnimationFrame(frame)
  for (const text of new Set(recovery)) toast(text)
}
start().catch((err) => {
  el('boot').textContent = '无法载入岛屿，请使用启用硬件加速的新版 Edge 打开。'
  console.error(err)
})
if (import.meta.env.DEV)
  Object.assign(window, {
    inspectIsland: () => ({ game, renderer, page, show, background, settings, configure, audio }),
  })
