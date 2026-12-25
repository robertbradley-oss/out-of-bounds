import {
  Phase,
  arrival,
  cargoSwitch,
  brakeReady,
  loadTension,
  machines,
  safeToPull,
  wellSpan,
  type Frame,
  cargoDescent,
  shutterOpen,
  chapter,
  ease,
  objective,
  readyAt,
  starts,
  type Game,
} from './world.ts'

// The player can see the same battery from both windows. Its holder
// changes at the instant a glove reaches a contact, never on a timer in a view.
export const takeCell = 0.48
export const loadTrip = 1.1
export const seatCell = 1.44
export const ignition = 1.68
export const tripLever = safeToPull

export function battery(g: Game): 'rack' | 'hands' | 'ship' {
  const t = arrival(g)
  if (g.phase < Phase.BoardFloat || (g.phase === Phase.BoardFloat && t < takeCell)) return 'rack'
  if (g.phase < Phase.HookCable || (g.phase === Phase.HookCable && t < seatCell)) return 'hands'
  return 'ship'
}

export function lever(g: Game) {
  if (g.phase < Phase.LaunchPier) return 0
  return g.phase === Phase.LaunchPier ? ease((arrival(g) - 0.98) / (tripLever - 0.98)) : 1
}

// Offsets from the traveler's planted boots in units of suit height.
export function handle(g: Game) {
  const angle = (lever(g) - 0.5) * 1.96
  return { x: -0.488 + Math.cos(angle) * 0.218, y: -0.483 + Math.sin(angle) * 0.218 }
}

export function released(g: Game) {
  return g.phase > Phase.LaunchPier || (g.phase === Phase.LaunchPier && arrival(g) >= tripLever)
}

// The weighing plate by the locker senses the boot first. The gauge
// bottoms out only as the astronaut takes the spare off its own support.
export function scaleLoad(g: Game) {
  if (g.phase === Phase.UpperDeck) return 0.32 * ease((g.travel - 0.84) / 0.16)
  if (g.phase !== Phase.BoardFloat) return 0
  const t = arrival(g)
  return (
    (0.32 + 0.68 * ease((t - takeCell) / (loadTrip - 0.1 - takeCell))) * (1 - ease(g.travel / 0.21))
  )
}
export const loadDepth = (f: Frame) => scaleLoad(f.g) * f.s.unit * 0.085

// The footbridge locks when it detects the load. The traveler
// sees the stop rise before the walkway slides away.
export function loadStop(g: Game) {
  if (g.phase !== Phase.BoardFloat) return 0
  const t = arrival(g)
  return ease((t - loadTrip) / 0.22) * (1 - ease((t - cargoDescent) / 0.35))
}
export function descent(g: Game) {
  return ease(
    (arrival(g) - (g.phase === Phase.BoardFloat ? cargoDescent : tripLever + 0.27)) / 1.12,
  )
}

export function cargo(g: Game) {
  if (g.phase === Phase.BoardFloat)
    return machines(g).freight ? ease((arrival(g) - cargoDescent) / 0.95) : 0
  if (g.phase === Phase.HookCable) return 1 - ease((arrival(g) - 1.62) / 0.83)
  if (g.phase === Phase.LowerFloat) return ease((arrival(g) - 0.9) / 0.96)
  return 1
}

// The guides stay bolted to the left wall. Once the well unfolds, only
// the piston at the far right travels with a width change.
export function hullSpan(f: Frame) {
  const { g, b } = f
  const opening = [Phase.BoardFloat, Phase.LowerFloat, Phase.HookCable].includes(g.phase)
  const open = opening
    ? cargo(g)
    : Number(g.phase === Phase.LiftTraveler || g.phase >= Phase.CollectLamp)
  return b.w + (wellSpan(f) - b.w) * open
}

