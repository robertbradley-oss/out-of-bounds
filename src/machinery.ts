import { Pen, night, pulse } from './ink'
import {
  Phase,
  clamp,
  ease,
  floor,
  geometry,
  socket,
  mix,
  arrival,
  shutterStart,
  shutterOpen,
  loadTension,
  brakeReady,
  drumHeight,
  machines,
  type Frame,
} from './world'
import { brakeGrip, pressure, serviceTrack } from './companion'
import { pier, ready } from './vista'

const steel = '#415264'
export function platform(d: Pen, x: number, y: number, u: number, t: number, fullSpan = x) {
  const c = d.c
  c.save()
  c.translate(x, y)
  const width = x + 1
  const scale = u / 194
  const end = Math.min(width * 0.38, u * 1.6)
  const post = Math.min(width * 0.65, u * 3.02)
  // The painted lift house and its aerial travel between berths. The
  // outer walkway can telescope without taking the whole building with
  // it. Leave clearance for the manual release in portrait.
  const left = Math.max(
    0,
    Math.min(fullSpan * 0.35, scale * 333, fullSpan - u * 1.96, width - end - 0.6),
  )
  const tower = left > 1
  // The hut has two posts at columns 111 and 222 in the painting. Carry
  // them through the cropped edge even on the narrow phone composition.
  const shaft = tower && left > 180 * scale ? 111 * scale : Math.min(width * 0.18, u * 0.73)
  const leg = -width + (tower && left > 180 * scale ? left - 222 * scale : shaft * 0.85)
  // The support continues down into the ice. Leave sight lines through it.
  const bays = Math.ceil(c.canvas.height / c.getTransform().a / (u * 0.89)) + 1
  for (let i = 0; i < bays; i++) {
    const h = i * u * 0.89
    d.line([leg, h, leg + shaft, h + u * 0.86, leg, h + u * 0.86], night, u * 0.084)
    d.line([leg, h + u * 0.06, leg + shaft, h + u * 0.89], '#45525D', u * 0.012)
    d.box(
      leg - shaft * 0.23,
      h,
      shaft * 0.34,
      u * 0.91,
      d.grad(leg - shaft * 0.23, h, shaft * 0.34, 0, night, '#293747', night),
    )
    d.box(leg + shaft, h, shaft * 0.2, u * 0.91, night)
    d.line([leg + shaft * 1.19, h, leg + shaft * 1.19, h + u * 0.83], '#293342', u * 0.019)
  }
  d.line([leg + shaft, u * 1.73, -0.68 * u, u * 0.12], night, u * 0.128)
  d.line([leg + shaft, u * 1.79, -0.65 * u, u * 0.155], '#394857', u * 0.016)
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    c.moveTo(-u * (0.45 + i * 0.16), u * 0.13)
    c.bezierCurveTo(
      -u * 0.76,
      u * (0.93 + i * 0.35),
      -post * 1.16,
      u * (1.63 - i * 0.22),
      -post,
      u * 0.17,
    )
    c.strokeStyle = '#070f1b'
    c.lineWidth = u * (0.018 + 0.011 * i)
    c.stroke()
  }
  if (ready(pier)) {
    // Keep the hut and hazard paint at a fixed scale. Only repeat/crop
    // the plain middle span to meet the computed socket on wide displays.
    const draw = (sx: number, sw: number, at: number, w: number, top = 0) => {
      c.drawImage(pier, sx, top, sw, 724 - top, at, (top - 464) * scale, w, (724 - top) * scale)
    }
    if (tower) draw(333 - left / scale, left / scale, -width, left)
    const n = Math.max(1, Math.round((width - left - end) / (775 * scale)))
    const len = (width - left - end) / n
    const posts = Array.from({ length: n }, (_, i) => left + len * (i + 0.345) - width)
    const beam = posts[0]
    d.line([beam, u * 1.23, beam, u * 1.29, leg + shaft, u * 1.74], night, u * 0.104)
    d.line([beam, u * 1.32, leg + shaft, u * 1.77], '#424956', u * 0.019)
    for (let i = 0; i < n; i++) draw(333, 775, -width + left + i * len - 0.5, len + 1, 340)
    const tip = Math.min(scale * 137, end * 0.8)
    draw(1108, 605, -end, end - tip, 350)
    draw(2030, 138, -tip, tip + 0.5, 380)
    const joint = u * 1.298
    const from = tower ? leg : Math.min(leg, beam),
      to = posts[n - 1]
    d.box(
      from,
      joint - u * 0.061,
      to - from,
      u * 0.124,
      d.grad(from, joint - u * 0.061, 0, u * 0.12, '#3c4042', '#1b2029', night),
    )
    d.line([from, joint - u * 0.053, to, joint - u * 0.053], '#54575a', u * 0.009)
    for (const at of tower ? [leg, leg + shaft, ...posts] : posts) {
      d.box(at - u * 0.129, joint - u * 0.091, u * 0.273, u * 0.18, night, u * 0.025)
      d.box(
        at - u * 0.116,
        joint - u * 0.079,
        u * 0.246,
        u * 0.132,
        d.grad(at, joint - u * 0.1, 0, u * 0.16, '#4f4745', '#25262c', '#171a21'),
      )
      for (const corner of [-0.073, 0.078])
        d.oval(at + u * corner, joint - u * 0.023, u * 0.012, u * 0.012, '#80705e')
    }
    if (tower) {
      const aerial = -width + left - 157 * scale
      d.glow(aerial, -454 * scale, u * 0.13, '#ff9545', 0.24 + 0.38 * pulse(t))
      d.oval(aerial, -454 * scale, u * 0.017, u * 0.017, '#fedba3')
    }
  } else {
    d.box(-width, 0, width, u * 0.19, night)
    d.line([-width, 0, 0, 0], '#a2c4d1', 2)
  }
  c.restore()
}

