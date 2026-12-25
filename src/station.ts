import { liftOff } from './boarding'
import { departure, answer, valley } from './pod'
import { acting } from './acting'
import { drawFriend, rail, shoe, signalBeam } from './lamp'
import { pierHeight, serviceTrack } from './companion'
import { Pen, night } from './ink'
import {
  Phase,
  type Frame,
  geometry,
  floor,
  clamp,
  chapter,
  ease,
  crossingPosition,
  outbound,
  arrival,
  readyAt,
} from './world'
import { traveler } from './traveler'
import { contact, beam } from './light'
import { vista, foreground } from './vista'
import { machinery, platform } from './machinery'
import { hoist, terminal, weigh } from './equipment'
import { descent, loadDepth, loadTrip } from './rescue'

// Draw on the station, in the exposed space between the two windows. The
// moving chevrons travel from the cabin lamp toward its stationary mate.
function guideLights(d: Pen, f: Frame, t: number, reduce: boolean) {
  const { y, cy, dx, moveX } = geometry(f)
  const { b, s } = f,
    u = s.unit,
    c = d.c
  if (moveX > 0) return // The cabin is covering the target. Its own arrow points back out.
  const targetY = y - 0.18 * u
  const sourceY = cy - 0.18 * Math.min(u, b.h * 0.319, b.w * 0.239)
  // When only height needs adjusting, leave room to see the arrow beside the frame.
  const inset = clamp(1 - dx / (0.68 * u)) * 0.34 * u
  const length = Math.hypot(dx, sourceY - targetY)
  const size = clamp(u * 0.09, 5, 11)
  const pad = u * 0.18
  if (length < pad * 2 + size * 2) return
  c.save()
  c.translate(b.x - inset, sourceY)
  c.rotate(Math.atan2(targetY - sourceY, -dx))
  c.save()
  c.setLineDash([size * 0.45, size * 0.87])
  c.lineDashOffset = -t * 1.65 * size
  d.line([pad, 0, length - pad, 0], '#ffdc99c4', 2)
  c.restore()
  const progress = reduce ? 0.5 : (t % 2.6) / 2.6
  const travel = ease(progress)
  c.globalAlpha *= ease(Math.min(progress, 1 - progress) / 0.12)
  const tip = length * (0.32 + 0.42 * travel) + size * 0.5
  d.glow(tip, 0, size * 3, '#ffba61', 0.24)
  for (const at of [tip - size, tip]) {
    const arrow = [at - size * 0.72, -size, at, 0, at - size * 0.72, size]
    d.line(arrow, '#102132', 4.5)
    d.line(arrow, '#ffe6a7', 2.4)
  }
  c.restore()
}

function gangway(d: Pen, f: Frame) {
  const { s, b, g } = f,
    { x, y, dx, dy, float, near, cy, loose } = geometry(f),
    u = s.unit
  if (float || g.phase === Phase.WindWinch) return
  const joined = (near || (!!g.travel && loose)) && !g.broken
  const moving = !!g.travel && g.broken
  const extend =
    joined || moving ? 1 : ease(1 - Math.abs(dy) / (1.55 * u)) * ease(1 - dx / (u * 2.65))
  if (!moving && (!extend || (dx <= -u * 0.1 && !joined))) return
  const endX = moving
    ? x + g.gap * u
    : joined
      ? b.x + 1
      : x + Math.min(dx * 0.87, u * 0.79) * extend
  const endY = moving ? y + g.rise * u : joined ? cy : y + dy * extend * 0.36
  lip(d, x, y, endX, endY, u)
  if (!joined && !moving) d.glow(endX, endY, u * 0.16, '#ffac5d', 0.43)
}
function lip(d: Pen, x: number, y: number, endX: number, endY: number, u: number) {
  const ramp = [x - u * 0.33, y, endX, endY]
  d.line(ramp, night, u * 0.095)
  d.line(ramp, '#957356', u * 0.056)
  d.line([x - u * 0.33, y - u * 0.017, endX, endY - u * 0.017], '#ffdb98', u * 0.022)
}

export function drawStation(d: Pen, f: Frame, t: number, reduce: boolean, opening: boolean) {
  const { g } = f
  vista(d, f, t, reduce, false, opening)
  if (g.phase === Phase.Home && !reduce) valley(d, f)
  if (!opening) {
    beam(d, f, t)
    hoist(d, f, t, reduce, false)
  }
  berth(d, f, t, reduce, opening, false)
  foreground(d, f, t)
  if (g.phase === Phase.Home && !reduce) {
    if (g.age >= liftOff) departure(d, f, t, false, false)
    answer(d, f)
  }
}

