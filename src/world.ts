import type { Guidance } from './guidance'
// Stable order matters. Checkpoints persist these identifiers across visits.
export const Phase = {
  FirstContact: 0,
  PowerFork: 1,
  UpperDeck: 2,
  BoardFloat: 3,
  LiftTraveler: 4,
  HookCable: 5,
  WindWinch: 6,
  ReleaseDeck: 7,
  LaunchPier: 8,
  LowerFloat: 9,
  CollectLamp: 10,
  LiftLamp: 11,
  Home: 12,
}
export type Cabin = { x: number; y: number; w: number; h: number }
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const chapters = ['First light', 'The spare', 'Cargo lift', 'The release', 'Homeward']
export const starts = [
  Phase.FirstContact,
  Phase.PowerFork,
  Phase.BoardFloat,
  Phase.HookCable,
  Phase.LaunchPier,
]
export function chapter(p: number) {
  return starts.reduce((n, start, i) => (p >= start ? i : n), 0)
}
export const outbound = (p: number) => p === Phase.UpperDeck || p === Phase.ReleaseDeck
export const crossing = (p: number) =>
  [
    Phase.FirstContact,
    Phase.UpperDeck,
    Phase.BoardFloat,
    Phase.ReleaseDeck,
    Phase.LaunchPier,
    Phase.CollectLamp,
  ].includes(p)
export const water = (p: number) =>
  [
    Phase.BoardFloat,
    Phase.LiftTraveler,
    Phase.LowerFloat,
    Phase.CollectLamp,
    Phase.LiftLamp,
  ].includes(p)
export function station(w: number, h: number) {
  // A minimized/occluded page can briefly report an empty viewport.
  w = Math.max(16, w)
  h = Math.max(16, h)
  const slim = w < 680
  const wide = Math.min(w * (slim ? 0.571 : 0.456), h * 1.12, 820)
  const narrow = Math.round(wide * 0.695)
  const height = Math.round(Math.min(h * 0.464, wide * (slim ? 0.82 : 0.645)))
  const unit = Math.min(height * 0.305, h * 0.136)
  const dock = Math.round(w * (slim ? 0.344 : 0.407))
  return { w, h, wide: Math.round(wide), narrow, height, unit, dock }
}
export type Station = ReturnType<typeof station>
export function initial(s: Station, phase = Phase.FirstContact): Cabin {
  // Returning to an occupied lift means the previous crossing is
  // complete. Keep the low landing at the last passenger's feet.
  if (phase === Phase.LiftTraveler || phase === Phase.LiftLamp) {
    const at = phase === Phase.LiftTraveler ? floor(s, 'low') : serviceHeight(s)
    return {
      x: socket(s, phase) + Math.round(0.18 * s.unit),
      y: Math.round(at - 0.79 * s.height),
      w: s.wide,
      h: s.height,
    }
  }
  const hooked = phase === Phase.WindWinch
  // The cabin stays narrow after the first lift, right through the
  // winch. Otherwise a restored scene would skip the return stroke.
  const w = phase >= Phase.HookCable && phase <= Phase.LowerFloat ? s.narrow : s.wide
  // Start clear of the socket on short landscapes, too. A saved winch needs
  // room for a full stroke instead of the usual near-right spawn.
  return {
    x: hooked ? socket(s, phase) : Math.round(s.w - w - s.w * 0.025),
    // Return a saved gate to the lower berth. The usual entry point
    // already overlaps the upper landing on several tall phone screens.
    y:
      hooked || outbound(phase)
        ? Math.round((hooked ? drumHeight(s) : floor(s, 'low')) - s.height * 0.746)
        : Math.round(
            Math.min(
              s.h * (s.w < 680 ? 0.3 : 0.22),
              floor(s, 'mid') - s.height * 0.746 - s.unit * 1.05,
            ),
          ),
    w,
    h: s.height,
  }
}
export function create(phase = 0) {
  return {
    phase,
    arrived: false,
    returnedAt: null as number | null,
    alreadyLow: false,
    palm: 0,
    imprint: null as null | { at: number; x: number; y: number },
    clock: 0,
    hold: 0,
    travel: 0,
    returning: false,
    age: 0,
    teeth: 0,
    pull: 0,
    slack: 0,
    spool: 0,
    pulling: false,
    lastWidth: 0,
    lastHeight: 0,
    stableX: 0,
    stableY: 0,
    gap: 0,
    rise: 0,
    start: 0,
    stationTime: 1,
    cabinTime: 1,
    broken: false,
    approach: 0,
    stance: 0,
    stepBack: 0,
    clickAge: 0,
    hoist: phase === Phase.ReleaseDeck ? 1 : 0,
    release: null as { x: number; y: number } | null,
    roll: 0,
    slosh: 0,
    sloshSpeed: 0,
    brace: 0,
    sample: null as Cabin | null,
  }
}
export type Game = ReturnType<typeof create>
export type Frame = { g: Game; b: Cabin; s: Station; guide?: Guidance }
// Keep more than two docking tolerances between the first and lower
// berths, even if the traveler crossed at the bottom of the first range.
export const floor = (s: Station, level: 'top' | 'low' | 'mid') =>
  Math.round(s.h * (level === 'top' ? 0.469 : level === 'low' ? 0.712 : 0.638))

