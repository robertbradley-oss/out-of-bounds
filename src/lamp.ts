import { Pen, night } from './ink'
import { brakeGrip, companion, pressure, serviceTrack } from './companion'
import { Phase, clamp, ease, mix, type Frame, arrival, cargoSwitch, brakeReady } from './world'

// Warm enamel, two dark apertures and a brass rim, after the painting.
// Even when clipped into the trolley the tucked feet are just visible.
export function lamp(
  d: Pen,
  x: number,
  y: number,
  u: number,
  t: number,
  pose: Pick<
    ReturnType<typeof companion>,
    'legs' | 'tilt' | 'flash' | 'look' | 'recoil' | 'stride'
  > & { rest?: number },
) {
  const { legs, tilt, flash, look, recoil, stride } = pose
  const c = d.c,
    scale = u / 100,
    k = Math.PI * stride,
    leap = Math.sin(k) ** 2
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  d.oval(0, 0, 20 - leap * 5, 2.5, '#040a15ab')
  const resting = 1 - legs
  if (resting > 0) {
    d.box(-18, -9 * resting, 36, 11 * resting, night, 2)
    d.box(-16, -8 * resting, 32, 6 * resting, '#7a6050', 2)
    for (const side of [-1, 1]) {
      d.oval(11 * side, 1, 5 * resting, 5 * resting, night)
      d.oval(11 * side, 1, 3 * resting, 3 * resting, '#a6b3b6')
      d.oval(11 * side, 1, 1.6 * resting, 1.6 * resting, '#302d30')
    }
  }
  c.translate(0, -leap * 10)
  const head = -24 - legs * 7 + 3 * recoil - (t ? 1.7 * flash : 0) - 0.8 * Math.sin(t * 3.1)
  for (const i of [-1, 1]) {
    const toe = i * (10 + Math.sin(2 * k) * 5),
      knee = i * (12 + resting * 3)
    const ankle = -3 - resting * 6 - i * leap * 1.65
    const limb = [i * 8, head + 7, knee, head * 0.5, toe, ankle]
    d.line(limb, night, 7)
    d.line(limb, '#a55724', 4.2)
    d.line([knee - 1, head * 0.5, toe - 1, ankle], '#fdba6b', 1.3)
    d.oval(knee, head * 0.5, 3.5, 3.4, '#3b251b')
    d.oval(knee - 0.5, head * 0.5 - 1, 1.9, 1.9, '#d09246')
    d.box(toe - 5, ankle - 3, 13, 6, night, 2.2)
    d.box(toe - 4, ankle - 2, 11, 3, '#d3924a', 1.5)
  }
  c.translate(0, head)
  c.rotate(tilt + 0.21 * Math.sin(k * 2))
  const blink = t && flash < 0.1 && Math.cos(t * 1.77 + 0.8) > 0.994 ? 0.18 : 1
  d.glow(0, 0, 67, '#ff872f', 0.32 + 0.38 * flash)
  d.glow(0, 0, 37, '#ffb134', 0.21 + 0.33 * flash)
  d.box(-23, -16, 46, 33, night, 7.2)
  d.box(-21.8, -15, 43.6, 30.6, d.grad(-4, -15, 5, 31, '#ffdc99', '#a55422', '#4d2819'), 6.2)
  c.translate(2.7 * look, 0)
  d.box(-18, -14, 36, 27, '#803610', 5)
  d.box(-16.7, -12.8, 33.4, 24.3, d.grad(0, -11, 0, 22, '#fffce2', '#ffde94', '#ffab45'), 4)
  d.box(-15, -11.1, 30, 21, '#fff6bd', 4)
  d.glow(0, 0, 27, '#fff298', 0.12 + flash * 0.78)
  d.line([-11, -11, 7, -11, 13, -10], '#fffefa', 1)
  for (const i of [-1, 1]) {
    const eye = i * 6.05 + 2.4 * look
    if ((pose.rest ?? 0) > 0.83) {
      d.line([eye - 2, 0.6, eye, 1.33, eye + 2, 0.6], '#522614', 1.95)
      continue
    }
    d.oval(eye, 0, 2.27, blink * (3 + (t ? flash * 0.66 : 0)), '#4d271a')
    d.oval(eye - 0.42, -0.6 * blink, 1.16, blink * 1.85, '#261913')
  }
  c.restore()
}

