import { Pen, night, pulse } from './ink'
import { arrival, loadTension, ease, machines, clamp, Phase, type Frame, type Game } from './world'
import {
  hullSpan,
  battery,
  handle,
  ignition,
  released,
  scaleLoad,
  seatCell,
  tripLever,
} from './rescue'
import { serviceTrack } from './companion'
import { deckHeight } from './light'

// Flush with the landing, directly under the boots, clear of the
// rack's fixed mounting. The final segment is the trip contact.
export function weigh(d: Pen, f: Frame, y: number) {
  const { s, g } = f
  const load = scaleLoad(g)
  const c = d.c
  const u = s.unit
  c.save()
  c.translate(s.dock - 1.08 * u, y)
  c.scale(u * 0.01, u * 0.01)
  const sink = 8.5 * load
  d.box(-29, 0, 73, 26, night, 3)
  for (const x of [-25, 35]) {
    d.line(
      [x, 19, x + 4, 17, x, 14 + sink * 0.35, x + 4, 10 + sink * 0.65, x, 6 + sink],
      '#cf9f67',
      1.8,
    )
  }
  d.box(-29, sink, 73, 6, night)
  d.box(-28, sink, 71, 3, '#e0ac71', 1)
  d.box(-21, 13, 55, 10, '#543f31', 1.5)
  d.box(-20, 14, 53, 8, night, 1)
  for (let i = 0; i < 6; i++) {
    const x = -19 + 8.9 * i
    const lit = load > (i + 0.5) / 6
    d.box(x, 15, 7, 6, lit ? (i > 3 ? '#ff5932' : '#ffe0ae') : '#44515a')
    if (lit && i > 3) d.glow(x + 3, 18, 18, '#ff3b19', 0.64)
  }
  c.restore()
}

// Cyan glass, clipped shoulders and two brass terminals identify the
// same battery in the rack, in a pair of gloves and inside the ship.
export function flightCell(d: Pen, x: number, y: number, u: number, empty = false) {
  const c = d.c
  c.save()
  c.translate(x, y)
  c.scale(u / 100, u / 100)
  const shell = [-15, -13, -11, -17, 11, -17, 15, -13, 15, 16, -15, 16]
  d.poly(shell, night)
  for (const side of [-1, 1]) {
    d.box(7 * side - 3, -20, 6, 5, night, 1)
    d.box(7 * side - 2, -19, 4, 3, empty ? '#956044' : '#ffd993', 0.5)
  }
  if (!empty) d.glow(0, 0, 38, '#29e6ea', 0.42)
  d.box(
    -12,
    -14,
    24,
    28,
    empty ? '#253446' : d.grad(-13, -10, 29, 12, '#216f85', '#a2fcfc', '#48dbe4', '#187787'),
  )
  d.box(-10, -14, 20, 25, empty ? '#0d1928' : '#093949', 2)
  for (const at of [-12, 11]) d.box(at, -10, 1.45, 19, empty ? '#637485' : '#baffff')
  d.poly([2, -12, -7, 1, -1, 1, -3, 10, 7, -3, 1, -3, 4, -12], empty ? '#65768a' : '#d4ffff')
  if (!empty) {
    d.line([-10, -13, 9, -13, 12, -11], '#ecffff', 1.6)
    d.glow(-2, -2, 17, '#38fff2', 0.29)
  }
  d.line([-12, 14, 12, 14], empty ? '#677889' : '#bddae1', 2)
  c.restore()
}

function casing(d: Pen, x: number, y: number) {
  d.box(x - 23, y - 26, 46, 52, night, 5)
  d.box(
    x - 20,
    y - 24,
    40,
    48,
    d.grad(x - 21, y - 24, 29, 49, '#aebdc0', '#5d5c58', '#443930', '#6d777c'),
  )
  d.box(x - 18, y - 22, 36, 41, '#0c1924', 4)
  for (const side of [-1, 1]) {
    d.box(x + side * 19 - 2, y - 3, 4, 15, night, 1)
    d.oval(x + side * 18, y - 18, 1.6, 1.6, night)
    d.box(x + side * 19 - 1, y - 1, 2, 10, '#df9951')
  }
}