// The hand winch is bolted to the underside of the release deck. The
// lower maintenance rail has its own landing below the station walkway.
export const drumHeight = (s: Station) => floor(s, 'top') + s.unit * 1.56
export const serviceHeight = (s: Station) => Math.round(0.787 * s.h)
export const wellSpan = ({ b, s }: Frame) => Math.min(b.w, s.narrow)

export function socket(s: Station, phase: number) {
  // The line is recessed into the cliff. The lower berth sits under
  // the launch pier, clear of the taller window after widening.
  const inset =
    phase === Phase.PowerFork
      ? 0.54
      : [Phase.HookCable, Phase.WindWinch].includes(phase)
        ? 1.12
        : [Phase.LowerFloat, Phase.CollectLamp, Phase.LiftLamp].includes(phase)
          ? 0.72
          : 0
  return Math.round(s.dock - s.unit * inset)
}

// The same limits drive the handle, the waterline and the latch. A player
// who narrows the cabin before boarding needs to lower the float first.
export const lowStop = 0.08
function floatAction(p: number, lift: number): 'raise' | 'lower' | 'hold' | null {
  if (p === Phase.LiftTraveler || p === Phase.LiftLamp) return lift > 0.94 ? 'hold' : 'raise'
  if (p === Phase.LowerFloat) return lift <= lowStop ? 'hold' : 'lower'
  if ((p === Phase.BoardFloat || p === Phase.CollectLamp) && lift > lowStop) return 'lower'
  return null
}
const waterLevel = (s: Station, width: number) =>
  clamp((1 / width - 1 / s.wide) / (1 / s.narrow - 1 / s.wide))

