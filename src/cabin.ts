import { departure, departureDeck, interior } from './pod'
import { acting } from './acting'
import { Pen, night, pulse } from './ink'
import {
  Phase,
  type Frame,
  geometry,
  crossingPosition,
  outbound,
  water,
  mix,
  ease,
  readyAt,
} from './world'
import { traveler } from './traveler'
import { drawFriend, shoe, signalBeam } from './lamp'
import { liftRails, pool, safetyArm, piston } from './ballast'
import { catchAt, liftOff } from './boarding'
import { behindGlass, drawStation } from './station'
import { condensation } from './glass'
import { drive, flightCell, hoist, socketPanel } from './equipment'
import { cargo, hullSpan, loadDepth, loadStop } from './rescue'
import { vista } from './vista'
import { contact, beam, deckHeight } from './light'

// A single enamel plate, visible before the battery is picked up.
// The same crossed-out cell rides the stop as it comes up through the rail.
function bridgeStop(d: Pen, span: number, y: number, u: number, stop: number) {
  const c = d.c
  c.save()
  c.translate(Math.min((0.24 * span) / 0.56, 0.82 * u), y)
  const size = Math.min(u, span * 0.72)
  c.scale(size / 100, size / 100)
  if (stop > 0) {
    for (const x of [-39, 32]) {
      const h = 49 * stop
      d.box(x, -h, 8, h + 4, night, 2)
      d.box(x + 1, -h, 6, h + 2, '#974a33')
      d.box(x + 2, -h, 2, h + 2, '#ffc995')
      d.box(x, -h - 5, 8, 7, '#fff0bb', 2)
      d.glow(x + 4, -h, 20, '#ff3717', stop)
    }
    d.box(-41, -51 * stop, 82, 12, night, 3)
    d.box(-39, -51 * stop + 2, 78, 8, '#ef5237', 2)
  }
  c.translate(0, -28 - 23 * stop)
  const r = 0.88 + 0.26 * stop
  c.scale(r, r)
  if (stop) d.glow(0, 0, 60, '#ff4d24', 0.54 * stop)
  d.oval(0, 0, 32, 32, night)
  d.oval(0, 0, 29, 29, stop ? '#ff5e3c' : '#dc7652')
  d.oval(0, 0, 24, 24, night)
  flightCell(d, 0, 0, 98)
  d.line([-19, -19, 19, 19], night, 8.3)
  d.line([-19, -19, 19, 19], stop ? '#ff512b' : '#ff8558', 4.9)
  c.restore()
}
function bridge(
  d: Pen,
  w: number,
  y: number,
  u: number,
  retract: number,
  stop: number,
  weightLimit: boolean,
) {
  if (retract >= 1) return
  const c = d.c
  c.save()
  const r = w * 0.56
  // Panels slide into the sill. The leading edge and stanchions travel together.
  c.translate(r * retract, 0)
  const span = r * (1 - retract)
  const count = Math.max(2, Math.round(r / (u * 0.48)))
  for (let i = 0; i <= count; i++) {
    const x = 0.07 * w + ((r - 0.07 * w) * i) / count
    if (x > span) break
    d.line([x, y, x, y - u * 0.39], night, 0.044 * u)
    d.line([x, y, x, y - u * 0.39], '#bd7d4b', 0.016 * u)
    d.box(x - u * 0.03, y - u * 0.055, u * 0.066, u * 0.06, '#4b3632')
  }
  if (span > 0.07 * w)
    for (const level of [0.19, 0.39]) {
      d.line([0.07 * w, y - level * u, span, y - level * u], night, 0.042 * u)
      d.line([0.07 * w, y - level * u, span, y - level * u], '#ecaa6b', 0.017 * u)
    }
  d.box(0, y, span, u * 0.095, night)
  d.box(0, y, span, u * 0.058, d.grad(0, y, 0, u * 0.058, '#ffdc98', '#805a41', '#3d2e2c'))
  for (let i = 0; i < span; i += u * 0.139) d.box(i, y + 0.012 * u, 0.024 * u, 0.024 * u, '#3e2c27')
  d.line([0, y, span, y], '#ffdcaa', 1.5)
  if (weightLimit && span > u * 0.12) bridgeStop(d, span, y, u, stop)
  if (retract > 0) {
    d.box(0, y, u * 0.087, u * 0.076, night, 1)
    d.box(u * 0.008, y + u * 0.009, u * 0.066, u * 0.047, '#ffbc69', 1)
  }
  c.restore()
}
export function drawCabin(d: Pen, f: Frame, t: number, reduce: boolean, viewport = f.b) {
  const { b, g, s } = f,
    p = g.phase,
    { cy, near, waterline: lift, spring, float } = geometry(f),
    y = cy - b.y
  const { w, h } = b,
    c = d.c
  const u = Math.min(s.unit, h * 0.36, w * 0.33)
  const span = hullSpan(f)
  const wet = water(p),
    finish = p === Phase.Home
  if (finish && !reduce && g.age >= liftOff) {
    // Both canvases now see the same hull crossing the real frame. Keep
    // drawing the sky through the emptied cabin until the tail clears.
    d.box(0, 0, viewport.w, viewport.h, '#071425')
    c.save()
    c.translate(-viewport.x, -viewport.y)
    drawStation(d, f, t, false, false)
    c.restore()
    return
  }
  const lowering = p === Phase.HookCable && !reduce
  const showLift = p === Phase.LowerFloat || p === Phase.BoardFloat
  const rise = reduce || !showLift ? 1 : cargo(g)
  const liftOut = lowering ? 1 - cargo(g) : 1
  const deck = finish ? departureDeck(h, reduce ? 2.2 : g.age) : deckHeight(f, reduce)
  const settling = g.arrived && g.age < readyAt(g)
  const connected = !g.broken && !settling && near && !float && p !== Phase.WindWinch
  vista(d, f, t, reduce, true)
  behindGlass(d, f, t, reduce)
  if (finish) c.globalAlpha = reduce ? 0.5 : 1 - ease((g.age - 2.91) / 1.08)
  d.box(0, 0, w, h, d.grad(0, 0, 0, h, '#06213742', '#07121e11', '#040e1d33', '#020714c9'))
  d.glow(w * 0.68, deck - u * 0.72, u * 1.78, '#f98c25', 0.28)
  c.globalAlpha = 1
  beam(d, f, t, true)
  signalBeam(d, f, t, true)
  const open = wet ? rise : lowering ? 1 - liftOut : 0
  if (!finish) {
    const retract = wet ? ease(rise * 1.85) : ease(open)
    bridge(d, span, deck, u, retract, loadStop(g), p <= Phase.BoardFloat)
    interior(d, span, deck, u)
    hoist(d, f, t, reduce, true)
    socketPanel(d, g, span * 0.58, deck, u, t)
  }
  {
    c.save()
    // The floor, rails, water and gate are one assembly. Let them go
    // together, after both feet are clear and the pilot has a grip.
    if (finish) {
      if (reduce) c.globalAlpha = 0
      else c.translate(0, h * 0.76 * ease((g.age - catchAt) / 1.2))
    }
    // The shallow cutaway is visible under the footbridge from the start.
    // Slide the same two guides and platform out as the gangway folds.
    const platform = finish ? deck : mix(h * (0.887 - 0.092 * lift), h * (0.79 - 0.38 * lift), open)
    const y = finish ? platform : Math.max(deck, platform)
    const opening = finish ? 1 : open
    // The tank extends all the way to its piston, even with the
    // gangway down. The nozzles sit in front of the glass.
    c.globalAlpha *= 0.63 + 0.37 * opening
    pool(d, f, t, u, y, deck, opening, spring)
    liftRails(d, f, y, deck, u, lift, opening)
    piston(d, f, u, opening, spring)
    if (opening > 0.15) {
      c.globalAlpha *= ease((opening - 0.15) / 0.26)
      safetyArm(d, f, y, u, t, lift, opening)
    }
    c.restore()
    if (!finish) drive(d, g, span * 0.58, deck, u, Math.min(u / 418, deck / 704), t)
    c.save()
    if (f.guide?.action === 'raise' || f.guide?.action === 'lower') {
      // Point from the moving float to the target level. Leave a gap for the traveler.
      const goal = float === 'raise' ? deck : h * 0.79
      const guideX = span * 0.48
      const sign = Math.sign(goal - y)
      const size = Math.min(8, u * 0.09)
      c.save()
      c.setLineDash([4, 5])
      d.line([span * 0.41, goal, span * 0.54, goal], '#b6f6ffde', 1.7)
      c.restore()
      if (Math.abs(goal - y) > size * 4) {
        const tip = goal - sign * size * (reduce ? 1 : 1.4 + 0.4 * Math.cos(t * 3))
        const wing = tip - sign * size
        d.line([guideX, y + sign * size * 1.8, guideX, tip], '#c7faff', 2)
        d.line([guideX - size * 0.85, wing, guideX, tip, guideX + size * 0.85, wing], '#c7faff', 2)
      }
    }
    c.restore()
  }
  if (finish) {
    departure(d, f, t, reduce, true)
    return
  }
  if (p === Phase.LowerFloat && g.arrived && !reduce && g.age < 1.18) {
    const hold = ease(g.age / 0.62) * (1 - ease((g.age - 0.63) / 0.55))
    const left = span * 0.58 - u * 0.29
    d.box(left, deck - u * 1.22, u * 0.09, hold * u * 1.04, night, 3)
    d.box(left, deck - u * 1.22, u * 0.025, hold * u * 1.04, '#ffbf71', 3)
  }
  if (!settling && p !== Phase.WindWinch && !finish && !float && liftOut === 1) {
    if (p === Phase.PowerFork || p === Phase.HookCable) {
      if (p === Phase.HookCable) {
        const hook = [
          0.27 * u,
          y,
          0.102 * u,
          y,
          0.054 * u,
          y - 0.049 * u,
          0.05 * u,
          y - 0.14 * u,
          0.015 * u,
          y - 0.14 * u,
        ]
        d.line(hook, night, 0.106 * u)
        d.line(hook, '#b65b27', 0.081 * u)
        d.line(hook, '#ffcc70', 0.043 * u)
        d.glow(0.047 * u, y - 0.074 * u, 0.26 * u, '#ffa959', 0.36)
      } else {
        for (const side of [-1, 1]) {
          const fork = [
            0,
            y + side * 0.09 * u,
            0.171 * u,
            y + side * 0.09 * u,
            0.198 * u,
            y + side * 0.073 * u,
          ]
          d.line(fork, night, 0.084 * u)
          d.line(fork, '#ffba68', 0.041 * u)
        }
      }
    } else {
      shoe(d, 0, y, u, 1, connected)
      contact(d, f, t, true)
    }
  }
  const released = g.release && !reduce && g.age < 0.56
  if (p === Phase.WindWinch || released) {
    c.save()
    if (released) c.globalAlpha = 1 - ease((g.age - 0.28) / 0.28)
    const cleat = [0, y, 0.085 * u, y, 0.085 * u, y - u * 0.12, 0.022 * u, y - u * 0.12]
    d.line(cleat, night, u * 0.085)
    d.line(cleat, '#ffb66a', u * 0.043)
    d.line([0, y, 0.32 * u, y], '#f5b553', u * 0.054)
    for (let i = 0; i < 3; i++) {
      d.box(
        0.35 * u + i * 0.22 * u,
        y - 0.06 * u,
        0.15 * u,
        0.12 * u,
        released ? '#ffe2a3' : i < g.teeth ? '#ffbe5d' : '#576576',
        2,
      )
      if (released) d.glow((0.425 + i * 0.22) * u, y, 0.28 * u, '#ffb248', 0.6)
    }
    c.restore()
  }
  const pass = [
    Phase.FirstContact,
    Phase.UpperDeck,
    Phase.BoardFloat,
    Phase.ReleaseDeck,
    Phase.LaunchPier,
  ].includes(p)
  let company = false,
    px = span * 0.58,
    py = deck
  if (pass) {
    const at = crossingPosition(f)
    px = at.x - b.x
    py = at.y - b.y + loadDepth(f)
    company = (outbound(p) || g.travel > 0) && (at.onShip || (!g.broken && px > -u * 0.57))
  } else if (p === Phase.LiftTraveler) {
    company = true
    px = 0.34 * span
    py = y
  } else if (p === Phase.HookCable && g.arrived && !reduce) {
    company = true
    px = mix(0.34, 0.58, ease(g.age / 1.05)) * span
    py = deck
  } else company = true
  if (company) {
    traveler(d, px, py, u, acting(f, t, reduce))
  }
  drawFriend(d, f, t, true)
  if (g.imprint) condensation(d, f, reduce)
  if (connected) d.glow(0, y, u * 0.65, '#ffb743', 0.23 + 0.18 * pulse(t))
}
