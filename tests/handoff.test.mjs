import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Phase,
  create,
  initial,
  geometry,
  station,
  step,
  readyAt,
  shutterOpen,
  restore,
  checkpoint,
} from '../src/world.ts'
import { situation, transmission } from '../src/rescue.ts'
import { monitor, cabinMeasurements, cabinMotion } from '../src/bridge.ts'
import { trajectory, liftOff } from '../src/boarding.ts'

const sizes = [
  [320, 480],
  [390, 844],
  [480, 320],
  [568, 320],
  [667, 375],
  [844, 390],
  [962, 420],
  [1024, 600],
  [1080, 494],
  [1366, 768],
  [1350, 620],
  [1350, 808],
  [1440, 810],
  [1620, 798],
  [1920, 951],
  [2560, 1305],
  [3440, 1210],
  [3840, 1984],
]

test('an opening locker is announced as open only when the latch and shutter have cleared', () => {
  const g = create(Phase.UpperDeck)
  g.arrived = true
  for (g.age = 0; g.age < shutterOpen; g.age += 1 / 60) {
    assert.equal(transmission(g), '')
    assert.match(situation(g), /lower latch/)
  }
  assert.ok(readyAt(g) >= shutterOpen)
  assert.match(transmission(g), /open/)
  assert.match(situation(g), /open/)
  const saved = restore(checkpoint(g))
  assert.equal(transmission(saved), transmission(g))
  assert.equal(situation(saved), situation(g))
})

test('the screen change is detected even if the origin arrives a frame before the new display details', () => {
  const win = {
    devicePixelRatio: 1,
    screenX: 30,
    screenY: 40,
    outerWidth: 510,
    outerHeight: 420,
    screen: { width: 2560, height: 1440, availLeft: 0, availTop: 0 },
  }
  const origin = monitor(win)
  win.screenX = 900
  assert.equal(monitor(win), origin)
  win.screenX = 2710
  const first = monitor(win)
  assert.notEqual(first, origin)
  win.screen.availLeft = 2560
  assert.notEqual(monitor(win), first)
  assert.notEqual(monitor(win), origin)
  const adjacent = monitor(win)
  win.devicePixelRatio = 1.25
  assert.notEqual(monitor(win), adjacent)
})

test('both occupied lift saves start level at the previous landing, without repeating the crossing', () => {
  for (const [w, h] of sizes)
    for (const phase of [Phase.LiftTraveler, Phase.LiftLamp]) {
      const s = station(w, h),
        b = initial(s, phase),
        g = restore({ phase, version: 1, teeth: 0 })
      const f = { s, b, g }
      assert.ok(geometry(f).near)
      assert.equal(geometry(f).float, 'raise')
      assert.equal(geometry(f).spring, 0)
      for (let i = 0; i < 150; i++) step(f, 1 / 60)
      assert.equal(g.travel, 0)
      assert.equal(g.phase, phase)
    }
})

test('small native rounding errors do not hide the piston stroke or award lift credit', () => {
  const s = station(1352, 619),
    g = create(Phase.LiftTraveler),
    b = initial(s, g.phase)
  g.arrived = true
  g.age = 0.68
  b.w += 3
  const { spring, waterline, lift } = geometry({ s, b, g })
  assert.ok(spring > 0 && waterline > 0.05)
  assert.equal(lift, 0)
  b.w = s.wide * 1.15
  assert.equal(geometry({ s, b, g }).spring, 0)
})

test('the stationary corner does not jump during an asynchronous native resize', () => {
  const sample = cabinMeasurements()
  const target = {
    devicePixelRatio: 1,
    screenX: 1055,
    screenY: 153,
    outerWidth: 789,
    outerHeight: 602,
    innerWidth: 773,
    innerHeight: 528,
    screen: { width: 2560, height: 1440, availLeft: 0, availTop: 0 },
  }
  const first = sample(1, target, 0)
  assert.deepEqual(first.pose, { x: 1063, y: 219, w: 773, h: 528 })
  // Outer frame has moved ahead, leaving four intermediate viewport
  // measurements. Each one still belongs to the same fixed corner.
  target.outerWidth = 766
  for (const [i, innerWidth] of [769, 764, 756, 750].entries()) {
    target.innerWidth = innerWidth
    const { pose, adjusting } = sample(1, target, 10 + 16 * i)
    assert.deepEqual(pose, { x: 1063, y: 219, w: innerWidth, h: 528 })
    assert.equal(adjusting, innerWidth !== 750)
  }
  target.screenX += 40
  assert.equal(sample(1, target, 96).pose.x, 1103)
  // A changed browser toolbar is a real new inset after it settles.
  target.outerHeight += 35
  assert.equal(sample(1, target, 110).adjusting, true)
  assert.equal(sample(1, target, 245).pose.y, 254)
  assert.equal(sample(1, target, 260).adjusting, false)
})