// A short spring stroke when the loaded float first settles. The piston
// moves inside the window. The player still owns every pixel of its width.
// Both views get the test stroke from the station, never from CSS time.
export function plunger({ s, b, g }: Frame) {
  const t = arrival(g)
  // A newly opened popup can be a few CSS pixels wider than asked
  // for on scaled displays. Preserve the test stroke at that width.
  if (g.phase !== Phase.LiftTraveler || t > 1.33 || b.w > s.wide + Math.min(8, s.unit * 0.09))
    return 0
  const press = ease((t - 0.16) / 0.48) * (1 - ease((t - 0.8) / 0.53))
  return Math.max(0, Math.min(s.unit * 0.316, (b.w - s.narrow) * 0.21)) * press
}
export function geometry({ s, b, g }: Frame) {
  const p = g.phase,
    u = s.unit
  const level = outbound(p)
    ? 'top'
    : p === Phase.FirstContact || p === Phase.LaunchPier
      ? 'mid'
      : 'low'
  const x = socket(s, p),
    y =
      p === Phase.HookCable || p === Phase.WindWinch
        ? drumHeight(s)
        : p >= Phase.LowerFloat
          ? serviceHeight(s)
          : floor(s, level)
  // The cross-section stays constant as the width changes.
  const lift = waterLevel(s, b.w)
  const spring = plunger({ s, b, g })
  const waterline = spring ? waterLevel(s, b.w - spring) : lift
  const cy = b.y + b.h * (water(p) ? 0.79 - 0.38 * waterline : 0.746)
  const dx = b.x - x,
    dy = cy - y
  // Aligning the two docking shoes hides about 0.17 units of the deck.
  // Accept that literal reading, but reject a window over the traveler.
  const moveX = dx > u * 0.77 ? -1 : dx < -u * 0.23 ? 1 : 0
  const moveY = dy >= u * 0.245 ? -1 : dy <= -u * 0.245 ? 1 : 0
  const near = !moveX && !moveY
  const loose = dx >= -u * 0.32 && dx < u * 1.04 && Math.abs(dy) < u * 0.43
  const reach = Math.max(u * 0.6, Math.min(s.w * 0.225, (s.w - x - b.w) * 0.84))
  const float = g.travel ? null : floatAction(p, lift)
  return { x, y, cy, dx, dy, moveX, moveY, near, loose, lift, waterline, spring, reach, float }
}
export function checkpoint(g: Game) {
  return { version: 1, phase: g.phase, teeth: g.teeth }
}
export function restore(value: unknown): Game {
  const v = value as ReturnType<typeof checkpoint>
  if (
    !v ||
    v.version !== 1 ||
    !Number.isInteger(v.phase) ||
    v.phase < Phase.FirstContact ||
    v.phase > Phase.Home
  )
    return create()
  const g = create(v.phase)
  if (v.phase === Phase.WindWinch && Number.isInteger(v.teeth)) g.teeth = clamp(v.teeth, 0, 2)
  if (v.phase === Phase.WindWinch) g.hoist = g.teeth / 3
  return g
}
function next(g: Game, reduced: boolean) {
  const { clock, phase } = g
  // The pilot may return in a ship that is already wide. The second
  // passenger still deserves a moment, even when no lowering is needed.
  const returnedAt =
    phase === Phase.LaunchPier ? clock : phase === Phase.LowerFloat ? g.returnedAt : null
  const alreadyLow = phase === Phase.LowerFloat && g.alreadyLow
  const imprint = phase < Phase.UpperDeck ? g.imprint : null
  Object.assign(g, create(phase + 1), { clock, arrived: !reduced, returnedAt, alreadyLow, imprint })
}

// An arrival has a short performance. Restoring or selecting a scene
// starts with its consequences already visible. No second save format.
export function arrival(g: Game, reduced = false) {
  return g.arrived && !reduced ? g.age : 10
}
// Keep the footbridge in view long enough to see why we need a lift.
export const shutterStart = 0.38
export const shutterOpen = shutterStart + 0.65
export const cargoSwitch = 2.19
export const cargoDescent = 2.96
export const loadTension = 2.74
export const brakeReady = 4.22
export const safeToPull = 1.76

