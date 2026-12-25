import {
  Phase,
  cableChange,
  directions,
  floor,
  geometry,
  needsSlack,
  readyAt,
  type Cabin,
  type Frame,
} from './world.ts'
import { transmission, listening } from './rescue.ts'

export type Guidance = {
  action: '' | 'crossing' | 'move' | 'hold' | 'raise' | 'lower' | 'pull' | 'reset'
  goal: string
  detail: string
  demonstrate: boolean
}

export function guidePlayer() {
  let phase = -1,
    previous: Cabin | undefined,
    wrong = 0,
    travel = 0,
    wrongWidth = 0,
    best = Infinity,
    stuckAt = 0
  let visitGate = false,
    recent = -10,
    lastAge = 0
  // Read measured outcomes. A drag of a native title bar has no in-page
  // pointer events. This also works for touch, resize handles and keys.
  return function guide(f: Frame, requested: boolean): Guidance {
    const { g, b, s } = f,
      p = g.phase,
      u = s.unit,
      { dx, dy, near, cy, float } = geometry(f)
    const winch = p === Phase.WindWinch
    if (phase !== p || g.age < lastAge) {
      phase = p
      previous = undefined
      wrong = travel = wrongWidth = stuckAt = 0
      best = Infinity
      recent = -10
      visitGate = false
    }
    lastAge = g.age
    const last = previous ?? b
    const distance = Math.hypot(dx - u * 0.18, dy) / u
    const change = Math.hypot(last.x - b.x, last.y - b.y) / u
    const resize = (b.w - last.w) / u
    // The browser replaces the proposed rectangle with its measured
    // frame on opening. Keep the first title-bar cue steady during that swap.
    if (change + Math.abs(resize) > 0.003 && (p !== Phase.FirstContact || g.age > 0.32))
      recent = g.age
    if (!g.travel) {
      if (winch) {
        if ((cableChange(f, last, dx, dy) ?? 0) > 0.001 * u) {
          wrong = 0
          stuckAt = g.age
        } else wrong += change + Math.abs(resize)
      } else if (float && float !== 'hold') {
        travel += change
        if (Math.abs(resize) > 0.002) {
          const improving = float === 'raise' ? resize < 0 : resize > 0
          if (improving) {
            travel = wrongWidth = 0
            stuckAt = g.age
          } else wrongWidth += Math.abs(resize)
        }
      } else {
        if (distance < best - 0.16) {
          best = distance
          stuckAt = g.age
          wrong = 0
        } else if (distance > best + 0.3) wrong += change
        wrongWidth += Math.abs(resize)
        if (
          change > 0.003 &&
          (p === Phase.PowerFork || p === Phase.HookCable) &&
          Math.abs(cy - floor(s, 'top')) < u * 0.46 &&
          Math.abs(dx) < u * 1.6
        )
          visitGate = true
      }
    }
    previous = { ...b }
    const buried = dx < -u * 0.28
    const confused = wrong > 1 || travel > 0.43 || wrongWidth > 0.25 || visitGate || g.stepBack > 0
    const firstLift = p === Phase.LiftTraveler
    const quiet = listening(g) && !requested
    const demonstrate =
      requested ||
      (!quiet &&
        (confused ||
          g.age - stuckAt > (firstLift ? 7 : winch ? 8 : p === Phase.LowerFloat ? 17 : 11)))
    // Let the moving landings settle before inviting the player to aim.
    // Width already moves the water when the traveler steps onto the
    // float. Keep its grip live and visible from the very first frame.
    const reveal = !requested && !g.travel && !firstLift && g.arrived && g.age < readyAt(g)
    const goal = requested && listening(g) ? 'One passenger left on the rail.' : transmission(g)
    // A player who stopped a few pixels short still needs the correction
    // when they look back from the moving ship to the station.
    const precision = recent > 0 && (buried || distance < 0.91)
    const show = demonstrate || precision
    // First show the striped handle and the goal. Only explain the link
    // to water on a miss, a pause in progress, or a request.
    let action: Guidance['action'] = ''
    if (quiet) return { action: '', goal: '', detail: '', demonstrate: false }
    if (g.travel) action = 'crossing'
    else if (!reveal) {
      if (winch) action = needsSlack(f) ? 'reset' : demonstrate ? 'pull' : ''
      else if (float) action = float === 'hold' || demonstrate ? float : ''
      else action = near ? 'hold' : show ? 'move' : ''
    }
    let detail = action ? directions(f) : ''
    if (!g.travel && !winch && !reveal) {
      if (float === 'raise' || float === 'lower') {
        if (!demonstrate) detail = ''
        else if (float === 'lower' && near && demonstrate)
          detail = 'Widen the window to open the barrier'
        else if (travel > 0.43 || wrongWidth > 0.25)
          detail =
            float === 'raise'
              ? 'Slide only the striped edge left'
              : 'Slide only the striped edge right'
        else if (requested)
          detail =
            float === 'raise'
              ? 'Narrow with − or drag the striped edge left'
              : 'Widen with + or drag the striped edge right'
      } else if (!float && !near) {
        if (buried && show) detail = 'Uncover the dock · ' + directions(f)
        else if (visitGate)
          detail =
            (p === Phase.PowerFork ? 'Latch below' : 'Pin locked · hook below') +
            ' · ' +
            directions(f)
        else if (wrongWidth > 0.25) detail = 'Move the whole ship · ' + directions(f)
        else if (!requested && p === Phase.FirstContact && g.age - recent > 1.35 && !demonstrate)
          detail = 'Drag the ship by its top bar'
        else if (p === Phase.PowerFork && requested)
          detail = 'Press the latch with the ship’s nose · ' + directions(f)
        else if (p === Phase.HookCable && requested)
          detail = 'Catch the winch ring · ' + directions(f)
      }
    }
    if (g.travel && !g.returning) detail = ''
    if (winch)
      detail = needsSlack(f)
        ? 'Return to the ring, then pull again'
        : g.teeth && !requested
          ? g.teeth + ' of 3 catches'
          : demonstrate
            ? 'Pull the ship away from the ring'
            : 'Cable attached'
    return { action, goal, detail, demonstrate }
  }
}
