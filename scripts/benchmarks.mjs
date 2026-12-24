/** Explicitly publish a reviewed, completed local benchmark run to the chart data folder. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const dirs = process.argv.slice(2).filter((x) => x !== '--')
if (!dirs.length) dirs.push(process.env.WR_TEST_DIR || path.join(root, 'work'))
const output = path.join(root, 'docs', 'benchmarks')
const logs = dirs.map((dir) => ({ dir, log: readFileSync(path.join(dir, 'acceptance.log'), 'utf8') }))
const records = {}
let renderLog
for (const name of ['lifecycle', 'render', 'hike', 'endurance']) {
  const group = name === 'endurance' ? 'soak' : name
  // A stopped batch may contain a partial file. Select exactly one completed log and its own report.
  const completed = logs.filter(({ log }) => log.includes('PASS ' + group + ' / '))
  assert.equal(completed.length, 1, 'Expected one complete run for ' + group)
  const { dir, log } = completed[0]
  assert(!log.includes('FAIL ' + group + ' / '), 'Failed ' + group)
  const data = JSON.parse(readFileSync(path.join(dir, name + '.json'), 'utf8'))
  assert(data.finish && !data.failure && !data.errors.length && !data.requests?.length, name)
  if (name === 'render') renderLog = log
  records[name] = data
}

const { lifecycle, render, hike, endurance } = records
assert.equal(lifecycle.browser, endurance.browser)
assert.equal(render.browser, endurance.browser)
assert(lifecycle.cycles >= 4 && lifecycle.records.filter((q) => q.menu).length === lifecycle.cycles)
for (const row of lifecycle.records) delete row.id
assert.equal(hike.sites.length, 6)
assert(hike.saved.signal && hike.saved.notes.length === 6)
assert(endurance.memory.length === endurance.laps && endurance.laps > 1)
for (const [i, row] of endurance.memory.entries()) {
  assert(row.lap === i + 1 && row.gl === 0 && row.saved && !row.screen)
  for (const k of ['databaseSec', 'mirrorSec']) {
    assert(row[k] > (endurance.memory[i - 1]?.[k] ?? 0) && row[k] <= row.sec && row.sec - row[k] < 46)
  }
}
assert.equal(Object.keys(render.scenes).length, 6)
for (const scene of Object.values(render.scenes)) {
  assert(!scene.err && scene.synchronizedMs.n === 72)
  assert(scene.gpuMs?.n, 'The public comparison chart requires GPU timer data from all six scenes')
}
const gpu = renderLog.match(/^── render (.+)$/m)?.[1]
assert(gpu && gpu.length < 200)
render.renderer = gpu.replace(/ \(0x[0-9a-f]+\)/gi, '')

const files = Object.entries(records).map(([key, value]) => {
  const text = JSON.stringify(value, null, 2) + '\n'
  assert(
    !/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b|:\\\\|:\/\/|\/(?:home|Users)\//i.test(text),
    key + ' needs manual privacy review'
  )
  return [path.join(output, key + '.json'), text]
})
mkdirSync(output, { recursive: true })
for (const [file, content] of files) writeFileSync(file, content)
console.log('Updated four benchmark files. Review the data, then run pnpm run report and pnpm run test:report.')