// Interlocks are derived from contact events on the station clock. On
// restore, rebuild the latched position, never an unfinished collision.
export function machines(g: Game) {
  const t = arrival(g),
    p = g.phase
  const freight = p > Phase.BoardFloat || (p === Phase.BoardFloat && t >= cargoSwitch)
  const brake =
    (p > Phase.HookCable || (p === Phase.HookCable && t >= brakeReady)) &&
    (p < Phase.LowerFloat || (p === Phase.LowerFloat && t < 0.36))
  const unpinned = p > Phase.ReleaseDeck || (p === Phase.ReleaseDeck && g.hoist >= 1)
  return { freight, brake, unpinned }
}
export function readyAt(g: Game) {
  if (g.phase === Phase.WindWinch) return 0
  if (g.phase === Phase.LowerFloat) return 1.97
  if (!g.arrived) return 0.56
  switch (g.phase) {
    case Phase.PowerFork:
      return 2.54
    case Phase.UpperDeck:
      return shutterOpen
    case Phase.BoardFloat:
      return cargoDescent + 1.2
    case Phase.HookCable:
      return brakeReady + 0.58
    case Phase.LaunchPier:
      return safeToPull + 1.54
    default:
      return 0.56
  }
}
// A discontinuity in the input stream is neither a pull nor a steady hold.
export function suspend(g: Game) {
  g.sample = null
  g.slack = 0
  g.spool = 0
  g.pulling = false
  if (!g.travel) g.hold = 0
}
// Only the motion shared by opposite edges can pull the cable. At
// fractional scales even a position-only move can change both dimensions
// by two pixels. Discard ambiguous motion and re-seat on a real resize.
function commonTravel(a: number, b: number) {
  return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a), Math.abs(b))
}
export function cableChange(f: Frame, last: Cabin, dx: number, dy: number) {
  const { b } = f
  let x = b.x - last.x
  let y = b.y - last.y
  const dw = b.w - last.w
  const dh = b.h - last.h
  if (dw || dh) {
    if (Math.abs(dw) > 2 || Math.abs(dh) > 2) return null
    x = commonTravel(x, x + dw)
    y = commonTravel(y, y + dh)
    if (Math.hypot(x, y) < 6) return null
  }
  // Compare the two positions at the current size. The cable leaves
  // the coupler just behind the lip.
  const length = (x: number, y: number) => Math.hypot(Math.max(0, x + f.s.unit * 0.08), y)
  return length(dx, dy) - length(dx - x, dy - y)
}
// Only the station advances this clock. Losing the cabin restores a settled checkpoint.
export function step(f: Frame, dt: number, reduced = false) {
  const { g, b, s } = f,
    p = g.phase
  if (p === Phase.LowerFloat && g.age === 0) g.alreadyLow = geometry(f).lift <= lowStop
  g.clock += dt
  g.age += dt
  if (reduced) g.arrived = false
  if (p === Phase.Home) return
  const { near, loose, float, reach, cy, dx, dy } = geometry(f)
  // Inertia is visual only. Water level and progress depend on measured
  // width, never on the height of a wave crest.
  if (g.lastWidth !== s.w || g.lastHeight !== s.h) {
    suspend(g)
    g.lastWidth = s.w
    g.lastHeight = s.h
  }
  if (p === Phase.LowerFloat && float === 'lower') g.alreadyLow = false
  const last = g.sample ?? b
  const horizontal = (b.x - last.x) / s.unit
  const width = (b.w - last.w) / s.unit
  const speed = Math.hypot(horizontal, (b.y - last.y) / s.unit)
  g.brace = clamp(g.brace * Math.exp(-dt * 5) + speed * 0.9 + Math.abs(width) * 0.45)
  g.roll = clamp(g.roll * Math.exp(-dt * 5.8) - horizontal * 0.65, -1, 1)
  g.sloshSpeed +=
    clamp(horizontal * 5.8 + width * 5, -6, 6) - (g.slosh * 122 + g.sloshSpeed * 4.9) * dt
  g.slosh = clamp(g.slosh + g.sloshSpeed * dt, -1, 1)
  g.sample = { ...b }
  const target = g.age < readyAt(g) ? 0 : clamp(1 - Math.hypot(dx, dy) / (s.unit * 2.7))
  if (!g.travel) {
    g.approach += clamp(target - g.approach, -dt * 2.4, dt * 2)
    // Finish a small step even when the window stops between two poses.
    // The dead band prevents a noisy input from shuffling the boots.
    const goal =
      g.approach > 0.69
        ? 1
        : g.approach < 0.18
          ? 0
          : g.approach < 0.29 && g.stance < 0.25
            ? 0
            : g.approach > 0.59 && g.stance > 0.75
              ? 1
              : 0.5
    g.stance += clamp(goal - g.stance, -dt * 1.7, dt * 1.7)
  }
  if (p === Phase.FirstContact) touchPane(f, dt)
  g.stepBack = Math.max(0, g.stepBack - dt)
  g.clickAge += dt
  if (p === Phase.ReleaseDeck) g.hoist = Math.min(1, g.hoist + dt * 1.47)
  if (g.age < readyAt(g)) return
  const { freight, brake, unpinned } = machines(g)
  if (p === Phase.BoardFloat && !freight) return
  if (p >= Phase.HookCable && p <= Phase.LaunchPier && !brake) return
  if (p === Phase.ReleaseDeck && !unpinned) return
  if (p === Phase.WindWinch) {
    // The cable pays out radially. Pulling down a tall phone screen or
    // diagonally across a desktop should work as well as going right.
    const delta = cableChange(f, last, dx, dy)
    if (delta === null) {
      g.spool = g.slack = 0
      g.pulling = false
    } else {
      // Ignore play in the coupling. Once it bites, credit every new
      // millimetre until the cable retreats by a full detent. An outward
      // return inside that band is just taking up slack, never a new stroke.
      const detent = Math.min(reach * 0.14, Math.max(5, s.unit * 0.092))
      if (!g.pulling) {
        g.spool = Math.max(0, g.spool + delta)
        if (g.spool >= detent) {
          g.pull = clamp(g.pull + g.spool / reach)
          g.pulling = true
          g.spool = 0
        }
      } else {
        g.slack -= delta
        if (g.slack < 0) {
          g.pull = clamp(g.pull - g.slack / reach)
          g.slack = 0
        } else if (g.slack >= detent) {
          g.pulling = false
          g.slack = 0
        }
      }
    }
    const height = (g.teeth + Math.min(g.pull * 3, 1) * 0.54) / 3
    g.hoist += clamp(height - g.hoist, -dt, dt * 1.47)
    if (g.pull >= 1 / 3 - 0.25 / reach && g.clickAge >= 0.26) {
      g.teeth++
      g.clickAge = 0
      g.pull = Math.max(0, g.pull - 1 / 3)
      if (g.teeth === 3) {
        const h = g.hoist
        next(g, reduced)
        g.hoist = h
        // Rewind the spent end from where it came free, even if the
        // player immediately moves away from the drum.
        g.release = { x: dx / s.unit, y: dy / s.unit }
      }
    }
    return
  }
  if (g.travel > 0) {
    if (!loose) {
      g.broken = true
      if (g.travel < 0.5) g.returning = true
    }
    const stationSide = outbound(p) ? g.travel >= 0.5 : g.travel < 0.5
    const seconds = stationSide ? g.stationTime : g.cabinTime
    g.travel += ((dt * 0.5) / seconds) * (g.returning ? -1.45 : 1)
    if (g.travel <= 0) {
      g.travel = 0
      g.returning = false
      g.broken = false
      g.stepBack = 0.8
      g.hold = 0
    }
    if (g.travel >= 1) next(g, reduced)
    return
  }
  const ready = float ? float === 'hold' : near
  if (!ready) {
    g.hold = 0
    return
  }
  if (!g.hold || Math.hypot(g.stableX - b.x, g.stableY - cy) > s.unit * 0.08) {
    g.stableX = b.x
    g.stableY = cy
    g.hold = 0
  }
  g.hold += dt
  // With reduced motion the engine start and handoff are cuts. Leave
  // one readable beat with the loaded platform at its upper stop.
  const readStop = reduced && (p === Phase.LiftTraveler || p === Phase.LiftLamp)
  if (g.hold > (readStop ? 0.78 : 0.35)) {
    if (crossing(p)) {
      g.travel = 0.001
      g.gap = dx / s.unit
      g.rise = dy / s.unit
      g.start = setback(f)
      // 50% marks the physical seam, not half the elapsed time. A short
      // approach deserves a careful step, a long gangway needs more strides.
      const rate = p === Phase.CollectLamp ? 1.96 : 1.28
      g.stationTime = clamp((g.start + g.gap) / rate + 0.12, 0.62, 1.48)
      g.cabinTime = clamp(walkway(f) / s.unit / rate + 0.16, 0.76, 3.05)
    } else next(g, reduced)
  }
}
// At a crossing, or if the ship passes in front of the waiting suit,
// let the glove touch the *moving* pane. The print stays in glass space
// when the ship moves on. Neither view has a private contact timer.
export const palmPoint = { x: 0.301, y: -0.653 }
function touchPane(f: Frame, dt: number) {
  const { s, b, g } = f,
    u = s.unit,
    at = crossingPosition(f)
  const x = (at.x - b.x) / u + palmPoint.x
  const y = (at.y - b.y) / u + palmPoint.y
  const mark = g.imprint
  const inside = y > 0.18 && y < b.h / u - 0.1 && x < b.w / u - 0.17
  const reaching = inside && x > -0.33 && (!g.travel || x < 0.34) && !g.broken
  const pressing = reaching && (!mark || g.clock - mark.at < 0.45)
  g.palm = clamp(g.palm + dt * (pressing ? 6.8 : -4.9))
  if (g.palm === 1 && x >= 0.147 && pressing && !mark) g.imprint = { x, y, at: g.clock }
  if (mark && g.clock - mark.at > 8 && !reaching) g.imprint = null
}
function setback({ g }: Frame) {
  if (g.phase === Phase.CollectLamp) return 0.44
  if (outbound(g.phase)) return 1.08
  return (g.phase === Phase.FirstContact ? 1.14 : 1.08) - g.stance * 0.39
}

