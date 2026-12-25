import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  station,
  initial,
  step,
  Phase,
  geometry,
  restore,
  checkpoint,
  suspend,
  machines,
  cargoSwitch,
  brakeReady,
  loadTension,
  crossingPosition,
  readyAt,
} from '../src/world.ts'
import {
  battery,
  cargo,
  loadStop,
  scaleLoad,
  returnAge,
  transmission,
  listening,
  situation,
} from '../src/rescue.ts'
import {
  companion,
  pressure,
  brakeGrip,
  serviceTrack,
  reply,
  beat,
  voiceTime,
  wristSignal,
} from '../src/companion.ts'
import { guidePlayer } from '../src/guidance.ts'

function frame(p, w = 1366, h = 768) {
  const s = station(w, h)
  return { g: create(p), s, b: initial(s, p) }
}
function meet(f) {
  f.b.x = geometry(f).x + 0.14 * f.s.unit
  f.b.y -= geometry(f).dy
}
function tick(f, n = 1, reduce = false) {
  for (let i = 0; i < n; i++) step(f, 1 / 60, reduce)
}
function until(f, predicate, reduce = false) {
  for (let i = 0; i < 700; i++) {
    if (predicate(f.g)) return
    tick(f, 1, reduce)
  }
  assert.fail('Still waiting in ' + f.g.phase + ' at ' + f.g.age)
}

test('spare, overload, pressure switch, bridge withdrawal and loading occur in that order', () => {
  const f = frame(Phase.UpperDeck)
  const { g } = f
  meet(f)
  until(f, (g) => g.phase === Phase.BoardFloat)
  meet(f)
  until(f, (g) => g.age >= cargoSwitch - 0.14)
  assert.equal(battery(g), 'hands')
  assert.ok(pressure(f) > 0 && pressure(f) < 1)
  assert.equal(loadStop(g), 1)
  assert.equal(machines(g).freight, false)
  assert.equal(cargo(g), 0)
  assert.equal(g.travel, 0)
  const a = companion(f, g.clock)
  assert.equal(a.x, serviceTrack(f).switchX)
  until(f, (g) => machines(g).freight)
  assert.equal(pressure(f), 1)
  assert.equal(loadStop(g), 1)
  assert.equal(cargo(g), 0)
  until(f, (g) => g.travel)
  assert.equal(cargo(g), 1)
  assert.ok(g.age >= readyAt(g) + 0.34)
})

test('the scale feels both boots before the cell, trips the stop and unloads on departure', () => {
  const f = frame(Phase.UpperDeck)
  const { g } = f
  assert.equal(scaleLoad(g), 0)
  meet(f)
  until(f, (g) => g.phase === Phase.BoardFloat)
  assert.equal(battery(g), 'rack')
  assert.equal(scaleLoad(g), 0.32)
  until(f, (g) => battery(g) === 'hands')
  assert.ok(scaleLoad(g) < 0.34)
  until(f, (g) => scaleLoad(g) === 1)
  assert.equal(loadStop(g), 0)
  until(f, (g) => loadStop(g) === 1)
  assert.equal(scaleLoad(g), 1)
  assert.equal(scaleLoad(restore(checkpoint(g))), 1)
  meet(f)
  until(f, (g) => g.travel > 0.23)
  assert.equal(scaleLoad(g), 0)
})

test('engine then tension then brake, before the hook can be caught', () => {
  const f = frame(Phase.LiftTraveler)
  f.b.w = f.s.narrow
  until(f, (g) => g.phase === Phase.HookCable)
  const { g } = f
  meet(f)
  until(f, (g) => g.age >= loadTension)
  assert.equal(battery(g), 'ship')
  assert.equal(machines(g).brake, false)
  assert.equal(g.hold, 0)
  const high = brakeGrip(f).y - serviceTrack(f).y
  until(f, (g) => g.age >= brakeReady - 0.06)
  assert.equal(g.hold, 0)
  assert.equal(machines(g).brake, false)
  assert.ok(pressure(f) < 1)
  assert.equal(companion(f, g.clock).x, serviceTrack(f).brake)
  until(f, (g) => machines(g).brake)
  assert.ok(brakeGrip(f).y - serviceTrack(f).y > high + 0.32 * f.s.unit)
  assert.equal(g.hold, 0)
  until(f, (g) => g.phase === Phase.WindWinch)
  assert.equal(machines(g).brake, true)
  assert.equal(machines(g).unpinned, false)
})

test('a single rider holds the brake until the pilot has crossed and the last boot clears', () => {
  const f = frame(Phase.LaunchPier)
  const { g, s } = f
  meet(f)
  until(f, (g) => g.travel > 0.56)
  assert.equal(crossingPosition(f).onShip, true)
  assert.equal(machines(g).brake, true)
  assert.equal(companion(f, g.clock).x, serviceTrack(f).brake)
  f.b.y += s.unit
  until(f, (g) => g.phase === Phase.LowerFloat)
  let last = companion(f, g.clock)
  assert.equal(machines(g).brake, true)
  for (let i = 0; i < 144; i++) {
    tick(f)
    const at = companion(f, g.clock)
    assert.equal(at.onShip, false)
    assert.ok(Math.hypot(at.x - last.x, at.y - last.y) < s.unit * 0.053)
    last = at
  }
  assert.equal(last.legs, 1)
  assert.equal(machines(g).brake, false)
  assert.ok(last.y > serviceTrack(f).deck + s.h * 0.14)
})

