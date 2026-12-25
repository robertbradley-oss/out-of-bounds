import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Phase,
  station,
  initial,
  create,
  geometry,
  crossingPosition,
  step,
  localBounds,
  checkpoint,
  restore,
  clamp,
  lowStop,
  palmPoint,
  suspend,
} from '../src/world.ts'
import { boardPassenger, bracketAt, catchAt, seatAt } from '../src/boarding.ts'
import { companion } from '../src/companion.ts'
import { guidePlayer } from '../src/guidance.ts'

const views = [
  [320, 480],
  [320, 568],
  [390, 844],
  [480, 320],
  [568, 320],
  [667, 375],
  [844, 390],
  [1024, 600],
  [1366, 768],
  [2560, 1305],
]
function frame(w, h, p = 0) {
  const s = station(w, h)
  return { s, b: initial(s, p), g: create(p) }
}
function tick(f, n = 1) {
  for (let i = 0; i < n; i++) step(f, 1 / 60)
}
function align(f, dx = 0.14) {
  const { x, dy } = geometry(f)
  f.b.x = x + dx * f.s.unit
  f.b.y -= dy
}
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' differs from ' + y)

test('a cold pane can pick up a mark without collecting an astronaut or moving the dock', () => {
  for (const [w, h] of views) {
    const f = frame(w, h)
    const { g, s, b } = f
    align(f, -1.53)
    const dock = geometry(f).x
    let hand
    for (let i = 0; i < 80 && !g.imprint; i++) {
      hand = crossingPosition(f)
      tick(f)
    }
    const mark = g.imprint
    assert.ok(mark)
    close(mark.x, (hand.x - b.x) / s.unit + palmPoint.x)
    close(mark.y, (hand.y - b.y) / s.unit + palmPoint.y)
    assert.equal(g.palm, 1)
    const old = { ...mark }
    b.x += s.unit * 2.74
    b.y -= s.unit * 0.7
    tick(f, 40)
    assert.deepEqual(g.imprint, old)
    assert.equal(geometry(f).x, dock)
    assert.equal(g.palm, 0)
    assert.equal(g.travel, 0)
    assert.equal(g.phase, Phase.FirstContact)
    assert.equal(restore(checkpoint(g)).imprint, null)
    tick(f, 510)
    assert.equal(g.imprint, null)
    align(f)
    tick(f, 290)
    assert.equal(g.phase, Phase.PowerFork)
    assert.ok(g.imprint)
  }
})

test('both landings and the service rail stay accessible by single taps, including at the screen limits', () => {
  for (const [w, h] of views) {
    for (const p of [0, 1, 2, 3, 5, 7, 8, 10]) {
      const f = frame(w, h, p)
      const { s, b } = f
      const { top, bottom } = localBounds(s)
      const stride = s.unit * 0.27
      assert.ok(top < bottom)
      b.y = clamp(b.y, top, bottom)
      for (let i = 0; i < 160; i++) {
        const { moveX, moveY, near } = geometry(f)
        if (near) break
        if (moveX) b.x = clamp(b.x + moveX * stride, 3, w - b.w - 3)
        else b.y = clamp(b.y + moveY * stride, top, bottom)
      }
      assert.ok(geometry(f).near, 'Missing ' + p + ' at ' + w + ' × ' + h)
      tick(f, 335)
      assert.equal(f.g.phase, p + 1)
    }
  }
})

