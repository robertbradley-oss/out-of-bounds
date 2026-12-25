import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  station,
  create,
  geometry,
  initial,
  step,
  checkpoint,
  restore,
  crossingPosition,
  chapter,
  directions,
  Phase,
} from '../src/world.ts'

const scene = (p, w = 1440, h = 900) => {
  const s = station(w, h)
  return { s, g: create(p), b: initial(s) }
}
function advance(f, t) {
  for (let k = 0; k < Math.round(t * 60); k++) step(f, 1 / 60)
}
function align(f) {
  const { x, dy } = geometry(f)
  f.b.x = x + f.s.unit * 0.16
  f.b.y -= dy
}
test('the first guide corrects only missed axes, then hands off to the astronaut', () => {
  const f = scene(Phase.FirstContact, 1366, 768)
  assert.equal(directions(f), 'Move left and down')
  f.b.y -= geometry(f).dy
  assert.equal(directions(f), 'Move left')
  f.b.x = f.s.dock - f.s.unit
  f.b.y += f.s.unit
  assert.equal(directions(f), 'Move right and up')
  f.b.x = f.s.dock
  assert.equal(directions(f), 'Move up')
  align(f)
  assert.equal(directions(f), 'Hold still')
  advance(f, 1.1)
  assert.equal(directions(f), 'Crossing')
  f.b.x += f.s.unit * 2
  advance(f, 0.6)
  assert.equal(directions(f), 'Move left')
})
test('the handle reverses for a high, empty float and clears once docking is possible', () => {
  for (const phase of [Phase.BoardFloat, Phase.CollectLamp]) {
    const f = scene(phase)
    f.b.w = f.s.narrow
    align(f)
    assert.match(directions(f), /striped edge right/)
    f.b.w = f.s.wide
    assert.equal(geometry(f).float, null)
    align(f)
    advance(f, 4.3)
    assert.match(directions(f), /striped edge left/)
    f.b.y += 50
    assert.equal(geometry(f).float, 'raise')
    f.b.w = f.s.narrow
    assert.equal(directions(f), 'Hold still')
  }
  const f = scene(Phase.LowerFloat)
  f.b.w = f.s.narrow
  assert.equal(geometry(f).float, 'lower')
  f.b.w = f.s.wide
  assert.equal(directions(f), 'Hold still')
})
test('a near miss on either axis, an occluded ledge and a fast pass all wait', () => {
  const f = scene(0)
  for (const [x, y] of [
    [0.9, 0],
    [-0.5, 0],
    [0, 0.4],
    [0, -0.4],
  ]) {
    align(f)
    f.b.x += x * f.s.unit
    f.b.y += y * f.s.unit
    advance(f, 1)
    assert.equal(f.g.travel, 0)
  }
  align(f)
  advance(f, 0.15)
  f.b.x += 200
  advance(f, 0.4)
  assert.equal(f.g.travel, 0)
})
test('interrupted crossings return before halfway and settle after halfway in both directions', () => {
  for (const p of [0, 2, 3, 7, 8, 10]) {
    const f = scene(p)
    align(f)
    advance(f, 1.16)
    assert.ok(f.g.travel > 0 && f.g.travel < 0.5)
    const before = crossingPosition(f)
    f.b.x += 300
    advance(f, 0.7)
    assert.equal(f.g.phase, p)
    assert.equal(f.g.travel, 0)
    align(f)
    for (let i = 0; i < 240 && f.g.travel <= 0.52; i++) step(f, 1 / 60)
    assert.ok(f.g.travel > 0.5)
    assert.notEqual(crossingPosition(f).onShip, before.onShip)
    assert.deepEqual(checkpoint(restore(checkpoint(f.g))), checkpoint(f.g))
    f.b.x += 300
    advance(f, 3.3)
    assert.equal(f.g.phase, p + 1)
  }
})
test('the upper fork stays locked until contact below', () => {
  for (const p of [1, 5]) {
    const f = scene(p)
    align(f)
    f.b.y -= 0.23 * f.s.h
    advance(f, 2)
    assert.equal(f.g.phase, p)
    align(f)
    advance(f, 1.2)
    assert.equal(f.g.phase, p + 1)
    advance(f, 4)
    assert.equal(f.g.phase, p + 1)
  }
})
test('the float requires a width change and early resizing is reversible', () => {
  const f = scene(3)
  f.b.w = f.s.narrow
  align(f)
  advance(f, 3)
  assert.equal(f.g.phase, 3)
  f.b.w = f.s.wide
  align(f)
  advance(f, 4.3)
  assert.equal(f.g.phase, 4)
  const lift = geometry(f).lift
  f.b.y -= 200
  advance(f, 3)
  assert.equal(f.g.phase, 4)
  assert.equal(geometry(f).lift, lift)
  f.b.w = f.s.narrow
  advance(f, 1.2)
  assert.equal(f.g.phase, 5)
})
test('three independent short pulls wind the winch, even across a reload', () => {
  const f = scene(6, 390, 844)
  align(f)
  for (let i = 1; i <= 3; i++) {
    advance(f, 1)
    f.b.x += geometry(f).reach * 0.39
    advance(f, 0.2)
    f.b.x -= geometry(f).reach * 0.39
    advance(f, 0.2)
    if (i < 3) {
      assert.equal(f.g.teeth, i)
      f.g = restore(checkpoint(f.g))
      assert.equal(f.g.teeth, i)
    }
  }
  assert.equal(f.g.phase, 7)
})
test('the signal must board separately before reaching the ending', () => {
  const f = scene(8)
  f.b.w = f.s.narrow
  align(f)
  advance(f, 4)
  assert.equal(f.g.phase, 9)
  f.b.w = f.s.wide
  advance(f, 2.5)
  assert.equal(f.g.phase, 10)
  align(f)
  advance(f, 3)
  assert.equal(f.g.phase, 11)
  f.b.w = f.s.narrow
  advance(f, 3)
  assert.equal(f.g.phase, 12)
  assert.equal(chapter(f.g.phase), 4)
})
test('corrupt and obsolete checkpoints restart safely', () => {
  for (const v of [
    { version: 0, phase: 6 },
    { version: 1, phase: -1 },
    null,
    '',
    [],
    { version: 1, phase: 1.5 },
    { version: 1, phase: 13 },
  ])
    assert.deepEqual(restore(v), create())
  assert.equal(restore({ version: 1, phase: 6, teeth: 100 }).teeth, 2)
})
test('grounded contact is reachable across desktop and mobile dimensions', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1366, 768],
    [2560, 1305],
  ]) {
    for (const phase of [0, 1, 2, 3, 5, 7, 8, 10]) {
      const f = scene(phase, w, h)
      align(f)
      assert.ok(f.b.x >= 0 && f.b.x + f.b.w <= w)
      assert.ok(f.b.y >= 33 && f.b.y + f.b.h <= h)
    }
  }
})