export function rail(d: Pen, f: Frame) {
  const { s } = f,
    u = s.unit,
    { x, y, deck, brake, down, switchX } = serviceTrack(f)
  const start = Math.max(0, brake - u * 0.45)
  const line = [start, y, x, y]
  for (const at of [start + u * 0.12, Math.max(start + u * 0.12, x - u * (0.14 + 1.03 * down))]) {
    d.line([at, deck + 0.12 * u, at, y + 0.046 * u], night, 0.066 * u)
    d.line([at - 0.014 * u, deck + 0.16 * u, at - 0.014 * u, y], '#655951', 0.024 * u)
  }
  if (down) {
    const brace = [start, y + 0.04 * u, x - 0.34 * u, y + 0.04 * u, start, y + 0.44 * u, start, y]
    d.line(brace, night, 0.075 * u)
    d.line(brace, '#635e5c', 0.017 * u)
  }
  d.line(line, night, 0.109 * u)
  d.line(line, '#586470', 0.068 * u)
  d.line([start, y - 0.022 * u, x, y - 0.022 * u], '#bcc3bf', 0.012 * u)
  for (let i = 0; start + i * u * 0.13 < x; i++)
    d.box(start + i * u * 0.13, y + 0.008 * u, 0.058 * u, 0.034 * u, '#101d2a')
  d.box(x - 0.056 * u, y - 0.05 * u, 0.076 * u, 0.095 * u, '#d3904d', 1)
  if (f.g.phase >= Phase.UpperDeck && f.g.phase <= Phase.HookCable)
    cargoControl(d, f, switchX, y, u)
}

function cargoControl(d: Pen, f: Frame, x: number, y: number, u: number) {
  const { s, g } = f
  const c = d.c,
    press = g.phase === Phase.HookCable ? 1 : pressure(f)
  const active = g.phase === Phase.BoardFloat
  const connecting = active ? ease((arrival(g) - cargoSwitch) / 0.48) : 0
  c.save()
  if (g.phase === Phase.HookCable) c.globalAlpha *= 1 - ease((arrival(g) - 2.71) / 0.59)
  const end = s.dock - u * 0.079,
    top = y - 0.756 * u
  const line = [x, y + u * 0.115, end, y + u * 0.115, end, top]
  d.line(line, night, u * 0.063)
  d.line(line, '#756961', u * 0.033)
  if (active || g.phase === Phase.LiftTraveler) {
    const r = g.phase === Phase.LiftTraveler ? 1 : connecting
    const xx = mix(x, end, clamp(r * 1.6)),
      yy = mix(y + 0.115 * u, top, clamp((r - 0.625) / 0.375))
    d.line([x, y + u * 0.115, xx, y + u * 0.115, xx, yy], '#ffba5b', u * 0.025)
    if (r && r < 1) d.glow(xx, yy, 0.26 * u, '#ff9e48', 0.8)
  }
  c.translate(x, y)
  c.scale(u * 0.01, u * 0.01)
  const toe = 32,
    height = -36 + press * 26
  d.line([toe, 4, toe, height], night, 9)
  d.line([toe, 4, toe, height], '#bcc7bd', 4)
  d.box(toe - 13, height - 3, 27, 8, night, 3)
  d.box(toe - 11, height - 2, 23, 5, press === 1 ? '#a6fff1' : '#ff8752', 2)
  d.line([0, 11, toe, 11, toe, 1], night, 9)
  d.line([0, 11, toe, 11, toe, 1], '#c0874f', 3)
  d.box(-26, -1, 52, 16, night, 3)
  d.box(-22, 2, 44, 8, '#855639', 2)
  d.box(-20, -6 + 5 * press, 40, 8, active ? '#ffa938' : '#bb8956', 2)
  d.box(-20, -6 + 5 * press, 40, 2, '#ffe1a4')
  d.box(-15, 11, 30, 17, night, 3)
  for (let i = -1; i <= 1; i++) d.line([i * 8 - 2, 19, i * 8 + 2, 14], '#edb169', 3.4)
  d.line([-11, 23, -6, 22, 0, 24, 6, 22, 11, 23], press ? '#98f6ff' : '#65a1c2', 2)
  if (active) d.glow(0, 4, 45, press ? '#ffbb5b' : '#ff7733', 0.28 + press * 0.33)
  c.restore()
}

// Both windows draw the same traveler on their side of the physical seam.
// A broken joint must never cast a second copy on the abandoned side.
export function drawFriend(d: Pen, f: Frame, t: number, room = false) {
  const { g, b, s } = f,
    u = s.unit
  if (g.phase === Phase.Home) return
  const a = companion(f, t)
  const atSeam =
    g.phase === Phase.CollectLamp && g.travel && !g.broken && Math.abs(a.x - b.x) < u * 0.36
  if (a.onShip !== room && !atSeam) return
  const c = d.c
  c.save()
  if (room) c.translate(-b.x, -b.y)
  lamp(d, a.x, a.y, u, t, a)
  toolArm(d, f, a, t)
  c.restore()
}