function wheel(d: Pen, x: number, y: number, u: number, angle: number) {
  const c = d.c
  c.save()
  c.translate(x, y)
  c.scale(u / 100, u / 100)
  d.oval(-2, 2, 42, 42, night)
  d.oval(0, 0, 40, 40, '#394351')
  d.oval(-0.5, -1.1, 39.2, 39, '#8d9396')
  d.oval(0, 0, 38, 38, night)
  d.oval(0, 0, 35, 35, '#1b2430')
  c.rotate(angle)
  for (let j = 0; j < 16; j++) {
    d.box(-4, -37, 8, 10, '#af7350', 1)
    d.box(-3, -37, 6, 1.5, '#ffcb96')
    d.box(2, -36, 2, 8, '#693d2b')
    c.rotate(Math.PI / 8)
  }
  d.oval(0, 0, 31, 31, '#e7a16b')
  d.oval(-1, 1, 30, 30, '#87503b')
  d.oval(0, 0, 26, 26, night)
  for (let j = 0; j < 6; j++) {
    d.poly([-9, 6, -3, 27, 3, 27, 9, 6], j === 0 ? '#e59c54' : '#555f68')
    d.line([-6, 10, -2, 24], j === 0 ? '#ffdfa6' : '#9ba4aa', 1.4)
    d.oval(0, 28, 1.4, 1.4, night)
    c.rotate(Math.PI / 3)
  }
  d.oval(0, 0, 14, 14, '#918070')
  d.oval(0, 0, 12, 12, night)
  d.oval(0, 0, 7, 7, '#e4a175')
  d.oval(-1, 1, 4, 4, '#422d25')
  c.restore()
}