// The pedestal rides down with the traveler. Keep it in place after
// pickup or release so the next shot still contains the previous action.
export function terminal(
  d: Pen,
  f: Frame,
  y: number,
  t: number,
  locker = f.g.phase <= Phase.LiftTraveler,
) {
  const { s, g } = f,
    u = s.unit,
    c = d.c
  if (g.phase < Phase.PowerFork || g.phase > Phase.LowerFloat) return
  const x = locker ? -33 : -49
  c.save()
  c.translate(s.dock - u * 1.08, y)
  c.scale(u / 100, u / 100)
  d.box(x - 14, -54, 28, 54, night, 3)
  d.box(x - 11, -54, 22, 54, d.grad(x - 11, 0, 22, 0, '#73787a', '#353e49', '#111c29'))
  d.box(x - 20, -8, 40, 8, night, 2)
  d.box(x - 18, -6, 36, 4, '#927256')
  d.line([x - 6, -24, x - 6, -10], '#97866e', 3)
  if (locker) {
    const full = battery(g) === 'rack'
    casing(d, x, -48)
    flightCell(d, x, -48, 100, !full)
    if (full) {
      d.glow(x, -48, 63, '#4de7fb', 0.18 + 0.21 * pulse(t))
      d.box(x - 8, -27, 16, 2, '#b2fdff')
    }
  } else {
    const tip = handle(g)
    d.box(x - 20, -84, 41, 70, night, 5)
    d.box(x - 18, -81, 37, 65, d.grad(x, -84, 0, 69, '#b9c8ca', '#515665', '#36414f', '#847560'))
    d.box(x - 14, -76, 30, 54, '#132333', 3)
    const free = released(g)
    const unlocked = machines(g).unpinned
    const color = unlocked ? '#81efd7' : '#ff6847'
    // Same split clamp as the jaws on the roof of the ship.
    const wide = free ? 5 : 0
    for (const side of [-1, 1]) {
      const a = x + side * (8 + wide)
      d.line([a - side * 4, -66, a, -66, a, -58, a - side * 4, -58], color, 2.8)
    }
    const rod = [x, -48.3, tip.x * 100, tip.y * 100]
    d.line(rod, night, 8.4)
    d.line(rod, '#d7c1a5', 4.7)
    d.line(rod, '#8c7062', 1.7)
    d.oval(x, -48, 8, 8, night)
    d.oval(x, -48, 5, 5, '#c1c2b4')
    d.oval(x, -48, 3, 3, '#344455')
    const k = tip.x * 100,
      h = tip.y * 100
    d.glow(k, h, 39, '#ff4523', free || !unlocked ? 0.06 : 0.35 + 0.25 * pulse(t))
    d.oval(k, h, 10, 10, night)
    d.oval(k, h, 8.5, 8.5, '#a61b0c')
    d.oval(k - 0.6, h - 1.3, 7.5, 6.9, '#f44926')
    d.oval(k - 2.6, h - 3.4, 3.2, 2, '#ffe1ad')
    if (!unlocked) {
      const lock = x - 19 - 31 * g.hoist
      d.box(lock - 2, -60, 48, 14, night, 3)
      d.box(lock, -58, 44, 10, '#c44524', 2)
      for (let i = 0; i < 3; i++)
        d.line([lock + 6 + i * 13, -50, lock + 10 + i * 13, -56], '#ffdea1', 3.1)
      d.box(x - 23, -61, 7, 16, night, 1)
      d.box(x - 21, -60, 3, 14, '#b1a89f')
    }
    d.box(x - 11, -79, 22, 3, color, 1)
    d.glow(x, -77, 22, color, 0.42)
  }
  c.restore()
}