// A player can slide either side of the popup over the pier. Draw exactly
// the same view behind the glass, clipped by the cabin's actual machinery.
// Crossing poses already straddle the seam and need no second projection.
export function behindGlass(d: Pen, f: Frame, t: number, reduce: boolean) {
  const { s, b, g } = f,
    c = d.c
  if (b.x >= s.dock || (g.travel && !g.broken) || g.phase === Phase.Home) return
  c.save()
  c.translate(-b.x, -b.y)
  berth(d, f, t, reduce, false, true)
  c.restore()
}
function berth(d: Pen, f: Frame, t: number, reduce: boolean, opening: boolean, glass: boolean) {
  const { s, g, b } = f,
    { x, y, near, float } = geometry(f),
    p = g.phase,
    u = s.unit,
    c = d.c
  const part = chapter(p)
  const isFork = part === 1 || part === 3
  const high = floor(s, 'top'),
    mid = floor(s, 'mid')
  const end = p >= Phase.LowerFloat
  const exit = outbound(p)
  const deck = isFork ? high : end ? mid : y
  const age = arrival(g, reduce)
  const { down: drop } = serviceTrack(f)
  c.save()
  if (!opening) {
    if (p === Phase.BoardFloat && age < readyAt(g)) {
      // The gate, catch and line stay bolted to the upper berth. Only the
      // platform, its instrument and passengers travel to the lower stop.
      c.save()
      const away = descent(g)
      c.translate(0, -s.h * 0.94 * away)
      c.globalAlpha = 1 - ease((age - 0.54) / 0.73)
      machinery(d, f, t, reduce)
      c.restore()
    }
  }
  const offset = pierHeight(f) - deck
  c.translate(0, offset)
  if (end) {
    platform(d, s.dock - u * 1.62 * drop, mid, u, t, s.dock)
    if (p === Phase.LowerFloat && age < 1.14) {
      c.save()
      c.translate(0, mid - high)
      machinery(d, f, t, reduce)
      c.restore()
    }
  } else {
    platform(d, s.dock, deck, u, t)
  }
  if (isFork) {
    c.save()
    if (p === Phase.HookCable || p === Phase.PowerFork)
      c.globalAlpha = ease((age - (p === Phase.HookCable ? 2.58 : 0.41)) / 0.67)
    machinery(d, f, t, reduce)
    terminal(d, f, deck, t)
    c.restore()
    if (p === Phase.HookCable && age < 3.11) {
      c.save()
      c.globalAlpha = 1 - ease((age - 2.37) / 0.74)
      terminal(d, f, deck, t, true)
      c.restore()
    }
  } else if (p === Phase.BoardFloat || p === Phase.LiftTraveler || p === Phase.LaunchPier) {
    if (p === Phase.LaunchPier) {
      c.save()
      c.translate(0, deck - high)
      machinery(d, f, t, reduce)
      c.restore()
    }
    terminal(d, f, deck, t)
  } else if (p === Phase.LowerFloat && age < 1.21) {
    c.save()
    c.globalAlpha = 1 - ease((age - 0.39) / 0.82)
    terminal(d, f, mid, t)
    c.restore()
  }
  if (
    p === Phase.PowerFork ||
    p === Phase.UpperDeck ||
    p === Phase.BoardFloat ||
    p === Phase.LiftTraveler
  )
    weigh(d, f, deck)
  c.translate(0, -offset)
  rail(d, f)
  if (!glass) signalBeam(d, f, t, false, opening)
  drawFriend(d, f, t)
  c.translate(0, offset)
  const settling = g.arrived && g.age < readyAt(g)
  const dockable =
    !settling && (((!isFork || exit) && !float && !end) || (p === Phase.CollectLamp && !float))
  if (
    !glass &&
    !opening &&
    !settling &&
    !near &&
    !g.travel &&
    !float &&
    p !== Phase.WindWinch &&
    p !== Phase.Home &&
    f.guide?.demonstrate
  ) {
    guideLights(d, f, t, reduce)
  }
  // Leave the short connecting plate down until the overload stop
  // rises. If the player has moved away the two edges are already apart.
  if (p === Phase.BoardFloat && age < loadTrip + 0.29) {
    const gap = b.x - s.dock,
      rise = b.y + b.h * 0.746 - high
    if (gap > 0 && gap < u && Math.abs(rise) < u * 0.5) {
      const joined = 1 - ease((age - loadTrip) / 0.29)
      lip(d, s.dock, deck, s.dock + (gap + 1) * joined, deck + rise * joined, u)
    }
  }
  if (!opening && dockable) gangway(d, f)
  if (dockable && !end) shoe(d, near && !opening ? Math.min(x, b.x) : x, y, u, -1, near && !opening)
  if (dockable && !opening) contact(d, f, t, false)
  if ([Phase.FirstContact, Phase.BoardFloat, Phase.LaunchPier].includes(p) || exit) {
    const pos = crossingPosition(f)
    if ((!exit || g.travel) && (!pos.onShip || (!g.broken && Math.abs(pos.x - b.x) < u * 0.57))) {
      traveler(d, pos.x, pos.y + loadDepth(f), u, acting(f, t, reduce, opening))
    }
  }
  c.restore()
}
