/** Review fresh private regression output separately from the public build.
 * Pass one or more result directories, or set WR_TEST_DIR. */
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const root = path.resolve(__dirname, '..')
const regular = process.argv.includes('--regular')
const args = process.argv.slice(2).filter((s) => !['--', '--regular'].includes(s))
const dirs = args.length ? args : [process.env.WR_TEST_DIR || path.resolve(root, 'work')]
const read = (file) => fs.readFileSync(file, 'utf8')
const results = new Map()
const logs = []
const runs = new Map()
for (const dir of dirs) {
  for (const file of fs.readdirSync(dir)) {
    if (['acceptance.log', 'logic.log'].includes(file)) {
      const log = read(path.join(dir, file))
      logs.push(log)
      for (const [, state, name, date] of log.matchAll(/^(PASS|FAIL) (\w+) \/ ([\dT:.Z-]+)\s*$/gm)) {
        const time = Date.parse(date)
        assert(Number.isFinite(time), name)
        if (!runs.has(name)) runs.set(name, [])
        runs.get(name).push({ state, time, dir })
      }
    }
    if (!file.endsWith('.json')) continue
    if (!results.has(file)) results.set(file, [])
    results.get(file).push(path.join(dir, file))
  }
}
const all = logs.join('\n')
// Keep all earlier failures visible, require a newer explicit pass from a separate run.
for (const [name, rows] of runs) {
  rows.sort((a, b) => a.time - b.time)
  const failures = rows.filter((q) => q.state === 'FAIL')
  if (failures.length)
    console.warn(
      name,
      'previous failures:',
      failures.map((q) => new Date(q.time).toISOString())
    )
  assert(
    rows.at(-1).state === 'PASS' && failures.every((q) => q.time < rows.at(-1).time),
    name + ' failed and needs a fresh run'
  )
}
const groups = require('./scenarios.cjs')
for (const [file, ...scenarios] of groups) {
  const name = scenarios[0] || file.split('.')[0]
  assert(runs.get(name)?.at(-1)?.state === 'PASS', 'Missing successful group ' + name)
}
for (const message of [
  'PASS mineral contact 216',
  'PASS wild minerals 717',
  'PASS contact sweeps 864',
  'PASS 12 test suites',
  'PASS Vite development entry',
  'PASS ENDURANCE',
  'root shortcut',
  'PASS 1000 rapid axe requests',
  'PASS 120 up/down slope sprints',
])
  assert(all.includes(message), message)
function json(file) {
  assert(results.has(file), file + ' missing')
  const name = file === 'endurance.json' ? 'soak' : file.slice(0, -5)
  const latest = runs.get(name)?.at(-1)
  const files = results.get(file).filter((f) => !latest || f === path.join(latest.dir, file))
  assert.equal(files.length, 1, 'Expected one final report for ' + file)
  const r = JSON.parse(read(files[0]))
  assert(!r.failure && !r.errors?.length && !r.issues?.length, file + ' errors')
  if (file !== 'pages.json') assert(!r.requests?.length, file + ' external requests')
  return r
}
const sha = createHash('sha256')
  .update(fs.readFileSync(path.join(root, 'dist/index.html')))
  .digest('hex')
  .toUpperCase()
const trip = json('journey.json')
assert.deepEqual(trip.before, trip.after)
assert.equal(trip.after.stored[0].n, 6)
const hike = json('hike.json')
assert(hike.finish && hike.saved.signal && hike.saved.notes.length === 6 && hike.saved.visited.length === 6)
assert.equal(json('displays.json').samples.length, 100)
const perf = json('endurance.json')
assert.equal(perf.memory.length, perf.laps)
assert(
  perf.finish &&
    perf.laps >= (regular ? 12 : 40) &&
    perf.memory.every((r) => r.gl === 0 && r.saved && !r.screen)
)
for (const [i, row] of perf.memory.entries())
  for (const k of ['databaseSec', 'mirrorSec'])
    assert(row[k] > (perf.memory[i - 1]?.[k] ?? 0) && row[k] <= row.sec && row.sec - row[k] < 46, 'stale ' + k)