function toolArm(d: Pen, f: Frame, a: ReturnType<typeof companion>, t: number) {
  const { g, s } = f,
    u = s.unit
  const age = arrival(g),
    p = g.phase
  const { switchX, y } = serviceTrack(f)
  let extend = 0,
    x = a.x + 0.34 * u,
    top = a.y - 0.51 * u
  if (p === Phase.FirstContact) {
    const turn = t % 8
    extend = t ? ease((turn - 1.46) / 0.4) * (1 - ease((turn - 2.94) / 0.63)) : 0
    top -= a.flash * 0.106 * u
  } else if (
    p === Phase.BoardFloat ||
    p === Phase.LiftTraveler ||
    (p === Phase.HookCable && age < 2.75)
  ) {
    extend =
      p === Phase.BoardFloat
        ? ease((age - 1.46) / 0.38)
        : p === Phase.HookCable
          ? 1 - ease((age - 2.31) / 0.42)
          : 1
    x = switchX + 0.32 * u
    top = y + u * (-0.39 + 0.26 * (p === Phase.HookCable ? 1 : pressure(f)))
  } else if (
    p >= Phase.HookCable &&
    p <= Phase.LowerFloat &&
    (p !== Phase.LowerFloat || age < 0.8)
  ) {
    const at = brakeGrip(f)
    x = at.x
    top = at.y
    extend =
      p === Phase.HookCable
        ? ease((age - brakeReady + 0.89) / 0.37)
        : p === Phase.LowerFloat
          ? 1 - ease((age - 0.36) / 0.22)
          : 1
  } else if (p === Phase.LowerFloat || p === Phase.CollectLamp) {
    extend = g.travel
      ? 0
      : t
        ? (p === Phase.LowerFloat ? ease((g.age - 1.77) / 0.47) : 1) * (0.62 + 0.38 * a.flash)
        : 0.84
    x = a.x + 0.322 * u
    top = a.y - (0.59 + (t ? 0.066 * a.flash : 0)) * u
  }
  if (!extend) return
  const c = d.c
  c.save()
  c.translate(a.x, a.y)
  c.scale(0.01 * u, 0.01 * u)
  const dx = mix(18, ((x - a.x) * 100) / u, extend),
    dy = mix(-9, ((top - a.y) * 100) / u, extend)
  const elbow = 17 + (dx - 17) * 0.62
  const high = -11 + (dy + 11) * 0.27 + extend * 5
  const limb = [17, -10, elbow, high, dx, dy]
  d.line(limb, night, 8.1)
  d.line(limb, '#b16d35', 5.6)
  d.line(limb, '#ffd18b', 2)
  d.oval(elbow, high, 4.7, 4.7, night)
  d.oval(elbow - 0.5, high - 0.4, 2.8, 2.8, '#ecad58')
  c.translate(dx, dy)
  c.rotate(Math.atan2(dy - high, dx - elbow))
  const claw = [4, -5, -2, -5, -5, 0, -2, 5, 4, 5]
  d.line(claw, night, 6)
  d.line(claw, '#ffd087', 3.5)
  c.restore()
}

// Dock hardware deliberately has no face or rhythm. Two recessed bars
// join to form the illuminated threshold of the airlock.
export function shoe(d: Pen, x: number, y: number, u: number, side: number, locked = false) {
  const c = d.c
  c.save()
  c.translate(x, y)
  c.scale(u * 0.01 * side, u * 0.01)
  d.box(1, -29, 9.6, 30, night, 2)
  d.box(2, -27, 7, 24, '#657782', 1)
  d.box(2, -27, 2, 21, '#d2c7ac')
  d.box(0, -24, 11, 13, night, 2)
  d.box(0.2, -22, 9, 9, locked ? '#baffeb' : '#ffdaa0', 1.4)
  d.glow(4, -18, 22, locked ? '#60edc9' : '#ff9e42', 0.34)
  c.restore()
}

function shaft(d: Pen, x: number, y: number, tx: number, ty: number, r: number, intensity: number) {
  const c = d.c
  if (intensity <= 0) return
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(ty - y, tx - x))
  const length = Math.hypot(tx - x, ty - y)
  c.globalAlpha *= intensity
  c.globalCompositeOperation = 'lighter'
  d.poly(
    [0, -r * 0.14, length, -r, length, r, 0, r * 0.14],
    d.grad(0, -r, 0, r * 2, '#ffbe5b00', '#ffb3502b', '#ffd47e66', '#ffbc4926', '#ffb35000'),
  )
  d.line(
    [0, 0, length, 0],
    d.grad(0, 0, length, 0, '#ffe6a474', '#ffdc8a37', '#ffc57100'),
    r * 0.046,
  )
  d.glow(length, 0, r * 1.5, '#ffac3e', 0.32)
  c.restore()
}