export function socketPanel(d: Pen, g: Game, x: number, y: number, u: number, t: number) {
  const c = d.c
  c.save()
  c.translate(x + u * 0.345, y - u * 0.495)
  c.scale(u / 100, u / 100)
  const installed = battery(g) === 'ship'
  // A floor-mounted controller in front of the pilot's seat. The lead
  // runs through the sill to the same engine visible under the airlock.
  const stem = [0, 17, 0, 32, -9, 41, -9, 47]
  d.line(stem, night, 14)
  d.line(stem, d.grad(0, 20, 0, 29, '#334151', '#aa9683', '#463630'), 10)
  d.line([3, 21, 3, 34, -7, 43, -7, 48], '#171f29', 3)
  d.box(-23, 45, 27, 5, '#101824', 1.5)
  d.box(-21, 45, 23, 2, '#827161')
  const cable = [-12, 15, -12, 30, -27, 42, -27, 48]
  d.line(cable, night, 6)
  d.line(cable, installed ? '#7ae0df' : '#976e4b', 2.3)
  casing(d, 0, 0)
  flightCell(d, 0, 0, 100, !installed)
  const warning = !installed && g.phase === Phase.PowerFork && arrival(g) < 1.2
  const color = installed ? '#89fff6' : warning ? '#ff4b29' : '#f48659'
  d.box(-10, 20, 20, 2.6, color, 1)
  const glow = warning ? 0.88 : 0.16 + 0.24 * pulse(t)
  d.glow(0, 21, 29, color, glow)
  if (installed && g.phase === Phase.HookCable) {
    // Follow the lead down to the engine as the contacts close.
    const power = ease((arrival(g) - seatCell) / (ignition - seatCell))
    if (power < 1) {
      const x = -12 - 15 * ease((power - 0.36) / 0.47)
      d.glow(x, 16 + 32 * power, 30, '#79ffff', 0.75)
      d.oval(x, 16 + 32 * power, 2.4, 2.4, '#f6ffff')
    }
  }
  c.restore()
}

// The rail is just inside the top of the station. Its moving carriage is
// projected through the cabin glass, even when the roof covers the sky.
function carriage(f: Frame, u: number) {
  const { g, s } = f
  // The trolley rolls out of view with the last of the cable. Keeping
  // its material opaque also avoids a costly translucent first frame.
  const retract = g.phase === Phase.LaunchPier ? ease((arrival(g) - tripLever - 0.36) / 0.99) : 0
  return Math.min(0.043 * s.h, 0.261 * u) - u * 0.56 * retract
}
function gantry(d: Pen, f: Frame, x: number, roof: number, u: number) {
  const { g, s } = f
  const c = d.c
  const y = carriage(f, u)
  const moved = g.phase === Phase.LaunchPier && arrival(g) > tripLever
  const origin = Math.max(u * 0.086, serviceTrack(f).brake - 0.31 * u)
  c.save()
  c.save()
  c.globalAlpha *= 0.84
  d.box(
    0,
    y - 0.25 * u,
    s.w,
    0.228 * u,
    d.grad(0, y - 0.25 * u, 0, 0.22 * u, '#050f1d', '#172230', '#0a1422'),
  )
  d.line([0, y - u * 0.035, s.w, y - u * 0.035], '#71685d', u * 0.014)
  for (let a = 0; a < s.w; a += 0.52 * u) {
    d.line(
      [a, y - 0.079 * u, a + 0.152 * u, y - 0.208 * u, a + 0.315 * u, y - 0.079 * u],
      night,
      u * 0.048,
    )
    d.line([a, y - 0.071 * u, a + 0.152 * u, y - 0.2 * u], '#465463', u * 0.01)
  }
  c.restore()
  const route = g.phase >= Phase.HookCable
  if (route && !moved) {
    const wire = [
      origin,
      serviceTrack(f).deck - 0.17 * u,
      origin,
      y + 0.051 * u,
      x - 0.08 * u,
      y + 0.051 * u,
      x - 0.08 * u,
      Math.min(roof - 0.156 * u, y + 0.12 * u),
    ]
    c.save()
    if (g.phase === Phase.HookCable) c.globalAlpha *= ease((arrival(g) - loadTension + 0.08) / 0.85)
    const pulling = g.phase === Phase.WindWinch || g.phase === Phase.ReleaseDeck
    d.line(wire, night, u * 0.055)
    d.line(wire, pulling ? '#cb985d' : '#8b735e', u * 0.023)
    c.setLineDash([u * 0.067, u * 0.143])
    c.lineDashOffset = u * 6 * g.hoist
    d.line(wire, pulling ? '#ffc16b' : '#c7a077', u * 0.016)
    c.restore()
    d.oval(origin, y + 0.049 * u, 0.098 * u, 0.098 * u, night)
    d.oval(origin, y + 0.049 * u, 0.067 * u, 0.067 * u, '#795941')
    d.oval(origin, y + 0.049 * u, 0.029 * u, 0.029 * u, '#e9ac61')
  }
  c.translate(x, y)
  c.scale(u * 0.01, u * 0.01)
  d.box(-35, -10, 70, 20, night, 4)
  d.box(-32, -8, 64, 15, d.grad(0, -10, 0, 19, '#243141', '#865c43', '#322e2b'), 3)
  for (const side of [-1, 1]) {
    const v = side * 20
    d.box(v - 8, -3, 16, 18, night, 3)
    d.oval(v, -4, 9, 9, night)
    d.oval(v, -4, 6, 6, '#77868c')
    d.oval(v, -4, 3, 3, '#27313b')
    d.line([v - 5, 6, v + 4, 6], '#e4a257', 2.1)
  }
  d.box(-7, -5, 14, 11, night, 2)
  d.box(-5, -3, 10, 5, '#ffc78c', 1.7)
  c.restore()
}

