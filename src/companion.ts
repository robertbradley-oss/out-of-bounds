import {
  Phase,
  arrival,
  brakeReady,
  cargoSwitch,
  clamp,
  crossingPosition,
  ease,
  floor,
  geometry,
  mix,
  serviceHeight,
  socket,
  wellSpan,
  type Frame,
  type Game,
} from './world.ts'
import { descent, returnAge } from './rescue.ts'
import { seatAt } from './boarding.ts'

// All positions are in the station's coordinates. The service track and
// the astronaut's deck ride the same carriage, even during a camera move.
export function pierHeight(f: Frame) {
  const { s, g } = f
  const upper = floor(s, 'top'),
    home = floor(s, 'mid'),
    freight = floor(s, 'low')
  const t = arrival(g)
  switch (g.phase) {
    case Phase.FirstContact:
      return home
    case Phase.PowerFork:
      return mix(home, upper, ease((t - 0.56) / 1.03))
    case Phase.BoardFloat:
      return mix(upper, freight, descent(g))
    case Phase.LiftTraveler:
      return freight
    case Phase.HookCable:
      return mix(freight, upper, ease((t - 2.6) / 1.03))
    case Phase.LaunchPier:
      return mix(upper, home, descent(g))
    default:
      return g.phase >= Phase.LowerFloat ? home : upper
  }
}

export const beat = 0.69
export function doubleFlash(time: number) {
  return Math.exp(-(time ** 2) / 0.023) + Math.exp(-((time - beat) ** 2) / 0.023)
}

// One call and one answer. Ordinary docking lamps have no voice.
export function wristAt(g: Game) {
  switch (g.phase) {
    case Phase.FirstContact:
      return 0.35
    case Phase.PowerFork:
      return 1.53
    case Phase.LowerFloat:
    case Phase.CollectLamp:
      return g.returnedAt === null ? -1 : 4.21
    default:
      return -1
  }
}
export function replyAt(g: Game) {
  switch (g.phase) {
    case Phase.FirstContact:
      return 1.74
    case Phase.PowerFork:
      return 2.79
    case Phase.BoardFloat:
      return cargoSwitch + 0.08
    case Phase.HookCable:
      return brakeReady + 0.06
    case Phase.LaunchPier:
      return 0.12
    case Phase.LowerFloat:
    case Phase.CollectLamp:
      return g.returnedAt === null ? -1 : 2.05
    case Phase.Home:
      return seatAt + 0.11
    default:
      return -1
  }
}
export function voiceTime(g: Game) {
  return g.returnedAt === null ? g.age : returnAge(g)
}
// Even with movement reduced the two voices can answer once. Only
// their small lenses change intensity. Never replay a scene on restore.
function signal(g: Game, clock: number, start: number, answer: boolean) {
  if (start < 0 || g.travel) return 0
  if (g.phase === Phase.FirstContact) {
    if (!clock && !g.age) return 0
    return doubleFlash((clock ? clock % 8 : g.age) - start)
  }
  if ((!g.arrived || !clock) && g.returnedAt === null) return 0
  const elapsed = voiceTime(g) - start
  return doubleFlash(clock && answer && g.returnedAt !== null ? elapsed % 8 : elapsed)
}
export const reply = (g: Game, clock: number) => signal(g, clock, replyAt(g), true)
export const wristSignal = (g: Game, clock: number) => signal(g, clock, wristAt(g), false)

export function serviceTrack(f: Frame) {
  const { g, s } = f,
    u = s.unit
  const down =
    g.phase === Phase.LowerFloat
      ? ease((arrival(g) - 0.36) / 1.19)
      : Number(g.phase > Phase.LowerFloat)
  const deck = pierHeight(f)
  const end = socket(s, Phase.CollectLamp)
  const x = mix(s.dock - u * 0.28, end, down)
  const y = mix(deck + u * 0.88, serviceHeight(s), down)
  const stop = (distance: number) => Math.max(u * 0.33, s.dock - distance * u)
  return { x, y, down, deck, stop, brake: stop(2.33), switchX: stop(1.47) }
}

// The shoe, pawl and mechanical arm share one stroke. The spring
// loads under the rider. Until the last fraction clears, it cannot latch.
export function pressure({ g }: Frame) {
  const t = arrival(g)
  if (g.phase === Phase.BoardFloat) return ease((t - cargoSwitch + 0.34) / 0.34)
  if (g.phase === Phase.HookCable) return ease((t - brakeReady + 0.48) / 0.48)
  if (g.phase === Phase.LowerFloat) return 1 - ease((t - 0.36) / 0.29)
  return Number(g.phase >= Phase.LiftTraveler && g.phase <= Phase.LaunchPier)
}
export function brakeGrip(f: Frame) {
  const u = f.s.unit,
    a = serviceTrack(f)
  return { x: a.brake + 0.5 * u, y: a.y - u * (0.57 - 0.327 * pressure(f)) }
}

