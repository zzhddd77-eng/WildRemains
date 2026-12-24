/** Verify the entire freshly extracted player package from a separate directory.
 * The user's extractor, folder name and file URLs are part of this test. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const { unzipSync } = require('fflate')
const repo = path.resolve(__dirname, '..')
const input = process.argv.slice(2).find((s) => s !== '--')
assert(input, 'Pass the WildRemains folder from the freshly extracted player ZIP')
const base = path.resolve(input)
assert.notEqual(base, repo)
const out = path.resolve(process.env.WR_TEST_DIR || path.join(repo, 'work', 'player'))
const name = 'WildRemains-v' + require('../package.json').version + '-Windows.zip'
const archive = path.join(repo, 'artifacts', name)
const zip = fs.readFileSync(archive)
const hash = (data) => createHash('sha256').update(data).digest('hex')
assert.equal(fs.readFileSync(archive + '.sha256', 'utf8').trim(), hash(zip) + '  ' + name)
const contents = unzipSync(zip)
const files = fs
  .readdirSync(base, { recursive: true, withFileTypes: true })
  .filter((d) => !d.isDirectory())
  .map((d) => path.relative(base, path.join(d.parentPath, d.name)).split(path.sep).join('/'))
assert.deepEqual(files.map((f) => 'WildRemains/' + f).sort(), Object.keys(contents).sort())
for (const rel of files) {
  const file = path.join(base, rel)
  assert(
    !fs.lstatSync(file).isSymbolicLink() && fs.readFileSync(file).equals(contents['WildRemains/' + rel]),
    rel
  )
}
const game = fs.readFileSync(path.join(base, 'dist', 'index.html'))
assert(game.equals(fs.readFileSync(path.join(repo, 'dist', 'index.html'))))
console.log('PASS', files.length, 'extracted files, player SHA-256', hash(zip))
fs.mkdirSync(out, { recursive: true })
for (const file of ['title.cjs', 'guide.cjs']) {
  execFileSync(process.execPath, [path.join(__dirname, file), base], {
    stdio: 'inherit',
    env: { ...process.env, WR_TEST_DIR: out },
  })
}
async function test() {
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    for (const group of ['release', 'worlds']) {
      const ctx = await browser.newContext({ offline: true, acceptDownloads: true })
      try {
        const p = await ctx.newPage()
        const go = async () => {
          await p.goto(pathToFileURL(path.join(base, 'index.html')).href)
          await p.waitForURL(pathToFileURL(path.join(base, 'dist', 'index.html')).href)
        }
        const shot = (label) =>
          p.screenshot({ path: path.join(out, label + '.jpg'), type: 'jpeg', quality: 90 })
        await require('./' + group + '.cjs')(p, go, shot, browser, out, base)
      } finally {
        await ctx.close()
      }
    }
    fs.writeFileSync(
      path.join(out, 'player.json'),
      JSON.stringify(
        {
          files: files.length,
          player: hash(zip),
          game: hash(game),
          browser: browser.version(),
          finish: new Date().toISOString(),
        },
        null,
        2
      )
    )
    console.log('PASS extracted game, title, handbook, launch shortcut, gameplay, saves and recovery')
  } finally {
    await browser.close()
  }
}
test().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