function gate(d: Pen, x: number, y: number, u: number, progress: number, locked: boolean) {
  const c = d.c
  c.save()
  c.translate(x - u * 0.59, y)
  c.scale(u / 100, u / 100)
  const level = clamp(progress)
  d.box(-50, -168, 100, 19, night, 3)
  d.box(-47, -166, 94, 13, d.grad(0, -166, 0, 13, '#8da6b6', '#425064', '#21242b'))
  d.box(-34, -163, 68, 13, night, 2)
  for (const side of [-1, 1]) {
    const at = side * 38
    d.box(at - 7, -151, 14, 151, night)
    d.box(at - 5, -149, 10, 149, d.grad(at - 5, 0, 10, 0, '#1b2534', '#677a88', '#384049'))
    if (ready(pier)) {
      c.save()
      c.globalAlpha *= 0.62
      c.drawImage(pier, 205, 545, 32, 170, at - 5, -149, 10, 149)
      c.restore()
    }
    d.oval(at + side * 2, -159, 3.5, 3.5, night)
    d.oval(at + side * 2, -160, 2.5, 2.5, '#a8947b')
    d.box(at - 8, -15, 16, 15, night, 1)
    d.box(at - 6, -14, 12, 6, '#a85f34')
    for (let i = 0; i < 7; i++) d.box(side * 38 - 4, -140 + i * 20, 5, 3, '#10151a')
  }
  const height = 149 * (1 - level)
  d.box(-34, -150, 68, height, night)
  for (let j = 0; j < height - 7; j += 10) {
    d.box(-32, j - 150, 64, 8, d.grad(0, j - 150, 0, 8, '#526476', '#293443', '#12212e'))
    for (const side of [-1, 1]) d.box(side * 27, -148 + j, 1.4, 2.7, '#a4a4a1')
    if (j % 30 === 0) d.box(-15, -149 + j, 12, 1, '#c9d7e454')
  }
  d.box(-42, height - 156, 84, 7, '#171920')
  for (let i = 0; i < 7; i++)
    d.line([-38 + 12 * i, height - 151, -35 + 12 * i, height - 155], '#c98954', 3.4)
  if (locked && level < 0.5) {
    c.save()
    c.globalAlpha *= 1 - ease(level * 2)
    c.translate(0, -118 + height * 0.47)
    const ink = level > 0 ? '#b8ffeb' : '#ffbe76'
    d.box(-16, -18, 32, 35, night, 4)
    const latch = ease(level * 8)
    d.line(
      [
        -7,
        -1,
        -7,
        -9 - latch * 4,
        -4,
        -12 - latch * 4,
        4,
        -12 - latch * 4,
        7,
        -9 - latch * 4,
        7,
        -3 - latch * 5,
      ],
      ink,
      3.1,
    )
    d.box(-11, -4, 22, 16, ink, 2)
    d.oval(0, 2, 2.7, 2.7, night)
    d.box(-1.4, 3, 2.8, 6, night, 1)
    c.restore()
  }
  for (let i = 0; i < 3; i++) {
    const lit = level >= (i + 1) / 3
    d.box(-30 + 22 * i, -159, 15, 5, lit ? '#ffce84' : '#705748', 1)
    if (lit) d.glow(-23 + 22 * i, -157, 14, '#ff9e49', 0.48)
  }
  c.restore()
}