// A single place for the rider, including the half step on either side of
// the native border. The passenger's home pose is handed to the flight shot.
export function companion(f: Frame, t: number) {
  const { g, b, s } = f,
    p = g.phase,
    u = s.unit
  const { y: rail, down, stop, brake, switchX } = serviceTrack(f)
  const age = arrival(g)
  const nose = stop(0.65),
    locker = stop(1.94)
  const flash = reply(g, t)
  let x = nose,
    y = rail,
    legs = 0,
    stride = 0,
    tilt = -0.16,
    look = 1,
    onShip = false,
    recoil = 0,
    rest = 0
  switch (p) {
    case Phase.FirstContact: {
      const shy = t ? ease(((t % 8) - 1.25) / 0.41) * (1 - ease(((t % 8) - 3.1) / 0.64)) : 0
      const duck = t ? g.brace * 0.24 + g.stepBack * 0.19 : 0
      x -= u * (0.23 * shy + 0.28 * duck) * (g.travel ? 1 - ease(g.travel * 4) : 1)
      look = mix(-1, 1, ease(((t % 8) - 1.37) / 0.5) + g.approach)
      tilt = -0.15 + 0.27 * shy - 0.25 * duck
      break
    }
    case Phase.PowerFork: {
      const run = ease((age - 1.02) / 1.13)
      // The false start startles the work light. It hunches, looks up
      // at the glove, then rolls along the rail to search for the spare.
      const flinch = ease((age - 0.36) / 0.135) * (1 - ease((age - 0.69) / 0.47))
      x = mix(nose, locker, run) - u * 0.118 * flinch
      tilt = -0.18 + 0.44 * Math.sin(run * Math.PI) + 0.32 * flinch
      recoil = 1.4 * flinch
      rest = flinch
      look = 1 - 2 * Math.sin(run * Math.PI)
      break
    }
    case Phase.UpperDeck:
      x = locker
      tilt = -0.24
      break
    case Phase.BoardFloat: {
      const run = ease((age - 1.14) / 0.66)
      x = mix(locker, switchX, run)
      recoil = Math.sin(Math.PI * run) + 0.92 * pressure(f)
      tilt = -0.24 + 0.29 * recoil + 0.27 * run
      break
    }
    case Phase.LiftTraveler:
      x = switchX
      tilt = 0.14 - 0.36 * geometry(f).lift
      break
    case Phase.HookCable: {
      const run = ease((age - 2.84) / 0.84)
      x = mix(switchX, brake, run)
      const duck = ease((age - 2.63) / 0.155) * (1 - ease((age - 2.83) / 0.31))
      tilt = -0.22 + 0.46 * Math.sin(run * Math.PI) + 0.31 * run + 0.19 * duck
      rest = duck
      recoil = 1.1 * pressure(f) + 1.53 * duck
      look = 1 - 2 * Math.sin(run * Math.PI)
      break
    }
    case Phase.WindWinch:
    case Phase.ReleaseDeck:
    case Phase.LaunchPier:
      x = brake
      tilt = 0.15 + (t ? 0.27 * Math.min(1, g.pull * 3) : 0)
      recoil = t && p === Phase.WindWinch && g.teeth > 0 ? 1 - ease(g.clickAge / 0.26) : 0
      break
    case Phase.LowerFloat:
      legs = ease((age - 1.13) / 0.55)
      x = mix(brake, socket(s, Phase.CollectLamp) - u * 0.44, ease((age - 0.49) / 1.24))
      tilt = 0.09 - 0.34 * down
      break
    case Phase.CollectLamp: {
      const at = crossingPosition(f)
      x = at.x
      y = at.y
      onShip = at.onShip
      legs = 1
      // Land on both feet. Keep a whole number of hops even when the
      // player has left a short gap or the cabin width has been clamped.
      const path = g.start + (at.seam - geometry(f).x + wellSpan(f) * 0.34) / u
      const hops = Math.max(2, Math.round((g.start + g.gap + (wellSpan(f) * 0.34) / u) / 0.57))
      stride = t && g.travel ? hops * clamp(at.stride / Math.max(0.01, path)) : 0
      tilt = -0.25 + 0.34 * Math.min(1, g.travel * 2)
      break
    }
    default:
      x = b.x + 0.34 * Math.min(b.w, s.narrow)
      y = geometry(f).cy
      onShip = true
      legs = 1
      tilt = 0.09 - 0.31 * geometry(f).lift
  }
  return {
    x,
    y,
    onShip,
    legs,
    stride,
    rest,
    tilt: t ? tilt + Math.sin(t * 2.3) * 0.047 - 0.105 * flash : tilt,
    look: clamp(look, -1, 1),
    flash,
    recoil,
  }
}