// Three red bands pass through the guide in step with the teeth. The
// cam at the handle has the same profile. Pulling the pin leaves the jaws shut.
function safetyPin(d: Pen, f: Frame, level: number, free: number) {
  const c = d.c
  c.save()
  c.globalAlpha *= 1 - ease(free * 2)
  d.box(-23, -24, 47, 13, night, 2)
  d.box(-21, -22, 42, 9, '#46404a', 1)
  d.box(-21, -22, 42, 2, '#aba6a3', 1)
  const at = -23 - level * 44
  d.box(at - 1, -24, 48, 14, night, 2)
  d.box(at, -22, 45, 10, d.grad(0, -22, 0, 10, '#ffb986', '#ef5029', '#952817'))
  for (let i = 0; i < 3; i++) {
    const x = at + i * 14 + 6
    d.line([x - 2, -14, x + 2, -20], '#572c24', 4)
    d.line([x, -14, x + 4, -20], '#ffe4ab', 2)
  }
  d.box(at - 4, -27, 7, 19, night, 2)
  d.box(at - 3, -25, 5, 15, '#fa7140', 1)
  for (const post of [-23, 17]) {
    d.box(post, -26, 8, 17, night, 1)
    d.box(post + 1, -25, 5, 14, '#848584', 1)
    d.box(post + 2, -24, 1, 11, '#dbceb9')
    d.oval(post + 3, -22, 1.6, 1.6, night)
  }
  if (f.g.phase === Phase.WindWinch || f.g.phase === Phase.HookCable)
    d.glow(at, -17, 29, '#ff5429', 0.17 + 0.26 * clamp(f.g.pull * 3))
  c.restore()
}

