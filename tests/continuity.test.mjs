import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  station,
  create,
  initial,
  geometry,
  step,
  crossingPosition,
  Phase,
  suspend,
  checkpoint,
  restore,
  needsSlack,
  localBounds,
} from '../src/world.ts'
import { zoomFactor } from '../src/bridge.ts'

function frame(w, h, p = 0) {
  const s = station(w, h)
  return { s, b: initial(s, p), g: create(p) }
}
const tick = (f, n) => {
  for (let i = 0; i < n; i++) step(f, 1 / 60)
}
const sizes = [
  [320, 568],
  [390, 390],
  [390, 844],
  [640, 400],
  [600, 680],
  [650, 720],
  [820, 390],
  [1366, 768],
  [2560, 1305],
]
test('waiting at the opening cannot play the first move', () => {
  for (const [w, h] of sizes) {
    const f = frame(w, h)
    f.b.y = Math.max(localBounds(f.s).top, f.b.y)
    tick(f, 360)
    assert.equal(f.g.phase, 0, w + '×' + h)
    assert.equal(f.g.hold, 0)
  }
})
test('every restored checkpoint waits for input, including upper decks on tall phones', () => {
  for (const [w, h] of [
    ...sizes,
    [360, 800],
    [375, 812],
    [393, 852],
    [412, 915],
    [1024, 1366],
    [320, 320],
  ]) {
    for (let phase = 0; phase < Phase.Home; phase++) {
      const f = frame(w, h, phase)
      f.g = restore({ version: 1, phase, teeth: 2 })
      const before = checkpoint(f.g)
      f.b.y = Math.max(localBounds(f.s).top, f.b.y)
      tick(f, 360)
      const key = w + '×' + h + ' checkpoint ' + phase
      assert.deepEqual(checkpoint(f.g), before, key)
      assert.equal(f.g.hold, 0, key)
      assert.equal(f.g.travel, 0, key)
    }
  }
})
test('a restored cable has room for a stroke, a pause cannot wind it', () => {
  for (const [w, h] of sizes) {
    const f = frame(w, h, Phase.WindWinch)
    f.g = restore(checkpoint(f.g))
    const right = w - f.b.w - 3
    const reach = geometry(f).reach
    const left = f.b.x
    assert.ok(right - left >= reach)
    tick(f, 30)
    suspend(f.g)
    f.b.x = right
    tick(f, 60)
    assert.equal(f.g.teeth, 0)
    assert.ok(needsSlack(f))
    f.b.x = left
    tick(f, 10)
    f.b.x = right
    tick(f, 1)
    assert.equal(f.g.teeth, 1)
    tick(f, 16)
    assert.equal(f.g.teeth, 2)
    tick(f, 16)
    assert.equal(f.g.phase, Phase.ReleaseDeck)
  }
})
test('a generous lamp alignment cannot solve the next machine', () => {
  for (const [w, h] of sizes) {
    const first = frame(w, h)
    first.b.x = first.s.dock + 0.15 * first.s.unit
    first.b.y += first.s.unit * 0.244 - geometry(first).dy
    tick(first, 500)
    assert.equal(first.g.phase, Phase.PowerFork)
    const water = frame(w, h, Phase.BoardFloat)
    water.b.x = water.s.dock - 0.229 * water.s.unit
    water.b.y -= geometry(water).dy
    tick(water, 320)
    assert.equal(water.g.phase, Phase.LiftTraveler)
    water.b.w = water.s.narrow
    tick(water, 300)
    assert.equal(water.g.phase, Phase.HookCable)
    for (let p = Phase.HookCable; p <= Phase.LowerFloat; p++) {
      const { b, s } = frame(w, h, p)
      assert.equal(b.w, s.narrow)
    }
  }
})
test('the landed traveler does not follow the departing cabin down', () => {
  for (const p of [Phase.ReleaseDeck, Phase.UpperDeck]) {
    const f = frame(1366, 768, p)
    f.b.x = geometry(f).x + f.s.unit * 0.29
    f.b.y -= geometry(f).dy
    for (let i = 0; i < 300 && f.g.travel < 0.5; i++) tick(f, 1)
    assert.ok(f.g.travel >= 0.5 && f.g.travel < 0.55)
    const at = crossingPosition(f)
    assert.equal(at.onShip, false)
    f.b.y += 200
    f.b.x += 300
    tick(f, 1)
    const after = crossingPosition(f)
    assert.equal(after.y, at.y)
    assert.ok(Math.abs(after.x - at.x) < 6)
    assert.equal(after.onShip, false)
  }
})
test('a downward or diagonal stroke can clear the pin, even with a fast return', () => {
  for (const [x, y] of [
    [0, 120],
    [81, 80],
    [84, -75],
  ]) {
    const f = frame(390, 844, Phase.WindWinch)
    tick(f, 28)
    const start = { ...f.b }
    f.b.x += x
    f.b.y += y
    tick(f, 1)
    assert.equal(f.g.teeth, 1)
    f.b = start
    tick(f, 42)
    assert.equal(f.g.phase, Phase.ReleaseDeck)
  }
})
test('a resize or a constant-radius sweep cannot ratchet the cable', () => {
  const f = frame(1280, 720, Phase.WindWinch)
  const { x, y } = geometry(f)
  const origin = x - f.s.unit * 0.08
  const vertical = y - f.b.h * 0.746
  for (let i = 0; i <= 180; i++) {
    const angle = (i * Math.PI) / 360
    f.b.x = origin + 130 * Math.cos(angle)
    f.b.y = vertical - 130 * Math.sin(angle)
    step(f, 1 / 60)
  }
  for (let i = 0; i < 100; i++) {
    f.b.h += 1
    f.b.w += 1
    step(f, 1 / 60)
  }
  assert.ok(f.g.pull < 1e-8)
  assert.equal(f.g.teeth, 0)
  assert.equal(f.g.phase, Phase.WindWinch)
})
test('a move can pull the cable despite fractional-scale rounding of the frame', () => {
  for (const [dw, dh] of [
    [2, 0],
    [2, 2],
    [-2, -1],
  ]) {
    const f = frame(1366, 768, Phase.WindWinch)
    tick(f, 40)
    f.b.x += geometry(f).reach + 25
    f.b.w += dw
    f.b.h += dh
    tick(f, 45)
    assert.equal(f.g.phase, Phase.ReleaseDeck)
  }
})
test('neither resizing by a few pixels at a time nor a large frame change pulls the cable', () => {
  const f = frame(1366, 768, Phase.WindWinch)
  tick(f, 40)
  for (let i = 0; i < 120; i++) {
    // Alternate moving just the top-left and just the bottom-right corner.
    f.b.x += 2
    f.b.y += 1
    f.b.w -= 2
    f.b.h -= 1
    tick(f, 1)
    f.b.w += 2
    f.b.h += 1
    tick(f, 1)
  }
  f.b.x += 280
  f.b.w += 12
  tick(f, 40)
  assert.equal(f.g.pull, 0)
  assert.equal(f.g.teeth, 0)
})
test('a new stream must establish its own hold', () => {
  const f = frame(1366, 768)
  f.b.x = geometry(f).x
  f.b.y -= geometry(f).dy
  tick(f, 49)
  assert.ok(f.g.hold > 0)
  suspend(f.g)
  tick(f, 8)
  assert.equal(f.g.travel, 0)
  tick(f, 20)
  assert.ok(f.g.travel > 0)
})
test('matching lamp centers is intentional and still exposes the power fork', () => {
  for (const [w, h] of sizes) {
    const f = frame(w, h)
    f.b.x = f.s.dock - f.s.unit * 0.174
    f.b.y -= geometry(f).dy
    tick(f, 315)
    assert.equal(f.g.phase, Phase.PowerFork)
    assert.ok(geometry(f).dx > f.s.unit * 0.28)
  }
})
test('page zoom differs from display scaling and tolerates frame insets', () => {
  for (const z of [0.5, 2 / 3, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]) {
    for (const frameWidth of [0, 15, 16]) {
      assert.equal(zoomFactor(1366, Math.round((1366 - frameWidth) / z)), z)
    }
  }
})
