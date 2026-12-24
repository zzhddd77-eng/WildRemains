/** Deterministic survival model. No renderer or wall-clock waits. */
import assert from 'node:assert/strict'
import { create, survive, healthDrain, type World } from '../src/world'
import { make } from '../src/items'
const camp = (lit = true) => {
  const w = create('雪夜', 7124)
  Object.assign(w, { t: 1, light: lit, rain: 0, weather: 0, forecast: 8 })
  Object.assign(w.p, { temp: 32, wet: 100, y: 2 })
  w.bag[0] = make('torch')
  return w
}
function run(
  w: World,
  seconds: number,
  options: { fire?: boolean; swim?: boolean; under?: boolean; shelter?: boolean; hz?: number } = {}
) {
  const { hz = 60, swim = false, under = false, fire = false, shelter = false } = options
  for (let i = 0; i < seconds * hz; i++) survive(w, 1 / hz, false, swim, under, shelter, fire)
}
const cold = camp(false),
  warm = camp(),
  fire = camp(false),
  both = camp()
run(cold, 12)
run(warm, 12)
run(fire, 12, { fire: true })
run(both, 12, { fire: true })
assert.equal(healthDrain(cold.p), 0.4)
assert.equal(healthDrain(warm.p), 0)
assert(warm.p.temp > 33 && warm.p.temp < fire.p.temp)
assert(warm.p.health > cold.p.health && warm.p.wet < cold.p.wet)
assert.equal(fire.p.temp, both.p.temp, 'two heat sources do not stack')
assert.equal(cold.bag[0]!.d, 540)
assert(Math.abs(warm.bag[0]!.d! - 528) < 1e-6)
console.log(
  'PASS wet night after 12s, unlit / torch / campfire °C',
  ...[cold, warm, fire].map((w) => w.p.temp.toFixed(2))
)
for (const hz of [10, 30, 90, 144]) {
  const w = camp()
  run(w, 12, { hz })
  assert(Math.abs(w.p.temp - warm.p.temp) < 0.005)
}
const two = camp()
two.bag[2] = make('torch')
two.slot = 2
run(two, 1)
assert.equal(two.bag[0]!.d, 540)
assert(Math.abs(two.bag[2]!.d! - 539) < 1e-6)
const swimming = camp(),
  dark = camp(false)
run(swimming, 2, { swim: true })
run(dark, 2, { swim: true })
assert.equal(swimming.p.temp, dark.p.temp)
const beforeDip = swimming.bag[0]!.d
run(swimming, 1, { swim: true, under: true })
assert(!swimming.light && swimming.bag[0]!.d === beforeDip)
for (const exhausted of [true, false]) {
  const w = camp(),
    ref = camp(false)
  if (exhausted) w.bag[0]!.d = 0.001
  else w.bag[0] = null
  run(w, 3)
  run(ref, 3)
  assert(!w.light && !w.bag[0])
  assert.equal(w.p.temp, ref.p.temp)
}
const storm = camp()
storm.p.y = 160
storm.rain = 1
storm.weather = 5
run(storm, 30)
assert(healthDrain(storm.p) > 0 && storm.p.wet === 100)
run(storm, 18, { shelter: true })
assert(healthDrain(storm.p) === 0 && storm.p.wet < 60)
const offhand = camp()
offhand.slot = 6
run(offhand, 541, { hz: 10 })
assert(!offhand.light && !offhand.bag[0])
assert(offhand.p.temp <= 37.2)
console.log('PASS frame rate, selected and offhand fuel, swimming, dousing, expiry, altitude, rain and shelter')