// The window positions a hoist. It can carry the ship before the engine
// works. The two steel lines run through BOTH paintings to the roof jaws.
export function hoist(d: Pen, f: Frame, t: number, reduced: boolean, room: boolean) {
  const { s, b, g } = f,
    c = d.c
  if (g.phase > Phase.LaunchPier) return
  const time = arrival(g, reduced)
  const release = g.phase === Phase.LaunchPier ? time - tripLever : -1
  if (release >= 1.42) return
  const u = Math.min(s.unit, b.h * 0.36, b.w * 0.33)
  const deck = deckHeight(f, reduced)
  const k = Math.min(u / 418, deck / 704)
  const rise = ease((release - 0.28) / 1.08)
  const anchor = deck - 655 * k
  const top = anchor - rise * (b.y + anchor + u * 0.45)
  const middle = hullSpan(f) * 0.58 + 345 * k
  const free = ease(release / 0.42)
  c.save()
  if (room) c.translate(-b.x, -b.y)
  gantry(d, f, b.x + middle, b.y + top, u)
  c.translate(b.x, b.y)
  c.translate(middle, top)
  c.scale(u / 100, u / 100)
  const high = ((-b.y - top + carriage(f, u)) * 100) / u
  // A telescopic guide keeps the yoke on its track. The suspension
  // cables go slack as the engine takes the weight, but the guide and
  // red cross-pin still keep the ship captive until the yoke opens.
  const pressure =
    g.phase === Phase.HookCable
      ? ease((time - loadTension + 0.22) / 0.25)
      : Number(g.phase > Phase.HookCable)
  const strike =
    g.phase === Phase.HookCable && !reduced ? pressure * (1 - ease((time - loadTension) / 0.64)) : 0
  const length = -high - 34
  if (length > 0) {
    const cap = high + 7 + Math.min(128, length * 0.55)
    const shaft = d.grad(-5, 0, 10, 0, '#2a3643', '#727680', '#576576', '#1c2a38')
    d.box(-5.6, high + 6, 11.2, length + 14, night, 1)
    d.box(-4.2, high + 6, 8.4, length + 14, shaft, 1)
    d.box(-7, high + 4, 14, cap - high, night, 2)
    d.box(
      -5,
      high + 6,
      10,
      cap - high - 4,
      d.grad(-5, 0, 10, 0, '#353a41', '#68584c', '#202331'),
      1,
    )
    d.box(-8, cap - 4, 16, 8, night, 1)
    d.box(-7, cap - 3, 14, 3, '#a47851', 0.5)
    for (let r = cap + 21; r < -42; r += 27) d.box(-3, r, 4, 1.35, '#0e1824')
    const collar = -30 - 14 * pressure
    if (length > 34) {
      d.box(-10, collar, 20, 10, night, 2)
      d.box(-8, collar + 2, 16, 6, pressure === 1 ? '#6acaca' : '#ab6741', 1)
      d.line([-7, collar + 2, 6, collar + 2], '#ffe1ab', 1.2)
      if (strike) d.glow(0, collar + 3, 28, '#ff9b40', 0.54 * strike)
    }
    if (g.phase >= Phase.HookCable && release < 0) {
      // The separate control lead descends alongside the steel ram.
      d.line([-8, high + 4, -8, -31, -14, -26], night, 3.5)
      d.line([-8, high + 4, -8, -31, -14, -26], '#ecab66', 1.4)
    }
  }
  // Draw each span from the same continuous world curve. The only
  // missing section in native play is the physical frame of the popup.
  for (const side of [-1, 1]) {
    const x = side * 20
    if (high < -15) {
      const bow = side * (pressure * 12 + strike * 23 + free * 27) * clamp(length / 120)
      c.beginPath()
      c.moveTo(x, high)
      c.bezierCurveTo(x, high * 0.68, x + bow, high * 0.31, x, -13)
      for (const [color, width] of [
        ['#0b121c', 4.9],
        ['#64707c', 2.37],
        ['#afb09e', 0.73],
      ] as const) {
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke()
      }
    }
    if (!room) continue
    d.box(x - 4, -23, 8, 17, night, 1)
    d.box(x - 3, -21, 6, 11, '#75818b', 1)
    d.box(x - 4, -18, 8, 3, '#292a2c', 1)
  }
  if (room || top < 0) {
    d.box(-33, -14, 66, 14, night, 4)
    d.box(-31, -12, 62, 10, d.grad(0, -12, 0, 10, '#b5c2c6', '#514842', '#131d2a'), 3)
    for (let x = -25; x < 22; x += 11) d.line([x, -5, x + 4, -10], '#ed9b46', 3.6)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * 27, -6)
      c.rotate(-side * free * 1.24)
      const hinge = [0, 0, side * 4, 10, side * 4, 19, -side * 4, 19]
      d.line(hinge, night, 10)
      d.line(hinge, '#9a552f', 7.5)
      d.line(hinge, '#f59443', 3.2)
      d.oval(0, 0, 5, 5, '#30323a')
      d.oval(0, 0, 2.3, 2.3, '#c9c5b6')
      c.restore()
    }
    const progress =
      g.phase > Phase.ReleaseDeck
        ? 1
        : reduced
          ? g.phase === Phase.ReleaseDeck
            ? 1
            : g.teeth / 3
          : g.hoist
    safetyPin(d, f, progress, free)
    if (g.phase === Phase.HookCable && !reduced) {
      const elapsed = time - loadTension
      const load = ease((elapsed + 0.18) / 0.156) * (1 - ease((elapsed - 0.15) / 0.61))
      if (load) {
        d.glow(0, -11, 85, '#ff5817', load * 0.65)
        d.line([-27, -7, -27, 11, -23, 12], '#ffe1ae', load * 3)
        d.line([27, -7, 27, 11, 23, 12], '#ffe1ae', load * 3)
      }
    }
    const lamp = machines(g).unpinned ? '#94f8de' : '#ff6341'
    d.box(-10, -13, 20, 11, night, 2)
    d.box(-7, -10, 14, 5, lamp, 1)
    d.glow(0, -8, 24, lamp, (g.phase >= Phase.HookCable ? 0.36 : 0.12) + 0.32 * pulse(t))
  }
  c.restore()
}

