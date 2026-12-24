/** Generate the offline charts from a copy of actual browser test records. */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (name) => readFileSync(path.join(root, name), 'utf8')
const load = (name) => JSON.parse(read('docs/benchmarks/' + name + '.json'))
const s = load('endurance'),
  l = load('lifecycle'),
  r = load('render'),
  t = load('hike')
const compact = (q) => [
  q.jsBytes,
  q.geometries,
  q.textures,
  q.programs,
  q.chunks,
  q.metres ?? null,
  q.weather ?? null,
  q.dom?.nodes ?? null,
  ...(Number.isFinite(q.mirrorSec) && Number.isFinite(q.databaseSec)
    ? [q.sec - q.mirrorSec, q.sec - q.databaseSec]
    : []),
]
const data = {
  version: s.browser,
  renderer: r.renderer,
  movement: s.memory.map(compact),
  switches: l.records.filter((q) => q.menu).map(compact),
  scenes: Object.fromEntries(Object.entries(r.scenes).map(([id, row]) => [id, { ...row }])),
  route: t.sites.map((q) => [q.name, q.distance, q.health, q.t]),
  swim: t.sites.at(-1).swim,
  errors: [s, l, r, t].reduce((n, q) => n + q.errors.length, 0),
}
const report = read('guide/report.html')
  .replace('REPORT_VERSION', JSON.parse(read('package.json')).version)
  .replace('REPORT_DATE', (s.finish || s.start).slice(0, 10).replaceAll('-', '.'))
  .replace('/* REPORT_DATA */ null', JSON.stringify(data).replaceAll('<', '\\u003c'))
writeFileSync(path.join(root, '测试图表.html'), report)
console.log(
  '已生成离线图表',
  data.movement.length,
  '圈',
  data.switches.length,
  '次世界切换',
  Object.keys(data.scenes).length,
  '组场景'
)
