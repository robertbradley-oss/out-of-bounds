import { wristSignal, voiceTime } from './companion'
import { warmth } from './light'
import {
  clamp,
  crossingPosition,
  ease,
  geometry,
  mix,
  outbound,
  Phase,
  arrival,
  loadTension,
  palmPoint,
  wellSpan,
  type Frame,
} from './world'
import { battery, handle, loadTrip, loadStop, seatCell, takeCell, tripLever } from './rescue'

export type Pose = {
  time: number
  face: number
  look: number
  gaze: number
  wave: number
  signal: number
  palm: number
  stride: number
  walk: number
  lean: number
  crouch: number
  light: number
  reach: number
  test: number
  approach: number
  grip?: { x: number; y: number; amount: number; cell: boolean; passenger?: boolean }
}

export const strideLength = 0.84
// The suit settles first. Look back over a shoulder, shift weight to the
// other boot, then free the hand. Signed headings pass through a front view.
export function pivot(act: Pose, seconds: number) {
  if (seconds >= 0.81) return
  const head = ease((seconds - 0.084) / 0.29)
  const body = ease((seconds - 0.174) / 0.344)
  const free = ease((seconds - 0.425) / 0.385)
  act.look *= head * 2 - 1
  act.face *= body * 2 - 1
  act.lean = act.lean * free
  act.wave *= free
  act.reach = mix(0.17, act.reach, free)
  act.gaze = mix(-0.12, act.gaze, head)
  act.crouch = clamp(
    act.crouch * free + 0.47 * (1 - ease(seconds / 0.24)) + 0.16 * Math.sin(Math.PI * body),
  )
}
export function distance(f: Frame) {
  const { g, s } = f
  if (g.phase === Phase.HookCable && arrival(g) < 1.1)
    return (ease(g.age / 1.05) * wellSpan(f) * 0.24) / s.unit
  const at = crossingPosition(f)
  return at.stride * (outbound(g.phase) ? -1 : 1)
}