// The pawl hangs beneath the maintenance trolley. Pressure from the rider
// keeps it engaged. With no weight on the shoe the return spring wins.
function winch(d: Pen, f: Frame, t: number, reduce: boolean) {
  const { s, g, b } = f,
    p = g.phase,
    c = d.c,
    u = s.unit
  const high = floor(s, 'top'),
    x = socket(s, Phase.HookCable),
    y = drumHeight(s)
  const cX = x - 0.68 * u,
    { brake } = serviceTrack(f)
  const rail = high + 0.88 * u
  const hand = s.dock - 1.57 * u
  const { cy, dx, dy, near } = geometry(f)
  const time = arrival(g, reduce)
  const engaged = machines(g).brake
  const press = pressure(f)
  // The loose end is parked at the axle until the pawl stops the wheel.
  const bearing = p === Phase.HookCable ? ease((time - brakeReady + 0.025) / 0.415) : 1
  const done = p >= Phase.ReleaseDeck
  const level = p > Phase.ReleaseDeck ? 1 : reduce ? (done ? 1 : g.teeth / 3) : g.hoist
  const load = p === Phase.WindWinch ? clamp(g.pull * 3) : 0
  c.save()
  if (p === Phase.HookCable) c.globalAlpha *= ease((time - 2.6) / 0.64)
  if (p === Phase.LowerFloat) c.globalAlpha *= 1 - ease((time - 0.36) / 0.78)
  if (c.globalAlpha === 0) {
    c.restore()
    return
  }
  // A short cantilever supports the drum, leaving sky around the ring.
  const strut = [
    cX + 0.28 * u,
    high + 0.175 * u,
    cX + 0.28 * u,
    rail,
    cX,
    y,
    cX - 0.32 * u,
    rail,
    cX - 0.32 * u,
    high + 0.175 * u,
  ]
  d.line(strut, night, 0.134 * u)
  d.line(strut, '#484c53', 0.076 * u)
  d.line(strut, '#7d7771', 0.015 * u)
  const guideX = Math.max(u * 0.086, brake - 0.31 * u)
  // One release line travels from the drum to the crane, the other
  // operates the guard over the handle. Neither is a second door.
  const takeup = [
    cX - u * 0.29,
    y,
    guideX,
    y - 0.17 * u,
    guideX,
    high - 0.17 * u,
    hand,
    high - 0.17 * u,
    hand,
    high - u * 0.49,
  ]
  d.line(takeup, night, 0.083 * u)
  d.line(takeup, '#706459', 0.048 * u)
  d.line(takeup, done ? '#a2dfd4' : '#d88a58', 0.018 * u)
  for (const [a, z] of [
    [guideX, high - 0.17 * u],
    [guideX, y - 0.17 * u],
  ]) {
    d.oval(a, z, 0.098 * u, 0.098 * u, night)
    d.oval(a, z, 0.072 * u, 0.072 * u, '#716557')
    d.oval(a, z, 0.041 * u, 0.041 * u, '#232734')
    d.oval(a, z, 0.017 * u, 0.017 * u, '#ce996c')
  }
  const spin =
    reduce || p !== Phase.HookCable
      ? 0
      : (ease((time - loadTension) / (brakeReady - loadTension)) - 1) * Math.PI * 2
  wheel(d, cX, y, u, level * Math.PI * 2 + load * 0.28 + spin)
  // The flywheel turns under its own weight. The helper must hold this
  // long handle to press the one-way pawl into the teeth before pulling.
  const grip = brakeGrip(f)
  const ax = cX + 0.277 * u,
    ay = y - 0.41 * u
  const pivotY = grip.y - serviceTrack(f).deck + high
  const arm = [grip.x, pivotY, ax, pivotY + 0.174 * u, ax, ay]
  d.line(arm, night, 0.128 * u)
  d.line(arm, '#c27037', 0.084 * u)
  d.line(arm, '#ffe2a0', 0.029 * u)
  for (const xx of [grip.x, ax]) {
    const yy = xx === ax ? ay : pivotY
    d.oval(xx, yy, u * 0.114, u * 0.114, night)
    d.oval(xx, yy, u * 0.083, u * 0.083, engaged ? '#6fd7cf' : '#e97d33')
    d.oval(xx, yy, u * 0.042, u * 0.042, '#452b1e')
    d.oval(xx, yy, u * 0.022, u * 0.022, '#ffe8ab')
  }
  const pawl = [
    ax,
    ay,
    cX + 0.056 * u,
    y + u * (-0.533 + 0.19 * press),
    cX - 0.086 * u,
    y + u * (-0.522 + 0.18 * press),
  ]
  d.line(pawl, night, u * 0.132)
  d.line(pawl, '#bd6b3c', u * 0.085)
  d.line(pawl, '#ffcf7d', u * 0.034)
  if (engaged) d.glow(cX, y - 0.36 * u, u * 0.29, '#99ffe4', 0.28 + load * 0.39)
  // Hold each tooth, even if the pulling end comes all the way back in.
  const free = machines(g).unpinned
  const gold = free ? '#93ecdf' : '#ffbe67'
  const caught = p === Phase.WindWinch
  const reach =
    p === Phase.HookCable && dx > 0 && Math.abs(dy) < u * 0.62
      ? (near ? 1 : ease((0.62 - Math.abs(dy) / u) / 0.35) * 0.69) * Math.min(dx, 0.79 * u)
      : 0
  const ringX = mix(cX, x - 0.07 * u + reach, bearing)
  const ringY = y + Math.sin(bearing * Math.PI) * 0.127 * u + (reach ? dy * (near ? 1 : 0.34) : 0)
  c.save()
  c.globalAlpha *= ease(bearing * 2.6)
  d.line([cX, y, ringX, ringY], night, u * 0.094)
  d.line([cX, y, ringX, ringY], '#b7754b', u * 0.06)
  d.line([cX, y - 0.017 * u, ringX, ringY - 0.017 * u], gold, u * 0.017)
  d.oval(ringX, ringY, u * 0.194, u * 0.194, night)
  d.oval(ringX, ringY, u * 0.152, u * 0.152, gold)
  d.oval(ringX, ringY, u * 0.092, u * 0.092, night)
  if (!done && !caught && engaged) d.glow(ringX, ringY, u * 0.47, '#ffa53a', 0.24 + 0.14 * pulse(t))
  c.restore()
  const release = !reduce && g.age < 0.58 ? g.release : null
  if (p === Phase.WindWinch || release) {
    c.save()
    c.beginPath()
    const slack = release ? ease((g.age - 0.1) / 0.48) : 0
    const tip = release ? mix(x + release.x * u, x - u * 0.08, slack) : b.x
    const lift = release
      ? y + release.y * u * (1 - slack) - Math.sin(slack * Math.PI) * u * 0.22
      : cy
    const bow = 1 - clamp((Math.hypot(tip - x, lift - y) / u) * 0.32)
    c.moveTo(x - u * 0.08, y)
    c.quadraticCurveTo(
      (x + tip) * 0.5 - u * (0.09 + 0.31 * clamp(Math.abs(lift - y) / u)),
      (y + lift) * 0.5 + u * (0.025 + 0.37 * bow * (1 - 0.84 * load)) * (1 - slack),
      tip + 1,
      lift,
    )
    c.strokeStyle = night
    c.lineWidth = u * 0.087
    c.stroke()
    c.strokeStyle = '#e6a666'
    c.lineWidth = u * 0.042
    c.stroke()
    c.setLineDash([u * 0.042, u * 0.078])
    c.lineDashOffset = -g.hoist * u * 2
    c.strokeStyle = '#5e402f'
    c.lineWidth = u * 0.032
    c.stroke()
    if (release) {
      d.oval(tip, lift, u * 0.054, u * 0.054, '#ffe1a0')
      d.glow(tip, lift, u * 0.43, '#ff932f', 0.7)
    }
    c.restore()
  }
  c.restore()
}

