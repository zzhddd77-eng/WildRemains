import { buildSync } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const cases = [
  'field',
  'ecology',
  'warmth',
  'impact',
  'building',
  'district',
  'landmarks',
  'stairs',
  'persistence',
  'storage',
  'terrain',
  'routes',
]
for (const name of cases) {
  console.log('\n──', name)
  const result = buildSync({
    entryPoints: ['tests/' + name + '.ts'],
    platform: 'node',
    absWorkingDir: process.cwd(),
    bundle: true,
    write: false,
    format: 'cjs',
  })
  const run = spawnSync(process.execPath, ['--input-type=commonjs'], {
    input: result.outputFiles[0].contents,
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  if (run.error) throw run.error
  if (run.status !== 0) process.exit(run.status || 1)
}
console.log('\nPASS', cases.length, 'test suites')
