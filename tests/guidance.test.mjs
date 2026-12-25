import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guidePlayer } from '../src/guidance.ts'
import { station, initial, create, Phase, geometry, floor, step } from '../src/world.ts'
function waiting(p) {
  const s = station(1280, 720)
  const f = { s, b: initial(s, p), g: create(p) }
  const instructions = guidePlayer()
  const read = (ask = false) => instructions(f, ask)
  const wait = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      step(f, 1 / 60)
      read()
    }
    return read()
  }
  read()
  return { f, read, wait }
}

test('name the first control and let the player experiment before showing the grip direction', () => {
  const opening = waiting(Phase.FirstContact)
  assert.equal(opening.read().action, '')
  assert.equal(opening.read(true).action, 'move')
  opening.wait(0.1)
  opening.f.b.y += 36
  assert.match(opening.read().detail, /top bar/)
  assert.match(opening.wait(2).detail, /top bar/)
  const { f, read, wait } = waiting(Phase.LiftTraveler)
  f.g.arrived = true
  assert.equal(read().action, '')
  assert.equal(wait(0.2).action, '')
  assert.equal(read().detail, '')
  assert.match(read(true).detail, /striped edge left/)
  assert.equal(wait(4.1).detail, '')
  assert.match(wait(3.1).detail, /striped edge left/)
  assert.match(read().detail, /raise the water/)
  assert.equal(f.g.phase, Phase.LiftTraveler)
  f.b.w -= f.s.unit * 0.2
  assert.equal(read().detail, '')
  f.b.y -= f.s.unit
  assert.match(read().detail, /only the striped edge/)
  f.b.w = f.s.narrow
  assert.deepEqual([read().action, read().detail], ['hold', 'Hold still'])
})
test('the familiar grip stays discoverable before the hint gives away the inverse', () => {
  for (const p of [Phase.LowerFloat, Phase.LiftLamp]) {
    const { f, read, wait } = waiting(p)
    assert.ok(wait(2).goal)
    assert.deepEqual([read().detail, read().action], ['', ''])
    const direction = p === Phase.LowerFloat ? 'lower' : 'raise'
    assert.equal(read(true).action, direction)
    assert.equal(wait(p === Phase.LowerFloat ? 15.6 : 9.6).action, direction)
    assert.equal(f.g.phase, p)
  }
})
test('matching the high platform explains why it cannot accept a passenger', () => {
  const { f, read, wait } = waiting(Phase.LowerFloat)
  wait(2)
  f.b.x = geometry(f).x
  f.b.y -= geometry(f).dy
  assert.ok(geometry(f).near)
  assert.equal(read().action, 'lower')
  assert.match(read().detail, /Widen.*barrier/)
  wait(1)
  assert.equal(f.g.hold, 0)
  f.b.w = f.s.wide
  wait(0.6)
  assert.equal(f.g.phase, Phase.CollectLamp)
  assert.equal(geometry(f).near, false)
})
test('a wrong translation or resize prompts help, progress resets it', () => {
  const { f, read, wait } = waiting(Phase.LowerFloat)
  wait(2)
  f.b.x -= f.s.unit * 0.5
  assert.equal(read().action, 'lower')
  const original = f.b.w
  f.b.w += f.s.unit * 0.42
  assert.equal(read().action, '')
  f.b.w = original
  assert.match(read().detail, /only the striped edge right/)
  f.b.w = f.s.wide
  assert.equal(read().action, 'hold')
  wait(0.5)
  assert.equal(f.g.phase, Phase.CollectLamp)
  assert.equal(read().detail, '')
})
test('an occluded landing or the wrong gate prompts a measured correction', () => {
  const { f, read, wait } = waiting(Phase.PowerFork)
  assert.match(read().goal, /spare.*fly/)
  wait(1)
  f.b.x = geometry(f).x
  f.b.y = floor(f.s, 'top') - 0.746 * f.b.h
  assert.match(read().detail, /Latch below.*down/)
  f.b.x -= f.s.unit
  assert.match(read().detail, /Uncover.*right/)
  assert.equal(f.g.hold, 0)
})
test('a near miss keeps the last correction available while the player reads the radio', () => {
  const { f, wait, read } = waiting(Phase.PowerFork)
  wait(2)
  f.b.y -= geometry(f).dy
  f.b.x = geometry(f).x + f.s.unit * 0.94
  assert.equal(read().detail, 'Move left')
  assert.equal(wait(3).detail, 'Move left')
  f.b.x -= f.s.unit * 0.58
  assert.equal(read().action, 'hold')
})

test('a rapid stroke gives each catch time to register without re-locking the pin', () => {
  const { f, wait, read } = waiting(Phase.WindWinch)
  wait(1)
  assert.equal(read().action, '')
  assert.equal(read(true).action, 'pull')
  const reach = geometry(f).reach
  f.b.x += reach
  wait(0.08)
  assert.equal(f.g.teeth, 1)
  const seen = new Set()
  let last = 0
  for (let i = 0; i < 84; i++) {
    step(f, 1 / 60)
    seen.add(read().detail)
    assert.ok(f.g.hoist >= last)
    last = f.g.hoist
  }
  assert.deepEqual([...seen].slice(0, 2), ['1 of 3 catches', '2 of 3 catches'])
  assert.equal(f.g.phase, Phase.ReleaseDeck)
  assert.equal(f.g.hoist, 1)
})
test('replaying the launch pier restores a cabin with room to widen', () => {
  for (const [w, h] of [
    [320, 568],
    [568, 320],
    [1280, 720],
    [2560, 1305],
  ]) {
    const s = station(w, h),
      b = initial(s, Phase.LaunchPier)
    const f = { s, b, g: create(Phase.LaunchPier) }
    b.x = s.dock
    b.y -= geometry(f).dy
    for (let i = 0; i < 450; i++) step(f, 1 / 60)
    assert.equal(f.g.phase, Phase.LowerFloat)
    assert.equal(geometry(f).float, 'lower')
  }
})