test('a fractional-scale keyboard move has one measured position and no growing viewport', () => {
  const calls = []
  const w = {
    navigator: { platform: 'Win32' },
    screen: { width: 2048, height: 1152, availLeft: 0, availTop: 0 },
    devicePixelRatio: 1.25,
    screenX: 678,
    screenY: 368,
    outerWidth: 587,
    outerHeight: 550,
    innerWidth: 572,
    innerHeight: 478,
    moveTo: (x, y) => calls.push(['move', x, y]),
    resizeTo: (x, y) => calls.push(['size', x, y]),
  }
  let zoom = 1
  const motion = cabinMotion(w, () => zoom)
  const first = motion.measure(0)
  motion.move(696, 368, 1)
  assert.deepEqual(calls, [
    ['move', 696, 368],
    ['size', 586, 549],
  ])
  // A request alone is not movement. The OS can decline it.
  assert.deepEqual(motion.measure(2), first)
  w.screenX += 18
  w.innerWidth += 2
  w.innerHeight += 1
  const rounded = motion.measure(10)
  assert.deepEqual(rounded.pose, { ...first.pose, x: first.pose.x + 18 })
  assert.equal(rounded.adjusting, false)
  motion.move(714, 368, 40)
  assert.deepEqual(calls.at(-1), ['size', 586, 549])
  w.screenX += 18
  assert.equal(motion.measure(42).pose.w, 572)
  w.screen.availLeft = 200
  assert.notEqual(motion.measure(44).display, first.display)
  assert.equal(motion.measure(45).pose.w, 574)
  w.screen.availLeft = 0
  assert.equal(motion.measure(180).pose.w, 574)
  motion.move(732, 368, 200)
  w.screenX += 18
  w.innerWidth += 4
  assert.equal(motion.measure(201).pose.w, 578)
  motion.resize(600)
  assert.deepEqual(calls.at(-1), ['size', 599, 549])
  w.innerWidth = 573
  assert.equal(motion.measure(202).pose.w, 573)
  // A 125 percent page zoom on a 100 percent screen needs no correction.
  zoom = 1.25
  motion.move(750, 368, 214)
  assert.deepEqual(calls.at(-1), ['move', 750, 368])
  motion.resize(610)
  assert.deepEqual(calls.at(-1), ['size', 610, 550])
})

test('reduced motion leaves both raised loads in view before cutting to their destination', () => {
  for (const phase of [Phase.LiftTraveler, Phase.LiftLamp]) {
    const s = station(390, 844),
      f = { s, b: initial(s, phase), g: create(phase) }
    for (let i = 0; i < 65; i++) step(f, 1 / 60, true)
    f.b.w = s.narrow
    for (let i = 0; i < 30; i++) step(f, 1 / 60, true)
    assert.equal(f.g.phase, phase)
    assert.equal(geometry(f).lift, 1)
    for (let i = 0; i < 20; i++) step(f, 1 / 60, true)
    assert.equal(f.g.phase, phase + 1)
    assert.equal(f.g.arrived, false)
  }
})

test('both passengers stay in view as the hull clears the side of the glass', () => {
  for (const [w, h] of sizes) {
    const s = station(w, h),
      b = initial(s, Phase.LiftLamp),
      g = create(Phase.Home)
    b.w = s.narrow
    const k = Math.min(s.unit / 418, (b.h * 0.41) / 704)
    let outside = false
    for (let i = 0; i < 194; i++) {
      g.age = liftOff + i / 60
      const { x, y, magnification: m } = trajectory({ s, b, g }, b.w, b.h * 0.586, s.unit)
      const rear = x - 425 * k * m,
        nose = x + 1258 * k * m
      assert.ok(rear > 0 && nose < w)
      if (!i) assert.ok(rear >= b.x && nose <= b.x + b.w)
      const underHeader = (x, y) => x > b.x && x < b.x + b.w && y < b.y && y > b.y - 67
      assert.equal(underHeader(x - 0.04 * s.unit * m, y - 0.8 * s.unit * m), false)
      assert.equal(underHeader(x + 431 * k * m, y - 0.62 * s.unit * m), false)
      if (rear > b.x + b.w || y + s.unit * m * 1.2 < b.y) outside = true
    }
    assert.ok(outside)
  }
})
