import type { World } from './world'
import { items, plans, recipes } from './items'
import { uid, type Stack, type Piece } from './shared'
import { newPlayer } from './motion'
import { sites } from './land'

/** Local synchronous mirror covers exit while the transactional backup is still being written. */
const prefix = 'wr.island.',
  uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const known = new Map<string, World>(),
  previous = new Map<string, World>()
let db: IDBDatabase | undefined
export const recovery: string[] = []
let mirrorHealthy = true,
  databaseHealthy = true
export const diskMode = () =>
  db && databaseHealthy ? (mirrorHealthy ? '双份保存' : '仅数据库') : mirrorHealthy ? '本地镜像' : '请导出备份'
const fail = (message: string): never => {
  throw Error(message)
}
function finite(v: any, minimum: number, maximum: number) {
  return Number.isFinite(v) && v >= minimum && v <= maximum
}
const flag = (v: any) => v === undefined || typeof v === 'boolean'
function stack(s: Stack) {
  if (
    !s ||
    typeof s.id !== 'string' ||
    !Object.hasOwn(items, s.id) ||
    !Number.isInteger(s.n) ||
    s.n < 1 ||
    s.n > 99
  )
    return false
  const item = items[s.id]
  if (item.d ? !(s.n === 1 && finite(s.d, 0.000000000001, item.d)) : s.d !== undefined) return false
  return !item.life || finite(s.born, 0, 1e9)
}
function slots(b: any, len: number) {
  return Array.isArray(b) && b.length === len && b.every((s) => s === null || stack(s))
}
const loc = (p: any) => p && finite(p.x, -1125, 1125) && finite(p.z, -1125, 1125)
const placed = (q: any) => loc(q) && finite(q.y, -120, 1024) && typeof q.id === 'string'
function feature(p: Piece) {
  if (
    !placed(p) ||
    typeof p.kind !== 'string' ||
    !finite(p.rot, -1e9, 1e9) ||
    !finite(p.hp, 0, 100) ||
    !flag(p.open) ||
    !flag(p.lit)
  )
    return false
  if (p.kind === 'cache' || p.kind === 'note') {
    if (!sites.some((k) => p.id === p.kind + '-' + k.kind)) return false
  } else if (p.kind === 'radio') {
    if (p.id !== 'radio') return false
  } else if (!Object.hasOwn(plans, p.kind) || !uuid.test(p.id)) return false
  if (p.items !== undefined && (!['cache', 'chest'].includes(p.kind) || !slots(p.items, 18))) return false
  if (p.lit && !['fire', 'lamp'].includes(p.kind)) return false
  if (p.fuel !== undefined && !finite(p.fuel, 0, 1e9)) return false
  if (p.kind === 'fire' && p.lit && !p.fuel) return false
  if (
    p.plant !== undefined &&
    (p.kind !== 'farm' ||
      !['grain', 'seed'].includes(p.plant) ||
      !finite(p.growth, 0, 1) ||
      !finite(p.moist, 0, 1))
  )
    return false
  return true
}
export function valid(s: any): World {
  if (
    !s ||
    s.version !== 1 ||
    typeof s.name !== 'string' ||
    !s.name.trim() ||
    s.name.length > 60 ||
    typeof s.id !== 'string' ||
    !uuid.test(s.id) ||
    !Number.isInteger(s.seed) ||
    !finite(s.seed, 0, 2147483647)
  )
    return fail('世界名称、种子或格式版本有误')
  if (
    !placed({ ...s.p, id: '' }) ||
    Object.keys(newPlayer()).some((k) => !Number.isFinite(s.p[k])) ||
    !finite(s.p.pitch, -1.58, 1.58) ||
    !['health', 'food', 'drink', 'energy', 'fatigue', 'wet', 'oxygen', 'sick'].every((k) =>
      finite(s.p[k], 0, 100)
    ) ||
    !finite(s.p.temp, 0, 55)
  )
    return fail('角色数据不完整')
  if (
    !Number.isInteger(s.weather) ||
    s.weather < 0 ||
    s.weather > 6 ||
    !finite(s.t, 0, 1e9) ||
    !finite(s.sec, 0, 1e12) ||
    !finite(s.forecast, 0, 1e9) ||
    !finite(s.date, 0, 1e15) ||
    !['cloud', 'fog', 'wind', 'rain', 'flash'].every((k) => finite(s[k], 0, 1))
  )
    return fail('时间或天气数据有误')
  if (!slots(s.bag, 45) || !Number.isInteger(s.slot) || s.slot < 0 || s.slot > 8) return fail('行囊数据不完整')
  if (
    !Array.isArray(s.pieces) ||
    !s.pieces.every(feature) ||
    new Set(s.pieces.map((o: Piece) => o.id)).size !== s.pieces.length
  )
    return fail('建筑或仓储数据不完整')
  if (!Array.isArray(s.drops) || !s.drops.every((o: any) => placed(o) && uuid.test(o.id) && stack(o.stack)))
    return fail('地面物品有误')
  if (
    !s.changes ||
    typeof s.changes !== 'object' ||
    Array.isArray(s.changes) ||
    Object.entries(s.changes).some(([k, v]) => !/^s\d+$|^-?\d+:-?\d+:\d+$/.test(k) || !finite(v, 0, 6))
  )
    return fail('地表变化数据有误')
  if (
    ![s.notes, s.visited, s.milestones].every(
      (x) => Array.isArray(x) && x.every((k) => typeof k === 'string' && /^[a-z-]{1,48}$/.test(k))
    ) ||
    !s.notes.every((id: string) => sites.some((k) => 'note-' + k.kind === id)) ||
    typeof s.home !== 'string' ||
    !flag(s.signal) ||
    !flag(s.light) ||
    (s.way !== null && !loc(s.way)) ||
    (s.grave !== null && !loc(s.grave))
  )
    return fail('探索记录有误')
  if (!flag(s.repaired)) return fail('中继台状态有误')
  s.repaired = !!(s.repaired || s.signal)
  if (!finite(s.signalTime, 0, s.t)) s.signalTime = s.signal ? s.t : 0
  if (!finite(s.tuning, 0, 100)) s.tuning = 0
  if (!Number.isInteger(s.pinned) || s.pinned < 0 || s.pinned >= recipes.length) s.pinned = -1
  if (!Number.isInteger(s.weatherIndex) || s.weatherIndex < 0) s.weatherIndex = 0
  return s
}
function register(value: World, backup = false) {
  const s = valid(value)
  const map = backup ? previous : known
  if ((map.get(s.id)?.date ?? -1) < s.date) map.set(s.id, s)
}
export async function initStorage() {
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prefix)) {
        try {
          register(JSON.parse(localStorage.getItem(k)!))
        } catch {
          recovery.push('本地副本格式有误，已尝试从数据库恢复')
        }
      }
  } catch {
    mirrorHealthy = false
  }
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('WildRemains_Offline', 1)
      req.onupgradeneeded = () => {
        for (const name of ['worlds', 'previous'])
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = req.onblocked = () => reject()
    })
    const txn = db.transaction(['worlds', 'previous'], 'readonly')
    await Promise.all(
      ['worlds', 'previous'].map(
        (name) =>
          new Promise<void>((resolve, reject) => {
            const r = txn.objectStore(name).getAll()
            r.onsuccess = () => {
              for (const s of r.result)
                try {
                  register(s, name === 'previous')
                } catch {
                  recovery.push('检测到不完整的存档记录，已跳过')
                }
              resolve()
            }
            r.onerror = () => reject()
          })
      )
    )
    for (const [id, w] of previous)
      if (!known.has(id)) {
        known.set(id, w)
        recovery.push('已恢复「' + w.name + '」的上一次存档')
      }
  } catch {
    db = undefined
  }
}
function warn(message: string) {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent('wr-save-warning', { detail: message }))
}
export function save(w: World) {
  w.date = Date.now()
  const copy = valid(structuredClone(w)),
    json = JSON.stringify(copy),
    last = known.get(w.id)
  // Saving, leaving a paused world and pagehide can all capture the same instant.
  // Keep the most recent *distinct* snapshot, including edits made while time is paused.
  const backup =
    last &&
    (last.sec !== copy.sec ||
      last.t !== copy.t ||
      JSON.stringify({ ...last, date: copy.date, name: copy.name }) !== json)
      ? last
      : null
  const commit = () => {
    // An earlier database-only save may finish after a newer synchronous mirror.
    if ((known.get(copy.id)?.date ?? -1) > copy.date) return
    if (backup) previous.set(copy.id, backup)
    known.set(copy.id, copy)
  }
  let mirrored = false
  try {
    localStorage.setItem(prefix + w.id, json)
    mirrored = true
  } catch {}
  mirrorHealthy = mirrored
  // A completed localStorage write survives pagehide even if IndexedDB is still busy.
  if (mirrored) commit()
  if (!db) {
    if (!mirrored) fail('浏览器禁止了本地存储')
    return
  }
  let txn: IDBTransaction | undefined
  try {
    const t = (txn = db.transaction(['worlds', 'previous'], 'readwrite'))
    t.objectStore('worlds').put(copy)
    if (backup) t.objectStore('previous').put(backup)
    if (mirrored) {
      t.oncomplete = () => {
        databaseHealthy = true
      }
      t.onabort = () => {
        databaseHealthy = false
        warn('数据库备份失败，本地镜像已写入')
      }
      return
    }
    // put() queues work. Without a mirror we can only acknowledge the save
    // or expose an imported world after the entire transaction commits.
    return new Promise<void>((resolve, reject) => {
      t.oncomplete = () => {
        databaseHealthy = true
        commit()
        resolve()
      }
      t.onabort = () => {
        databaseHealthy = false
        reject(t.error ?? Error('数据库未能保存'))
      }
    })
  } catch {
    try {
      txn?.abort()
    } catch {}
    databaseHealthy = false
    if (!mirrored) fail('没有可用的本地空间')
    warn('数据库备份失败，本地镜像已写入')
  }
}
export const list = () => Array.from(known.values()).sort((a, b) => b.date - a.date)
export function read(id: string) {
  return valid(structuredClone(known.get(id)))
}
export const hasBackup = (id: string) => previous.has(id)
// Forking a fork keeps a short human-readable name. The UUID is the identity.
function copyName(original: string, action: '导入' | '恢复') {
  const stem = original.replace(/(?: · (?:导入|恢复)(?: \d+)?)+$/u, '').trim() || '潮汐岛'
  const base = Array.from(stem).slice(0, 22).join('') + ' · ' + action
  const names = new Set(list().map((s) => s.name))
  let name = base
  for (let i = 2; names.has(name); i++) name = base + ' ' + i
  return name
}
export function renameWorld(id: string, value: string) {
  const name = value.trim()
  if (!name || name.length > 60) return fail('世界名称无效')
  const copy = read(id)
  if (copy.name === name) return
  copy.name = name
  return save(copy)
}
export function restore(id: string) {
  const old = structuredClone(previous.get(id))
  if (!old) throw Error('无可用备份')
  old.id = uid()
  old.name = copyName(old.name, '恢复')
  return save(old)
}
export function erase(id: string) {
  if (!known.has(id)) return
  const forget = () => {
    try {
      localStorage.removeItem(prefix + id)
    } catch {
      if (mirrorHealthy) fail('本地镜像无法删除')
    }
    previous.delete(id)
    known.delete(id)
  }
  if (!db) return forget()
  const t = db.transaction(['worlds', 'previous'], 'readwrite')
  try {
    for (const key of ['worlds', 'previous']) t.objectStore(key).delete(id)
  } catch (e) {
    t.abort()
    throw e
  }
  return new Promise<void>((resolve, reject) => {
    t.onabort = () => reject(t.error ?? Error('未能删除存档'))
    t.oncomplete = () => resolve()
  }).then(forget)
}
export function importWorld(text: string) {
  const w = valid(JSON.parse(text))
  w.id = uid()
  w.name = copyName(w.name, '导入')
  return save(w)
}
export function exportWorld(w: World) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(w)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = '荒野余生_' + w.name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
