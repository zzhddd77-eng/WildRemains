/** Stage only reviewed public assets. Keep dist/ and the player ZIP independent of the film. */
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync, lstatSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const site = 'artifacts/pages'
const assets = new Map([
  ['index.html', 'dist/index.html'],
  ['demo/index.html', 'guide/film.html'],
  ['demo/coast.jpg', 'screenshots/02-海岸营地.jpg'],
  ['demo/white-sail-bay.mp4', 'docs/media/white-sail-bay.mp4'],
  ['demo/white-sail-bay.zh.vtt', 'docs/media/white-sail-bay.zh.vtt'],
  ['demo/white-sail-bay.en.vtt', 'docs/media/white-sail-bay.en.vtt'],
])
const view = readFileSync('guide/film.html', 'utf8')
const load = (lang) => {
  const file = 'docs/media/white-sail-bay.' + lang + '.vtt'
  const text = readFileSync(file, 'utf8')
  assert(text.startsWith('WEBVTT\n\n'), file)
  const cues = text.match(/^\d{2}:\d{2}:\d{2}\.\d{3} --> \d{2}:\d{2}:\d{2}\.\d{3}$/gm)
  assert.equal(cues?.length, 13, file)
  return cues
}
assert.deepEqual(load('en'), load('zh'))
for (const [, link] of view.matchAll(/(?:src|href|poster)="([^"]+)"/g)) {
  assert(link === 'data:,' || link === '../' || assets.has('demo/' + link), 'Unexpected demo link ' + link)
}
for (const dir of ['artifacts', site, site + '/demo']) {
  mkdirSync(dir, { recursive: true })
  assert(lstatSync(dir).isDirectory(), dir)
}
const files = () =>
  readdirSync(site, { recursive: true })
    .map((f) => f.split(path.sep).join('/'))
    .sort()
const expected = [...assets.keys(), 'demo'].sort()
for (const name of files()) {
  assert(
    expected.includes(name) && !lstatSync(site + '/' + name).isSymbolicLink(),
    'Unexpected item in Pages staging directory: ' + name
  )
}
for (const [name, src] of assets) {
  assert(lstatSync(src).isFile(), src)
  const bytes = readFileSync(src)
  assert(bytes.length > 0, src)
  writeFileSync(site + '/' + name, bytes)
  assert(readFileSync(site + '/' + name).equals(bytes), name)
}
assert.deepEqual(files(), expected)
console.log('PASS Pages: unchanged game, separate film, poster and two 13-cue WebVTT subtitle tracks')