function walkway(f: Frame) {
  return f.g.phase === Phase.BoardFloat || f.g.phase === Phase.CollectLamp
    ? wellSpan(f) * 0.34
    : f.b.w * 0.58
}
export function crossingPosition(f: Frame) {
  const { x, y, cy } = geometry(f),
    { s, b, g } = f,
    u = s.unit,
    p = g.phase
  const into = !outbound(p),
    t = into ? g.travel : 1 - g.travel
  const start = x - u * (g.travel ? g.start : setback(f))
  const length = walkway(f)
  const seam = g.broken ? x + u * g.gap : b.x
  const lip = g.broken ? y + u * g.rise : cy
  const onShip = into ? g.travel >= 0.5 : g.travel < 0.5
  // Hermite curves meet at the hatch with equal, nonzero speed. The
  // ownership boundary stays at halfway for all cabin widths.
  const speed = Math.min((seam - start) / g.stationTime, length / g.cabinTime) * 1.21
  const r = onShip ? (1 - t) * 2 : t * 2
  const distance = onShip ? length : seam - start
  const d = distance * ease(r) - speed * (onShip ? g.cabinTime : g.stationTime) * r * r * (1 - r)
  const tx = onShip ? b.x + length - d : start + d
  const slope = clamp((tx - (x - u * 0.33)) / Math.max(1, seam - x + u * 0.33))
  const ty = onShip ? cy : mix(y, lip, slope)
  return { x: tx, y: ty, onShip, seam, lip, stride: (onShip ? seam - start + length - d : d) / u }
}
export function objective(p: number) {
  return [
    'The hoist carries the ship. Join the two walkways so the astronaut can board the rescue ship.',
    'The hoist can move the ship, but the engine needs a battery to fly. Press the latch below the gate to unlock the spare.',
    'The locker is open. Take the astronaut up to collect the battery.',
    'The battery is too heavy for the footbridge. Bring the cargo lift to the ledge.',
    'Raise the water to get the battery to the engine socket.',
    'The engine has power. A safety pin locks the roof clamp. Catch the winch ring with the ship’s hook.',
    'The light holds the brake. Pull the winch cable to draw the safety pin out of the roof clamp.',
    'The pin is clear. Bring the astronaut to the lever to open the roof clamp.',
    'The ship is free. The light holds the pier steady. Bring the ship back for the astronaut.',
    'The little light is still outside. Lower the cargo lift for it.',
    'Bring the lift to the little light.',
    'Raise the light to the astronaut so they can leave together.',
    'Home',
  ][p]
}
export function directions(f: Frame) {
  const { float, moveX, moveY, near } = geometry(f),
    { g } = f
  if (g.travel) return g.returning ? 'Backing away' : 'Crossing'
  if (g.phase === Phase.Home) return 'Safe aboard'
  if (g.phase === Phase.WindWinch)
    return (
      (needsSlack(f) ? 'Return to the ring, then pull' : 'Pull the ship away from the ring') +
      ' · ' +
      g.teeth +
      ' of 3'
    )
  if (float === 'raise') return 'Drag the striped edge left to raise the water'
  if (float === 'lower') return 'Drag the striped edge right to lower the water'
  if (float === 'hold') return 'Hold still'
  if (near) return 'Hold still'
  return 'Move ' + movement(moveX, moveY)
}
// Leave a strip for the header and the controls in one-window play.
// Never trade the top landing or the low service berth for that space.
export function localBounds(s: Station) {
  const upper = floor(s, 'top') - s.height * 0.746 + s.unit * 0.085
  const lower = serviceHeight(s) - s.height * 0.79
  const top = Math.min(upper, clamp(s.h * 0.036 + 83, 84, 132))
  const bottom = Math.max(lower, s.h - s.height - clamp(s.h * 0.036 + 54, 52, 104))
  return { top, bottom }
}
export function needsSlack(f: Frame) {
  if (f.g.pull >= 1 / 3) return false
  const { dx, dy } = geometry(f)
  const { s, b } = f
  const atSide = b.x + b.w >= s.w - 6 && dx > s.unit * 0.5
  const atEnd =
    Math.abs(dy) > Math.max(s.unit * 0.5, Math.abs(dx)) &&
    (dy > 0 ? b.y >= localBounds(s).bottom - 1 : b.y <= localBounds(s).top + 1)
  return dx < -s.unit * 0.33 || atSide || atEnd
}
export function movement(moveX: number, moveY: number) {
  const h = moveX < 0 ? 'left' : moveX > 0 ? 'right' : ''
  const v = moveY < 0 ? 'up' : moveY > 0 ? 'down' : ''
  return [h, v].filter(Boolean).join(' and ')
}
