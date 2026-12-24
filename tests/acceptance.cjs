/** Optional, slow local verification. Run after the production build. */
const { spawnSync } = require('node:child_process')
const path = require('node:path'),
  fs = require('node:fs')
const output = path.resolve(process.env.WR_TEST_DIR || path.join(__dirname, '..', 'work'))
fs.mkdirSync(output, { recursive: true })
const tests = require('./scenarios.cjs')
const scope = process.argv.slice(2).filter((v) => v !== '--')
for (const requested of scope) {
  if (!tests.some(([file, ...args]) => (args[0] || file.split('.')[0]) === requested))
    throw Error('Unknown test group: ' + requested)
}
const log = path.join(output, 'acceptance.log')
fs.writeFileSync(log, 'Wild Remains / local verification, Edge / ' + new Date().toISOString() + '\n')
for (const [file, ...args] of tests) {
  const name = args[0] || file.split('.')[0]
  if (scope.length && !scope.includes(name)) continue
  const start = new Date().toISOString() + '  ' + file + ' ' + args.join(' ') + '\n'
  console.log(start)
  fs.appendFileSync(log, start)
  const res = spawnSync(process.execPath, [path.join(__dirname, file), ...args], {
    encoding: 'utf8',
    env: { ...process.env, WR_TEST_DIR: output },
  })
  const reason =
    res.status === 0
      ? ''
      : 'Child status ' + String(res.status) + ', signal ' + (res.signal || 'none') + ', pid ' + res.pid
  const msg = [res.stdout, res.stderr, res.error?.message, reason].filter(Boolean).join('\n')
  const end = (res.status === 0 ? 'PASS ' : 'FAIL ') + name + ' / ' + new Date().toISOString() + '\n'
  fs.appendFileSync(log, msg + '\n' + end)
  console.log(msg, end)
  if (res.status !== 0) process.exitCode = 1
}