// Both halves of a crossing sample one performance, including arm swing and
// the reflection in the visor. No per-window tween can drift out of phase.
export function acting(f: Frame, time: number, reduce: boolean, opening = false): Pose {
  const { s, b, g } = f,
    { cy, y, dy, dx, waterline: lift, spring, near } = geometry(f),
    p = g.phase
  const crossing = g.travel > 0 && p !== Phase.CollectLamp
  const age = arrival(g, reduce)
  const back = g.returnedAt !== null
  const sinceReturn = voiceTime(g)
  const inLift = p === Phase.HookCable && age < 1.1
  const pointing = p === Phase.PowerFork || p === Phase.HookCable
  const isWaiting =
    opening || (!crossing && [Phase.FirstContact, Phase.BoardFloat, Phase.LaunchPier].includes(p))
  const face = isWaiting || (crossing && !outbound(p)) || p === Phase.LiftTraveler ? 1 : -1
  const t = reduce ? 0 : time,
    breath = Math.sin(t * 2.08)
  const at = crossingPosition(f)
  const strength = opening ? 0 : warmth(f)
  let wave = 0,
    gaze = 0,
    reach = 0,
    test = 0,
    crouch = 0
  const checking = clamp(g.hold / 0.35)
  const weight = reduce ? 0 : g.brace
  let walk = crossing
    ? ease(Math.min(g.travel, 1 - g.travel) * 12)
    : inLift
      ? ease(Math.min(age, 1.06 - age) * 5)
      : 0
  if (isWaiting) {
    const lookAt = Math.atan2(cy - y - s.unit * 0.08, Math.max(b.x - at.x, s.unit * 0.22))
    gaze = opening ? -0.29 + 0.056 * Math.sin(t * 1.4) : clamp(lookAt * 0.76, -0.59, 0.55)
    const ask = t % 8
    const beckon = reduce ? 0.95 : 1 - ease((ask - 2.23) / 1.1) + ease((ask - 6.72) / 1.24)
    const far = opening ? 1 : 1 - ease(g.approach)
    wave = p === Phase.FirstContact ? (0.28 + 0.72 * beckon) * far : 0
    if (p === Phase.FirstContact && !reduce) {
      const listen = ease((ask - 1.38) / 0.62) * (1 - ease((ask - 3.65) / 1.13))
      gaze = mix(gaze, 0.67, listen * far)
      wave *= 1 - 0.84 * listen
    }
    const tryLip = (1 - ease(((t % 4.8) - 0.82) / 0.42)) * ease((t % 4.8) / 0.38)
    test = opening ? 0 : ease(g.approach * 1.55) * tryLip * (1 - checking)
    reach = opening ? 0 : clamp(g.approach * 0.79 + checking * 0.2)
    crouch = checking * 0.7 + test * 0.38
    gaze = mix(gaze, 0.35, checking)
  } else if (crossing) {
    gaze = g.returning ? 0.43 : 0.19 - 0.33 * ease((g.travel - 0.46) * 2.9)
    reach = g.returning ? 0.81 : 0.29 + weight * 0.47
    crouch =
      (1 - ease(g.travel * 9)) * 0.72 +
      ease((g.travel - 0.89) * 9) * 0.56 +
      (g.returning ? 0.42 : 0)
  } else if (p === Phase.LiftTraveler) {
    const pump = clamp(spring / (s.unit * 0.24))
    gaze = mix(-0.42 * (1 - lift), 0.14, pump) + breath * 0.042
    reach = 0.66 + 0.22 * breath
    crouch = 0.21 + weight * 0.58 + pump * 0.24
  } else if (p === Phase.WindWinch) {
    reach = 0.7
    gaze = 0.18
    crouch = 0.2 + clamp(g.pull * 3) * 0.5
  } else if (p === Phase.Home) {
    gaze = 0.36 - 0.63 * ease((g.age - 1.55) / 2)
    wave = ease((g.age - 1.6) * 1.6) * (1 - ease((g.age - 3.6) * 1.3))
    reach = 1 - ease(g.age - 1.2)
    crouch = 0.83 * (1 - ease(g.age - 1.2))
  } else if (p >= Phase.LowerFloat) {
    gaze = 0.43 - 0.24 * lift
    reach = 0.75
    wave =
      back && !g.travel && !reduce
        ? ease((sinceReturn - 4.1) / 0.56) * (1 - ease((sinceReturn - 5.46) / 0.61))
        : 0.08
    crouch = 0.42 + 0.27 * lift
  } else {
    gaze = clamp(Math.atan2(-dy, Math.abs(dx) + b.w * 0.56) * 0.94, -0.52, 0.52)
    if (p === Phase.PowerFork) {
      wave = ease((age - 1.34) / 0.28) * (1 - ease((age - 2.38) / 0.31))
      gaze = mix(gaze, 0.32, wave)
    }
    reach = pointing ? ease(g.age - 0.65) * (0.62 + 0.15 * breath) : 0.24
    if (near && !pointing) crouch = checking * 0.57
    if (g.release) {
      const tension = 1 - ease(g.age / 0.56)
      reach += 0.46 * tension
      crouch += 0.51 * tension
    }
  }
  if (reduce) {
    walk = 0
    test = 0
    crouch = 0
  }
  const lean = reduce
    ? 0
    : clamp(
        g.roll * face * 0.21 + walk * 0.105 + test * 0.103 - g.stepBack * 0.21 + reach * 0.06,
        -0.23,
        0.26,
      )
  const approach = !reduce && isWaiting && !opening ? g.stance : 0
  const aboard = crossing ? at.onShip : !isWaiting
  const reflection = p === Phase.LiftTraveler ? 0.1 + lift * 0.43 : aboard ? 0.52 : 0
  const act: Pose = {
    time: t,
    palm: p === Phase.FirstContact && !opening ? g.palm : 0,
    signal: wristSignal(g, t),
    face,
    look: face,
    gaze,
    wave,
    walk,
    lean,
    reach,
    test,
    approach,
    stride: walk ? distance(f) / strideLength : 0,
    crouch: reduce ? 0 : clamp(crouch + weight * 0.78 + g.stepBack * 0.8),
    light: opening ? 0.06 : clamp(strength * (1 - Number(g.broken)) * 0.86 + reflection),
  }
  if (!reduce && !crossing) {
    const turn =
      p === Phase.PowerFork
        ? 0.84
        : p === Phase.BoardFloat
          ? 0.66
          : p === Phase.LaunchPier
            ? tripLever + 0.04
            : back && !g.travel
              ? 3.4
              : p === Phase.HookCable
                ? 1.69
                : undefined
    if (turn !== undefined) pivot(act, Math.max(0, (back ? sinceReturn : age) - turn))
    if (back && !g.travel && sinceReturn < 3.4) {
      act.gaze = mix(-0.32, 0.39, ease((sinceReturn - 1.73) / 0.62))
      act.reach = 0.1 + 0.34 * ease((sinceReturn - 2.21) / 0.5)
      act.crouch = 0.11
    }
    if (p === Phase.HookCable) {
      const recoil =
        ease((age - loadTension + 0.09) / 0.16) * (1 - ease((age - loadTension - 0.11) / 0.49))
      act.gaze = mix(act.gaze, -0.62, ease((age - 2.36) / 0.53) * (1 - ease((age - 3.25) / 0.6)))
      act.crouch = clamp(act.crouch + 0.65 * recoil)
      act.reach = clamp(act.reach + 0.39 * recoil)
      // Catch the rider's eye after the brake engages.
      const nod = ease((age - 4.17) / 0.28) * (1 - ease((age - 4.48) / 0.37))
      act.gaze = mix(act.gaze, 0.58, nod)
      act.crouch = clamp(act.crouch + 0.24 * nod)
    }
    if (p === Phase.LaunchPier && age < 0.8) {
      act.gaze = 0.52
      act.wave = ease(age / 0.18) * (1 - ease((age - 0.41) / 0.27)) * 0.66
    }
  }
  if (act.palm) {
    act.gaze = mix(act.gaze, 0.17, act.palm)
    act.wave *= 1 - act.palm
    act.grip = { ...palmPoint, amount: act.palm, cell: false }
  }
  const carrying = battery(g) === 'hands'
  if (p === Phase.BoardFloat && age < takeCell) {
    act.grip = { x: -0.33, y: -0.48, amount: ease(age / takeCell), cell: false }
    act.gaze = 0.34
  } else if (carrying) {
    const seated = p === Phase.HookCable ? ease((age - 1.04) / 0.4) : 0
    const taking = p === Phase.BoardFloat ? 1 - ease((age - takeCell) / 0.22) : 0
    act.grip = {
      x: act.face * (0.278 + seated * 0.067 + taking * 0.052),
      y: -0.475 - seated * 0.02 + Math.sin(Math.PI * seated) * -0.04,
      amount: 1,
      cell: true,
    }
    act.wave = 0
    act.light = Math.max(act.light, 0.54)
    act.lean *= 0.42
    if ((p === Phase.BoardFloat && age < 1.44) || p === Phase.HookCable) act.gaze = 0.22
    if (p === Phase.BoardFloat && !reduce) {
      // Start back, plant the front boot when the stop rises, then
      // settle under the load and follow the change of level.
      const halt = loadStop(g)
      const tryStep = ease((age - loadTrip + 0.08) / 0.29)
      const plant = tryStep * (1 - ease((age - loadTrip - 0.23) / 0.26))
      act.test = plant
      act.crouch = clamp(act.crouch + 0.42 * halt)
      act.lean += plant * 0.115 - halt * 0.08
      // Draw the load against the chest, then follow the hand on the rail.
      const protect = ease((age - 1.22) / 0.37) * (1 - ease((age - 2.95) / 0.58))
      act.grip.x -= act.face * 0.062 * protect
      act.grip.y -= 0.052 * protect
      act.gaze = mix(mix(act.gaze, 0.28, halt), 0.74, protect)
      act.look = mix(act.look, -0.84, protect)
    }
  } else if ((p === Phase.PowerFork && age < 0.96) || (p === Phase.HookCable && age < 1.88)) {
    const pressing =
      p === Phase.PowerFork
        ? ease(age / 0.34) * (1 - ease((age - 0.56) / 0.4))
        : 1 - ease((age - seatCell) / 0.38)
    act.grip = { x: 0.345, y: -0.495, amount: pressing, cell: false }
    act.gaze = 0.38
    act.lean = 0.12 * pressing
  } else if (p === Phase.LaunchPier && age < tripLever + 0.29) {
    const amount = ease((age - 0.52) / 0.36) * (1 - ease((age - tripLever) / 0.3))
    act.grip = { ...handle(g), amount, cell: false }
    act.lean = 0.145 * amount
    act.crouch = 0.6 * amount * ease((age - 1.13) / 0.39)
    act.gaze = 0.14 + act.crouch * 0.48
  }
  return act
}
