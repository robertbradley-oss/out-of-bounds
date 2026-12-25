import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Phase,
  checkpoint,
  cargoDescent,
  create,
  geometry,
  initial,
  readyAt,
  restore,
  station,
  step,
  suspend,
} from '../src/world.ts'
import {
  battery,
  cargo,
  descent,
  handle,
  ignition,
  lever,
  loadStop,
  loadTrip,
  released,
  seatCell,
  sceneChapter,
  situation,
  takeCell,
  transmission,
  tripLever,
} from '../src/rescue.ts'

function scene(phase) {
  const s = station(1366, 768)
  const f = { s, g: create(phase), b: initial(s, phase) }
  f.b.x = geometry(f).x + s.unit * 0.15
  f.b.y -= geometry(f).dy
  return f
}
function until(f, condition) {
  for (let n = 0; n < 480; n++) {
    if (condition(f.g)) return
    step(f, 1 / 60)
  }
  assert.fail('No transition from ' + f.g.phase)
}
function arrive(f) {
  const p = f.g.phase
  until(f, (g) => g.phase !== p)
  assert.equal(f.g.phase, p + 1)
  assert.equal(f.g.arrived, true)
}

test('the bridge locks with the battery in hand before the lift or scenery moves', () => {
  const f = scene(Phase.UpperDeck)
  const { g } = f
  arrive(f)
  until(f, (g) => g.age >= takeCell)
  assert.equal(loadStop(g), 0)
  assert.equal(battery(g), 'hands')
  until(f, (g) => g.age >= loadTrip + 0.23)
  const saved = restore(checkpoint(g))
  assert.equal(loadStop(saved), 0)
  assert.equal(cargo(saved), 1)
  assert.match(transmission(g), /heavy for that bridge/)
  assert.equal(sceneChapter(g), 1)
  // Even an early move to the next landing leaves time to read the stop.
  f.b.y -= geometry(f).dy
  let readable = 0
  while (g.age < cargoDescent) {
    assert.equal(loadStop(g), 1)
    assert.equal(cargo(g), 0)
    assert.equal(descent(g), 0)
    assert.equal(g.travel, 0)
    step(f, 1 / 60)
    readable++
  }
  assert.ok(readable >= 48)
  until(f, (g) => g.age >= readyAt(g))
  assert.equal(loadStop(g), 0)
  assert.equal(sceneChapter(g), 2)
})

test('the battery remains in the rack until reached, then travels through the crossing with its owner', () => {
  const f = scene(Phase.UpperDeck)
  const g = f.g
  assert.equal(battery(g), 'rack')
  arrive(f)
  assert.equal(battery(g), 'rack')
  until(f, (g) => g.age >= takeCell)
  assert.equal(battery(g), 'hands')
  assert.equal(descent(g), 0)
  assert.equal(cargo(g), 0)
  f.b.y -= geometry(f).dy
  until(f, (g) => g.age >= readyAt(g))
  assert.equal(descent(g), 1)
  assert.equal(cargo(g), 1)
  assert.equal(g.travel, 0)
  until(f, (g) => g.travel > 0.31)
  f.b.x += f.s.unit * 2
  until(f, (g) => g.travel === 0)
  assert.equal(g.phase, Phase.BoardFloat)
  assert.equal(battery(g), 'hands')
  f.b.x -= f.s.unit * 2
  until(f, (g) => g.travel > 0.51)
  f.b.x += f.s.unit * 2
  arrive(f)
  assert.equal(battery(g), 'hands')
  assert.equal(g.phase, Phase.LiftTraveler)
})

test('lifting delivers the battery before ignition, and the lower cable waits for both', () => {
  const f = scene(Phase.LiftTraveler)
  f.b.w = f.s.narrow
  arrive(f)
  const g = f.g
  f.b.x = geometry(f).x
  f.b.y -= geometry(f).dy
  until(f, (g) => g.age >= seatCell - 1 / 60)
  assert.equal(battery(g), 'hands')
  step(f, 1 / 60)
  assert.equal(battery(g), 'ship')
  assert.ok(g.age < ignition)
  assert.equal(cargo(g), 1)
  assert.equal(sceneChapter(g), 2)
  assert.match(situation(g), /plugs it in/)
  suspend(g)
  until(f, (g) => g.age >= ignition)
  assert.match(transmission(g), /engine.*weight/)
  assert.equal(released(g), false)
  until(f, (g) => g.age >= readyAt(g))
  assert.equal(cargo(g), 0)
  assert.equal(sceneChapter(g), 3)
  assert.match(situation(g), /pin.*clamp/)
  assert.equal(g.hold, 1 / 60)
  arrive(f)
  assert.equal(f.g.phase, Phase.WindWinch)
  assert.equal(battery(g), 'ship')
})

test('the hand follows the lever, the jaws release, then the deck descends for the return', () => {
  const f = scene(Phase.ReleaseDeck)
  const g = f.g
  assert.equal(released(g), false)
  arrive(f)
  const high = handle(g)
  until(f, (g) => g.age >= tripLever - 1 / 60)
  assert.ok(handle(g).y > high.y)
  assert.ok(lever(g) < 1)
  assert.equal(released(g), false)
  step(f, 1 / 60)
  assert.equal(released(g), true)
  assert.equal(lever(g), 1)
  assert.equal(descent(g), 0)
  until(f, (g) => g.age >= readyAt(g))
  assert.equal(descent(g), 1)
  assert.match(transmission(g), /free/)
})

test('original saves and reduced motion have the same settled consequences at every stop', () => {
  for (const phase of Object.values(Phase)) {
    const g = restore({ version: 1, phase, teeth: 1 })
    const where = phase < Phase.BoardFloat ? 'rack' : phase < Phase.HookCable ? 'hands' : 'ship'
    assert.equal(battery(g), where)
    assert.equal(released(g), phase >= Phase.LaunchPier)
    if (phase !== Phase.Home) assert.ok(transmission(g).length)
    const f = scene(phase)
    f.g = restore(checkpoint(g))
    f.g.arrived = true
    step(f, 1 / 60, true)
    assert.equal(battery(f.g), where)
    assert.equal(lever(f.g), lever(g))
    assert.equal(transmission(f.g), transmission(g))
    assert.deepEqual(checkpoint(restore(checkpoint(g))), checkpoint(g))
  }
})