test('the loading stroke lifts the passenger briefly without moving a window or claiming an action', () => {
  for (const [w, h] of views) {
    const f = frame(w, h, Phase.BoardFloat)
    const { g, b, s } = f
    align(f)
    for (let i = 0; i < 400 && g.phase === Phase.BoardFloat; i++) tick(f)
    assert.equal(g.phase, Phase.LiftTraveler)
    const before = { ...b }
    const initial = geometry(f)
    tick(f, 43)
    const top = geometry(f)
    assert.equal(top.lift, 0)
    assert.equal(top.float, 'raise')
    assert.ok(top.spring > 0.17 * s.unit)
    assert.ok(top.cy < initial.cy - 0.05 * s.unit)
    close(top.cy, b.y + b.h * (0.79 - 0.38 * top.waterline))
    assert.equal(geometry({ ...f, g: restore(checkpoint(g)) }).spring, 0)
    tick(f, 102)
    assert.equal(g.hold, 0)
    assert.equal(g.phase, Phase.LiftTraveler)
    assert.deepEqual(b, before)
    assert.equal(geometry(f).cy, initial.cy)
    // Early input takes precedence over the spring and every bit of
    // a small inward drag contributes to displacement.
    g.age = 0.67
    let level = 0
    for (let n = s.wide; n >= s.narrow; n--) {
      b.w = n
      const at = geometry(f)
      assert.ok(at.waterline >= level)
      level = at.waterline
    }
    assert.equal(geometry(f).spring, 0)
    tick(f, 31)
    assert.equal(g.phase, Phase.HookCable)
  }
})

test('meeting the service rail before lowering the float is safe and does not require another drag', () => {
  for (const [w, h] of views) {
    const f = frame(w, h, Phase.LaunchPier)
    const { b, g, s } = f
    align(f)
    for (let i = 0; i < 450 && g.phase === Phase.LaunchPier; i++) tick(f)
    assert.equal(g.phase, Phase.LowerFloat)
    b.w = s.wide
    align(f)
    b.w = s.narrow
    const guide = guidePlayer()
    tick(f, 174)
    assert.ok(geometry(f).lift > 0.99)
    assert.equal(guide(f, false).goal, '')
    assert.equal(guide(f, true).action, 'lower')
    assert.equal(guide(f, false).detail, '')
    const width = (level) => 1 / (level * (1 / s.narrow - 1 / s.wide) + 1 / s.wide)
    b.w = width(lowStop + 0.006)
    tick(f, 35)
    assert.equal(g.hold, 0)
    assert.equal(g.phase, Phase.LowerFloat)
    b.w = width(lowStop - 0.006)
    tick(f, 28)
    assert.equal(g.phase, Phase.CollectLamp)
    assert.equal(geometry(f).float, null)
    tick(f, 240)
    assert.equal(g.phase, Phase.LiftLamp)
    assert.equal(companion(f, g.clock).onShip, true)
    assert.equal(companion(f, g.clock).stride, 0)
  }
})

test('interrupting a passenger at the seam never advances the float from a stale arrival', () => {
  const f = frame(1366, 768, Phase.CollectLamp)
  const { g, b, s } = f
  align(f)
  tick(f, 58)
  assert.ok(g.travel > 0 && g.travel < 0.5)
  suspend(g)
  b.w = s.narrow
  tick(f, 75)
  assert.equal(g.travel, 0)
  assert.equal(g.phase, Phase.CollectLamp)
  assert.equal(geometry(f).float, 'lower')
  assert.equal(companion(f, g.clock).onShip, false)
  b.w = s.wide
  tick(f, 260)
  assert.equal(g.phase, Phase.LiftLamp)
})

test('the two hops touch the deck, both gloves and the padded bracket at every supported size', () => {
  for (const [w, h] of views) {
    const { narrow: width, height, unit: u } = station(w, h)
    const deck = height * 0.41
    const scale = Math.min(u / 418, deck / 704)
    const bracket = bracketAt(width, scale)
    const pose = (t) => boardPassenger(t, width, deck, u, scale, bracket)
    close(pose(0).lampY, deck)
    close(pose(0).lampX, width * 0.34)
    for (const at of [catchAt, 1.08, 1.52, 1.86, 2.08, 2.23]) {
      const p = pose(at)
      close(p.x + p.size * p.grip.x, p.lampX)
      close(p.y + p.size * p.grip.y, p.lampY)
      assert.equal(p.grip.amount, 1)
    }
    const finish = pose(seatAt)
    close(finish.lampX, bracket)
    close(finish.lampY, deck - 0.347 * u)
    assert.equal(finish.grip.amount, 0)
    assert.ok(finish.lampX + finish.lampSize * 0.24 < width)
    for (let i = 0; i < 200; i++) {
      const p = pose(i / 60)
      assert.ok(p.lampY - p.lampSize * 0.49 > 0)
      assert.ok(p.lampY <= deck + 0.0001)
    }
  }
})