test('one continuous position, ownership and safe interruption on either side of the seam', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [1366, 768],
    [2560, 1305],
  ]) {
    const f = frame(Phase.CollectLamp, w, h)
    const { g, b, s } = f
    meet(f)
    until(f, (g) => g.travel > 0.29)
    b.x += s.unit * 1.45
    tick(f)
    assert.equal(g.returning, true)
    const back = companion(f, g.clock)
    assert.equal(back.onShip, false)
    until(f, (g) => g.travel === 0)
    assert.equal(companion(f, g.clock).onShip, false)
    meet(f)
    let last = companion(f, g.clock),
      crossings = 0
    for (let i = 0; i < 500 && g.phase === Phase.CollectLamp; i++) {
      tick(f)
      const at = companion(f, g.clock)
      assert.ok(Math.abs(at.x - last.x) < s.unit * 0.11, 'jump in ' + w + ' × ' + h)
      if (at.onShip !== last.onShip) {
        assert.ok(at.onShip)
        crossings++
        b.x += s.unit * 1.45
        b.y -= s.unit
        suspend(g)
        last = { ...at, x: at.x + s.unit * 1.45 }
      } else last = at
    }
    assert.equal(crossings, 1)
    assert.equal(g.phase, Phase.LiftLamp)
    assert.equal(companion(f, g.clock).onShip, true)
  }
})

test('a wide return keeps both flashes, the answering gesture and the quiet interval, including reduced motion', () => {
  for (const reduce of [false, true]) {
    const f = frame(Phase.LaunchPier)
    const { g } = f
    f.b.w = f.s.wide
    meet(f)
    until(f, (g) => g.phase === Phase.LowerFloat, reduce)
    const read = guidePlayer()
    assert.doesNotMatch(situation(g), /flashes/)
    for (const second of [2.05, 2.05 + beat, 4.21, 4.21 + beat, 11.85]) {
      until(f, (g) => returnAge(g) >= second, reduce)
      assert.equal(listening(g), true)
      assert.equal(transmission(g), '')
      const advice = read(f, false)
      assert.equal(advice.goal + advice.detail, '')
      assert.equal(advice.demonstrate, false)
      assert.match(read(f, true).goal, /passenger/)
      if (second < 3) assert.ok(reply(g, reduce ? 0 : g.clock) > 0.94)
      else if (second < 5) assert.ok(wristSignal(g, reduce ? 0 : g.clock) > 0.94)
      assert.ok(Math.abs(voiceTime(g) - second) < 0.02)
    }
    assert.equal(g.phase, Phase.CollectLamp)
    tick(f, 20, reduce)
    assert.ok(transmission(g))
    const saved = restore(checkpoint(g))
    assert.ok(!listening(saved))
    assert.equal(reply(saved, 1), 0)
  }
})

test('a version 1 winch and old open shutter restore to the same earned release state', () => {
  for (const teeth of [0, 1, 2]) {
    const save = { version: 1, phase: 6, teeth }
    const g = restore(save)
    assert.deepEqual(checkpoint(g), save)
    assert.equal(machines(g).brake, true)
    assert.equal(g.hoist, teeth / 3)
    assert.equal(machines(g).unpinned, false)
    assert.equal(battery(g), 'ship')
  }
  const open = restore({ version: 1, phase: 7, teeth: 0 })
  assert.equal(machines(open).unpinned, true)
  assert.equal(machines(open).brake, true)
  assert.match(situation(open), /lever/)
})

test('detents reject hand tremor, preserve short strokes, and ignore display and stream changes', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [1366, 768],
    [2560, 1305],
  ]) {
    const f = frame(Phase.WindWinch, w, h)
    const { g, s, b } = f
    tick(f, 20)
    for (let j = 0; j < 180; j++) {
      b.x += j % 2 ? -3 : 3
      tick(f)
    }
    assert.equal(g.pull, 0)
    assert.equal(g.teeth, 0)
    b.x += w * 0.55
    f.s = station(w + 1, h)
    tick(f)
    f.s = s
    b.x -= w * 0.55
    tick(f)
    assert.equal(g.pull, 0)
    assert.equal(g.teeth, 0)
    const start = b.x
    const length = Math.ceil(geometry(f).reach / 8) + 1
    for (let j = 0; j < 8 && g.phase === Phase.WindWinch; j++) {
      for (let k = 1; k <= length && g.phase === Phase.WindWinch; k++) {
        b.x = start + k
        tick(f)
      }
      b.x = start
      tick(f, 6)
    }
    tick(f, 55)
    assert.equal(g.phase, Phase.ReleaseDeck, w + ' × ' + h)
  }
})
