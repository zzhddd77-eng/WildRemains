import assert from 'node:assert/strict'
import { create } from '../src/world'
import { read, list, erase, save, restore, hasBackup, importWorld, valid, renameWorld } from '../src/storage'
import { usable, put, make, recipes, craft } from '../src/items'

const data = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    setItem: (key: string, value: string) => data.set(key, value),
    getItem: (key: string) => data.get(key) ?? null,
    removeItem: (key: string) => data.delete(key),
  },
})
const w = create('灯塔', 7124)
save(w)
save(w)
assert(!hasBackup(w.id))
assert.equal(data.size, 1)
const current = read(w.id)
current.bag[0] = make('branch', 4)
assert(!read(w.id).bag[0])
save(current)
// Repeated saves at a pause and on exit should not replace the earlier snapshot.
for (let n = 0; n < 4; n++) save(current)
assert(hasBackup(w.id))
restore(w.id)
const older = list().find((v) => v.id !== w.id)!
assert(older && !older.bag[0])
assert.equal(read(w.id).bag[0]?.n, 4)
current.way = { x: 33, z: -92 }
save(current)
save(current)
restore(w.id)
const beforeMap = list().find((v) => v.id !== w.id && v.id !== older.id)!
assert(beforeMap && !beforeMap.way)
assert.equal(beforeMap.bag[0]?.n, 4)
assert.deepEqual(read(w.id).way, current.way)
const copy = data.get('wr.island.' + w.id)!
importWorld(copy)
assert.equal(data.size, 4)
assert.equal(list().length, 4)
const imported = list().find((v) => v.name.endsWith('导入'))!
assert.notEqual(imported.id, w.id)
assert.deepEqual(imported.bag, current.bag)
assert.throws(() => importWorld('{'))
assert.throws(() => importWorld(JSON.stringify({ ...w, bag: [null] })))
assert.throws(() => valid({ ...w, seed: -123 }))
assert.equal(data.size, 4)
erase(w.id)
assert.throws(() => read(w.id))
assert(!hasBackup(w.id))
assert.equal(read(imported.id).seed, 7124)
assert.equal(data.size, 3)
assert.equal(list().length, 3)
// A new name is metadata. It must never consume the player's last recovery point.
assert.throws(() => renameWorld(imported.id, '  '))
assert.throws(() => renameWorld(imported.id, '字'.repeat(61)))
importWorld(copy)
importWorld(JSON.stringify(imported))
assert.deepEqual(
  list()
    .filter((v) => v.name.includes('导入'))
    .map((v) => v.name)
    .sort(),
  ['灯塔 · 导入', '灯塔 · 导入 2', '灯塔 · 导入 3']
)
renameWorld(imported.id, '  雾灯 & 月潮  ')
assert.equal(read(imported.id).name, '雾灯 & 月潮')
assert(!hasBackup(imported.id))
const played = read(imported.id)
played.bag[0] = null
save(played)
renameWorld(played.id, '北岬渡口')
assert.equal(read(played.id).bag[0], null)
restore(played.id)
assert.equal(list().find((v) => v.name === '雾灯 & 月潮 · 恢复')!.bag[0]?.n, 4)
assert.equal(list().filter((v) => v.name.includes('恢复')).length, 3)
console.log('PASS independent numbered copies and rename without losing the last gameplay backup')
const bag = create('炉子', 0).bag
put(bag, make('mushroom', 3, 0))
put(bag, make('mushroom', 1, 25))
const r = recipes.find((e) => e.out === 'roast')!
assert.equal(usable(bag, 'mushroom', 26), 1)
assert.equal(craft(bag, r, new Set(['fire']), 26), '')
assert.equal(usable(bag, 'mushroom', 26), 0)
assert.match(craft(bag, r, new Set(['fire']), 26), /新鲜食材不足/)
assert.equal(bag.find((s) => s?.id === 'mushroom')?.n, 3)
console.log(
  'PASS distinct backup under repeated saves, paused edits, import isolation, validation, erase, freshness'
)