export function machinery(d: Pen, f: Frame, t: number, reduce: boolean) {
  const { s, g } = f,
    p = g.phase,
    u = s.unit,
    c = d.c
  if (p >= Phase.HookCable) return winch(d, f, t, reduce)
  const leaving = p === Phase.BoardFloat
  const x = socket(s, Phase.PowerFork),
    y = floor(s, 'low'),
    high = floor(s, 'top')
  const exit = p === Phase.UpperDeck || leaving
  const level =
    leaving || (reduce && exit)
      ? 1
      : exit
        ? ease((arrival(g) - shutterStart) / (shutterOpen - shutterStart))
        : 0
  const { cy, dx, dy, near } = geometry(f)
  const inputX = x - u * 0.78
  const barX = s.dock - u * 0.59
  c.save()
  if (p === Phase.PowerFork) {
    c.globalAlpha *= ease((arrival(g, reduce) - 0.78) / 0.74)
  }
  // A sliding catch rides a separate rail bolted under the main deck.
  d.box(-1, y - u * 0.09, x - u * 0.08, u * 0.21, night)
  d.line([0, y - u * 0.09, x - u * 0.13, y - u * 0.09], steel, u * 0.03)
  if (ready(pier)) {
    const count = Math.ceil(x / (u * 2.64)),
      span = (x - 0.11 * u) / count
    for (let i = 0; i < count; i++)
      c.drawImage(pier, 1418, 463, 522, 62, i * span - 1, y - u * 0.103, span + 1, u * 0.26)
    c.drawImage(pier, 358, 485, 126, 53, inputX - u * 0.34, y - u * 0.124, u * 0.68, u * 0.285)
  }
  const wire = [barX, high, barX, high + u * 0.22, inputX, y - u * 0.37, inputX, y, x, y]
  d.line(wire, night, u * 0.135)
  d.line(wire, '#756453', u * 0.105)
  d.line(wire, '#262734', u * 0.084)
  d.line(wire, exit ? '#ffd087' : '#aa7153', u * 0.035)
  {
    const top = high + u * 0.22,
      bottom = y - u * 0.37
    const reverse = !exit && Math.abs(cy - high) < u * 0.55
    const k =
      reduce || leaving ? 1 : exit ? ease(arrival(g) / 0.46) : (g.age * (reverse ? 0.9 : 0.49)) % 1
    const h = reverse ? 1 - k : k
    for (let i = 0; i <= 4; i++) {
      const r = i / 4,
        xx = mix(inputX, barX, r),
        yy = mix(bottom, top, r)
      const lit = exit ? r <= k : !reduce && Math.abs(r - h) < 0.137
      d.oval(xx, yy, u * 0.092, u * 0.092, night)
      d.oval(xx, yy, u * 0.073, u * 0.073, '#946445')
      d.oval(xx, yy, u * 0.05, u * 0.05, lit ? '#fff2ae' : '#3c3130')
      if (lit) d.glow(xx, yy, 0.21 * u, '#ffad43', 0.42)
    }
    if (!reduce && (!exit || k < 1))
      d.glow(mix(inputX, barX, h), mix(bottom, top, h), 0.3 * u, '#ffae52', 0.64)
  }
  const gold = exit ? '#93ecdf' : '#ffbb63'
  const socketShape = [
    x + 0.02 * u,
    y - 0.18 * u,
    x - 0.17 * u,
    y - 0.18 * u,
    x - 0.27 * u,
    y,
    x - 0.17 * u,
    y + 0.18 * u,
    x + 0.02 * u,
    y + 0.18 * u,
  ]
  {
    // The ship nose can span a short gap. Show the plunger compress
    // and stay in while the locking pins travel up to the gate.
    const pressure = exit ? 1 : ease(g.hold / 0.29)
    if (!exit && dx > 0 && Math.abs(dy) < u * 0.54) {
      const span = near ? dx : Math.min(dx * 0.63, u * 0.58) * ease((0.54 - Math.abs(dy) / u) / 0.3)
      const push = [x, y, x + span, y + clamp(dy, -u * 0.23, u * 0.23)]
      d.line(push, night, u * 0.129)
      d.line(push, '#8a9293', u * 0.084)
      d.line(push, gold, u * 0.035)
    }
    c.save()
    c.translate(-u * pressure * 0.105, 0)
    d.line(socketShape, night, u * 0.17)
    d.line(socketShape, '#9b6445', u * 0.112)
    d.line(socketShape, night, u * 0.081)
    d.line(socketShape, gold, u * 0.046)
    for (const j of [-1, 1]) {
      d.box(x - 0.14 * u, y + 0.075 * u * j - 0.036 * u, 0.17 * u, 0.072 * u, night, 1)
      d.box(x - 0.125 * u, y + 0.075 * u * j - 0.014 * u, 0.155 * u, 0.028 * u, gold)
      d.box(x - 0.035 * u, y + 0.18 * u * j - 0.051 * u, 0.09 * u, 0.102 * u, '#815538', 2)
      d.box(x - 0.025 * u, y + 0.18 * u * j - 0.042 * u, 0.071 * u, 0.084 * u, '#ffdc89', 1)
    }
    c.restore()
  }
  d.glow(x - u * 0.08, y, u * 0.55, '#ff8c35', exit ? 0.06 : 0.2 + 0.26 * pulse(t))
  c.restore()
  gate(d, s.dock, high, u, level, true)
}
