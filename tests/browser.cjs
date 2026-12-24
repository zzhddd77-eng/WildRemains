/** Offline Playwright runs. All scenarios use new browser contexts. */
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs'),
  path = require('node:path')
const root = path.join(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
const qa = path.join(out, 'qa.html')
const prod = path.join(root, 'dist', 'index.html')
const selected =
  process.argv.length > 2 ? process.argv.slice(2) : ['release', 'full', 'controls', 'expedition', 'weather']
const scenarios = {
  release: require('./release.cjs'),
  slopes: require('./slopes.cjs'),
  displays: require('./displays.cjs'),
  full: require('./full.cjs'),
  controls: require('./controls.cjs'),
  expedition: require('./expedition.cjs'),
  weather: require('./weather.cjs'),
  daylight: require('./daylight.cjs'),
  soak: require('./soak.cjs'),
  hike: require('./hike.cjs'),
  details: require('./details.cjs'),
  render: require('./render.cjs'),
  workshop: require('./workshop.cjs'),
  homestead: require('./homestead.cjs'),
  coast: require('./coast.cjs'),
  harvest: require('./harvest.cjs'),
  garden: require('./garden.cjs'),
  camp: require('./camp.cjs'),
  fight: require('./fight.cjs'),
  torch: require('./torch.cjs'),
  unstick: require('./unstick.cjs'),
  landing: require('./landing.cjs'),
  loft: require('./loft.cjs'),
  worlds: require('./worlds.cjs'),
  archive: require('./archive.cjs'),
  savefailure: require('./savefailure.cjs'),
  lifecycle: require('./lifecycle.cjs'),
  recovery: require('./recovery.cjs'),
  gestures: require('./gestures.cjs'),
}
async function run() {
  fs.mkdirSync(out, { recursive: true })
  if (
    selected.some(
      (k) =>
        ![
          'release',
          'worlds',
          'archive',
          'displays',
          'savefailure',
          'landing',
          'slopes',
          'torch',
          'unstick',
        ].includes(k)
    )
  ) {
    const { buildSync } = require('esbuild')
    buildSync({
      absWorkingDir: root,
      entryPoints: ['src/main.ts'],
      bundle: true,
      define: { 'import.meta.env.DEV': 'true' },
      outfile: path.join(out, 'qa.js'),
    })
    const source = fs.readFileSync(path.join(root, 'src', 'shell.html'), 'utf8')
    fs.writeFileSync(
      qa,
      source.replace(
        '<script type="module" src="./src/main.ts"></script>',
        '<link rel="stylesheet" href="qa.css"><script src="qa.js"></script>'
      )
    )
  }
  const b = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  console.log('Edge', b.version())
  try {
    for (const name of selected) {
      if (!Object.hasOwn(scenarios, name)) throw Error('Unknown case ' + name)
      const ctx = await b.newContext({
        offline: true,
        acceptDownloads: true,
        viewport: { width: 1366, height: 768 },
      })
      try {
        const p = await ctx.newPage()
        const go = async (f) => p.goto(pathToFileURL(f === 'work/qa.html' ? qa : prod).href)
        const snap = async (n) =>
          p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 94, timeout: 60000 })
        p.on('pageerror', (err) => console.error(err.stack))
        p.on('console', (m) => {
          if (m.type() === 'error' || m.type() === 'warning') console.log(m.type(), m.text().slice(0, 600))
        })
        const driver = await p.evaluate(() => {
          const g = document.createElement('canvas').getContext('webgl2')
          const info = g?.getExtension('WEBGL_debug_renderer_info')
          return info ? g.getParameter(info.UNMASKED_RENDERER_WEBGL) : g ? 'WebGL 2' : 'WebGL 2 unavailable'
        })
        console.log('\n──', name, driver)
        await scenarios[name](p, go, snap, b, out)
      } finally {
        await ctx.close()
      }
    }
  } finally {
    await b.close()
  }
  console.log('PASS', selected.join(', '))
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