// The light under the pier uses a prism at the edge. The outbound shaft
// and its two pulses are projected into the ship in station coordinates.
export function signalBeam(d: Pen, f: Frame, t: number, room = false, opening = false) {
  const { g, s, b } = f,
    u = s.unit
  if (g.phase > Phase.PowerFork) return
  const a = companion(f, t)
  const { deck } = serviceTrack(f)
  const c = d.c,
    start = a.x + 0.13 * u,
    top = a.y - 0.27 * u
  c.save()
  if (room) c.translate(-b.x, -b.y)
  const k =
    g.phase === Phase.PowerFork && g.arrived
      ? ease((g.age - 1.04) / 0.88)
      : Number(g.phase === Phase.PowerFork)
  const relay = s.dock - 0.122 * u,
    height = deck - 0.13 * u
  if (k < 1) {
    const ask = t ? 0.4 + 0.6 * ease(((t % 8) - 1.37) / 0.48) : 0.69
    shaft(d, start, top, relay, height, 0.16 * u, (ask + 0.42 * a.flash) * (1 - k))
    d.oval(relay, height, 0.053 * u, 0.053 * u, '#ffdf8d')
    d.glow(relay, height, u * 0.31, '#ffaf4b', 0.36 + 0.59 * a.flash)
  }
  if (opening) {
    const catchLight = t ? ease(((t % 8) - 1.35) / 0.48) * (1 - ease(((t % 8) - 3.6) / 0.9)) : 0.35
    shaft(d, relay, height, s.dock - 1.06 * u, deck - 0.82 * u, 0.22 * u, catchLight * 0.58)
  } else if (k < 1) {
    const lensX = b.x + 0.047 * u,
      lensY = b.y + b.h * 0.746 - 0.18 * u
    const tx = b.x + b.w * 0.58 + 0.345 * u,
      ty = b.y + b.h * 0.746 - u * 0.495
    const clear = ease((b.x - relay) / u + 0.42)
    const pass = (1 - k) * clear * (1 - 0.77 * ease(g.travel * 3))
    const cycle = g.phase === Phase.FirstContact ? (t % 8) - 1.74 : g.age - 0.47
    const pulse = t && cycle > 0 ? ease(cycle / 0.18) * (1 - ease((cycle - 1.14) / 0.49)) : 0
    // In portrait the incoming ray cuts the lower corner of the popup.
    // Both views see the incident ray up to the actual receiving lens.
    shaft(d, relay, height, lensX, lensY, 0.11 * u, (0.51 + 0.46 * a.flash) * pass)
    if (room) shaft(d, lensX, lensY, tx, ty, u * 0.14, pass * (0.12 + 0.44 * pulse))
    // Two rays leave the trolley, reflect off the dock and bend a
    // second time at the moving receiver. Keep the bright front clipped
    // against real glass, with exactly the same optical path on both sides.
    if (t)
      for (const lag of [0, 0.69]) {
        const time = cycle - lag
        if (time < -0.11 || time > 0.94) continue
        const second = time >= 0.43,
          first = time < 0.08
        const [x0, y0, x1, y1, r] = first
          ? [start, top, relay, height, (time + 0.11) / 0.19]
          : second
            ? [lensX, lensY, tx, ty, (time - 0.43) / 0.43]
            : [relay, height, lensX, lensY, (time - 0.08) / 0.35]
        const x = mix(x0, x1, clamp(r)),
          y = mix(y0, y1, clamp(r))
        const bright = pass * (1 - ease((time - 0.82) / 0.12))
        d.glow(x, y, u * (second ? 0.38 : 0.27), '#ffbd5a', bright * 0.76)
        c.save()
        c.globalAlpha *= bright
        d.line(
          [mix(x0, x1, clamp(r - 0.095)), mix(y0, y1, clamp(r - 0.095)), x, y],
          '#fff3c5',
          0.022 * u,
        )
        c.restore()
      }
  }
  if (k && (!room || b.x < s.dock)) {
    const aim = t ? ease((g.age - 2.8) / 0.91) * (1 - ease((g.age - 4.32) / 0.73)) : 0.2
    const x = mix(s.dock - 1.41 * u, s.dock - 1.31 * u, aim)
    const y = mix(deck - 0.48 * u, f.s.h * 0.712 - 0.36 * u, aim)
    shaft(d, start, top, x, y, u * 0.31, k * (0.6 + 0.32 * a.flash))
  }
  c.restore()
}