// The bell projects from the sill on the near side of the glass.
// Keep its lip visible in front of the moving water at every lift height.
function bell(d: Pen, x: number, y: number, k: number) {
  const c = d.c
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  d.oval(0, -31, 66, 62, '#07122267')
  d.poly([-65, -76, 65, -76, 51, -37, 57, -1, 40, 10, -40, 10, -57, -1, -51, -37], night)
  d.box(-43, -69, 86, 42, d.grad(-43, 0, 86, 0, '#3a3032', '#a36948', '#644439', '#231e25'))
  d.box(-54, -70, 108, 11, '#382f31', 4)
  d.line([-49, -68, 11, -68], '#ebaa73', 3.3)
  d.line([-48, -43, 48, -43], '#221b23', 6.5)
  d.box(-48, -36, 96, 29, d.grad(-48, 0, 96, 0, '#3f495a', '#aeafac', '#405164', '#142034'), 5)
  d.box(-49, -24, 98, 8, '#102034', 2)
  d.box(-38, -12, 76, 18, night, 3)
  c.restore()
}

export function drive(
  d: Pen,
  g: Game,
  door: number,
  deck: number,
  u: number,
  k: number,
  t: number,
  pilot = 1,
) {
  const time = arrival(g)
  const active =
    g.phase === Phase.HookCable ? ease((time - ignition) / 0.46) : Number(g.phase > Phase.HookCable)
  const tried = g.phase === Phase.PowerFork && time > 0.32 && time < 1.1
  const thrust = released(g)
    ? g.phase === Phase.LaunchPier
      ? ease((time - tripLever) / 0.55)
      : 1
    : 0
  for (const nozzle of [18, 885]) {
    const at = door + nozzle * k,
      base = deck + 130 * k
    bell(d, at, base, k)
    if (!active || pilot <= 0) {
      d.box(at - 34 * k, base - 10 * k, 68 * k, 25 * k, tried ? '#752617' : '#1a1b22', 3 * k)
      if (tried) d.glow(at, base, u * 0.2, '#ed4a21', 0.43)
      continue
    }
    const surge =
      g.phase === Phase.HookCable
        ? ease((time - loadTension + 0.37) / 0.24) * (1 - ease((time - loadTension - 0.17) / 0.68))
        : 0
    const strength =
      pilot * active * (1 + 0.22 * surge) * (0.946 + 0.05 * Math.sin(t * 17 + nozzle))
    const length = (0.3 + surge * 0.35 + thrust * 0.218) * u * strength
    d.box(at - 34 * k, base - 13 * k, 68 * k, 22 * k, '#e6fffc', 4 * k)
    const flare = d.grad(at, base, 0, length, '#d5ffff', '#46d5edd2', '#59acef00')
    d.poly(
      [
        at - 32 * k,
        base,
        at + 32 * k,
        base,
        at + 63 * k,
        base + length,
        at - 64 * k,
        base + length,
      ],
      flare,
    )
    d.poly(
      [
        at - 21 * k,
        base,
        at + 21 * k,
        base,
        at + 8 * k,
        base + 0.68 * length,
        at - 7 * k,
        base + 0.72 * length,
      ],
      d.grad(at, base, 0, length * 0.71, '#ffffff', '#91f3ff00'),
    )
    d.glow(at, base + u * 0.05, u * (0.3 + thrust * 0.115), '#43e8f7', strength * 0.66)
    if (t && thrust > 0)
      for (let i = 0; i < 7; i++) {
        const r = (i * 0.612 + t * (1.6 + i * 0.16)) % 1
        const x = at + (i - 3) * k * (9 + r * 14),
          y = base + length * r
        const c = d.c
        c.save()
        c.globalAlpha *= 0.5 * pilot * thrust * Math.sin(Math.PI * r)
        d.line([x, y, x + (i - 3) * k, y + u * 0.025], '#b5f8ff', u * 0.01)
        c.restore()
      }
  }
}