console.log(regular ? 'Regular coverage' : 'Extended coverage', perf.laps, 'continuous laps')
assert(json('lifecycle.json').records.filter((q) => q.menu).length >= 72)
assert(Object.values(json('render.json').scenes).every((s) => s.synchronizedMs.n === 72 && !s.err))
const landing = json('landing.json')
const slopes = json('slopes.json')
assert(slopes.finish && slopes.samples.length === 4)
assert(slopes.samples.every((q) => q.dx > 18 && q.health === 100))
assert.equal(slopes.samples.filter((q) => q.minJumps >= 2).length, 2)
assert.equal(landing.steps.length, 13)
for (const row of landing.steps) {
  assert(row.travel > 2.2 && row.gl === 0, row.label)
  if (row.label.startsWith('落到')) {
    assert.match(row.injury, /高处摔伤/)
    assert(row.health[1] < row.health[0])
  } else
    assert(
      row.health.slice(0, 3).every((n) => n === 100),
      row.label
    )
  if (row.id === 's6') {
    assert(Math.abs(row.aboveGround - 9.2) < 0.04 && row.health[3] < row.health[2] - 20 && row.health[3] > 0)
  } else if (row.id === 'roof') {
    assert(row.aboveGround > 3.9 && row.aboveGround < 4.0 && row.health[3] > 0)
  } else if (!row.label.startsWith('落到')) assert.equal(row.health[3], 100, row.label)
  if (row.label === '矿石已耗尽') assert(Math.abs(row.aboveGround) < 0.05)
  else assert(row.aboveGround > 0.62)
  if (row.label.startsWith('高台跳到')) assert(row.approach > 3 && row.shift < 0.98)
}
const fight = json('fight.json')
const strike = fight.steps.find((q) => q.label === '挥斧打断')
assert(strike && strike.hp === 2 && strike.health === 100 && strike.axe === 54 && !strike.windup)
assert(fight.steps.some((q) => q.displayed === 93 && q.injury.includes('灰狼咬伤')))
assert(fight.steps.some((q) => q.displayed === 93 && q.injury.includes('野猪撞伤')))
assert(fight.steps.some((q) => q.drain.includes('食物中毒')))
assert.match(json('recovery.json').cause, /缺氧/)

assert(strike.red > 0 && strike.otherFlashes === 0 && !strike.shared)
const torch = json('torch.json')
assert(torch.cold.temp < 33 && torch.hot.temp >= 33 && torch.again.temp > torch.hot.temp && !torch.off.lit)
const crash = json('crash.json')
assert(crash.rendererCrash && crash.recovered && crash.finish)
const pages = json('pages.json')
assert.equal(pages.sha256.toUpperCase(), sha)
assert(pages.restored.localStorage && pages.restored.indexedDB && pages.restored.importedCopy)
assert(pages.restored.webToFileToWeb && ['locked', 'drag'].includes(pages.pointer))
assert.deepEqual(pages.requests, ['/wild-remains/', '/wild-remains/index.html'])
assert.equal(json('title.json').samples.length, 7)
assert(json('unstick.json').inventoryPreserved)
assert.equal(
  json('harvest.json')
    .steps.at(-1)
    .farms.filter((q) => q[1] === 1).length,
  2
)
assert.equal(json('coast.json').steps.at(-1).tools.rod, 40)
assert.equal(json('savefailure.json').checks.length, 7)
assert.equal(json('archive.json').checks.length, 5)

const standalone = json('standalone.json')
assert.equal(standalone.steps.length, 7)
assert.notEqual(standalone.seed, trip.after.seed)
const before = standalone.steps.at(-2)
const after = standalone.steps.at(-1)
assert.equal(after.stored[0].n, 6)
assert.equal(after.stored[0].id, 'bark')
assert.equal(after.house.length, 10)
assert.deepEqual(after.house, before.house)
assert.deepEqual(after.items, before.items)
assert.equal(Math.floor(after.t / 24), 1)
assert.equal(json('density.json').samples.length, 5)
const camp = json('camp.json')
assert.equal(camp.steps.at(-1).bag.coat, 1)
assert.equal(camp.steps.at(-1).bark, 6)

assert.equal(standalone.game, sha)
assert.equal(landing.game, sha)
for (const version of ['1.0', '1.0.1']) {
  const row = json('upgrade-' + version + '.json')
  assert.equal(row.current, sha)
  assert(row.finish && row.sameWorld && row.bagChestStructuresAndChangesMatch && row.newDistance > 3.2)
  if (version === '1.0') assert(row.oldDistance < 0.02)
}
console.log('PASS', groups.length, 'browser groups, input stress, two upgrades and release SHA-256', sha)