export const quietTime = 12
export const returnAge = (g: Game) => (g.returnedAt === null ? Infinity : g.clock - g.returnedAt)
export const listening = (g: Game) =>
  returnAge(g) < quietTime &&
  (g.phase === Phase.LowerFloat || (g.phase === Phase.CollectLamp && g.alreadyLow && !g.travel))

// The save already owns the next berth. Let the previous scene finish
// its action before the heading and accessible objective move on.
export function sceneChapter(g: Game) {
  const part = chapter(g.phase)
  return part > 0 && g.phase === starts[part] && arrival(g) < readyAt(g) ? part - 1 : part
}
export function situation(g: Game) {
  const t = arrival(g)
  if (g.phase === Phase.UpperDeck && t < shutterOpen)
    return 'The lower latch releases the shutter above it.'
  if (g.phase === Phase.ReleaseDeck && !machines(g).unpinned)
    return 'The last turn of the winch draws the pin clear of the handle.'
  if (sceneChapter(g) !== chapter(g.phase)) {
    if (g.phase === Phase.PowerFork) return 'The astronaut boards and tries to start the engine.'
    if (g.phase === Phase.BoardFloat)
      return t < cargoSwitch
        ? 'Spare in reach. The footbridge has a weight limit.'
        : 'The load blocks the bridge. The light presses a switch to open the water lift.'
    if (g.phase === Phase.HookCable)
      return t < ignition
        ? 'The astronaut carries the battery to the engine and plugs it in.'
        : t < brakeReady
          ? 'The engine fires against the locked roof clamp.'
          : 'The little light takes the brake below the winch.'
    if (g.phase === Phase.LaunchPier)
      return t < tripLever
        ? 'The light braces the brake. The astronaut takes the release lever.'
        : 'The jaws open. The ship stays up under its own power.'
  }
  if (listening(g))
    return returnAge(g) < 2.05
      ? 'The astronaut is aboard. The engine is running.'
      : 'Two flashes from the little light on the low rail outside. The passenger seat is empty.'
  return objective(g.phase)
}

// The radio explains the need. The separate gold line can teach a
// physical gesture without ever replacing the reason for making it.
export function transmission(g: Game) {
  const t = arrival(g)
  switch (g.phase) {
    case Phase.FirstContact:
      return 'The hoist works. I need a way aboard.'
    case Phase.PowerFork:
      return t < 0.74
        ? ''
        : t < 2.28
          ? 'The engine’s missing its battery.'
          : 'We need that spare to fly.'
    case Phase.UpperDeck:
      return t < shutterOpen ? '' : 'It’s open. I’ll get the spare.'
    case Phase.BoardFloat:
      return t < takeCell
        ? ''
        : t < loadTrip
          ? 'Got it.'
          : t < cargoDescent
            ? 'We’re too heavy for that bridge.'
            : t < 5.4
              ? 'Thanks, little one. A cargo lift.'
              : 'The battery’s too heavy. I can ride the float.'
    case Phase.LiftTraveler:
      return 'The socket’s up there. I need the water higher.'
    case Phase.HookCable:
      return t < ignition
        ? 'Let’s try the engine.'
        : t < loadTension + 0.55
          ? 'The engine’s taking our weight…'
          : t < 4.72
            ? 'The hoist won’t let go.'
            : 'The clamp’s pinned shut. We need the winch.'
    case Phase.WindWinch:
      return g.teeth
        ? 'That’s it. The pin’s moving.'
        : 'You hold the brake, little one. We’ll pull.'
    case Phase.ReleaseDeck:
      return machines(g).unpinned ? 'Pin’s clear. I can pull the release now.' : 'Last catch…'
    case Phase.LaunchPier:
      return t < tripLever ? 'Steady…' : 'We’re free. Come back for me.'
    case Phase.LowerFloat:
      return listening(g) ? '' : 'Still out there, little one?'
    case Phase.CollectLamp:
      return listening(g) ? '' : 'There’s room for two.'
    case Phase.LiftLamp:
      return 'Up you come.'
    default:
      return ''
  }
}
