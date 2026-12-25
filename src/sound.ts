import { beat, companion, replyAt, voiceTime, wristAt } from './companion'
import { distance, strideLength } from './acting'
import { mixer } from './mixer'
import { catchAt, seatAt, flightDelay, bracketAt } from './boarding'
import {
  arrival,
  brakeReady,
  loadTension,
  cargoDescent,
  cargoSwitch,
  crossingPosition,
  Phase,
  water,
  plunger,
  type Frame,
} from './world'
import { hullSpan, takeCell, seatCell, ignition, loadTrip, tripLever } from './rescue'

// Events come from the fixed simulation. Only the station owns the sound,
// even while the traveler is visible in both windows.
export function soundscape() {
  let output: ReturnType<typeof mixer> | undefined
  let phase = -1,
    teeth = 0,
    width = 0,
    step = 0,
    walking = false,
    held = false,
    previousAge = 0
  let lastWater = -5,
    lastResize = -5,
    lastReply = -5,
    lastStep = -5,
    strained = false
  return {
    reset() {
      phase = -1
      lastStep = lastReply = lastWater = lastResize = -5
      walking = held = false
      strained = false
      output?.reset()
    },
    enable(value: boolean, f: Frame) {
      if (!output && value) {
        try {
          output = mixer(new AudioContext())
        } catch {
          return
        }
      }
      if (value) output?.scene(f)
      output?.enable(value)
    },
    update(f: Frame, reduced: boolean) {
      if (!output) return
      output.scene(f)
      const { g, b, s } = f,
        p = g.phase,
        t = g.clock
      const pan = (x: number) => (x / s.w - 0.5) * 1.2
      const hatch = pan(b.x),
        socket = pan(s.dock - s.unit)
      const friend = () => {
        if (p !== Phase.Home) return pan(companion(f, t).x)
        const w = hullSpan(f),
          u = Math.min(s.unit, b.h * 0.36, w * 0.33)
        return pan(b.x + bracketAt(w, Math.min(u / 418, (b.h * 0.41) / 704)))
      }
      if (phase !== p) {
        // In reduced motion the result is already in view. Give it one
        // immediate sound, without playing the omitted movement later.
        if (reduced && phase >= 0 && p === Phase.BoardFloat) output.hit('shutter', 0.096, hatch)
        else if (reduced && phase >= 0 && p === Phase.HookCable)
          output.hit('engine', 0.11, pan(b.x + b.w * 0.58))
        else if (reduced && phase >= 0 && p === Phase.LaunchPier)
          output.hit('brake', 0.225, hatch, 1.15)
        else if (reduced && phase >= 0 && p === Phase.LowerFloat)
          output.hit('trolley', 0.12, friend(), 0.82)
        else if (p === Phase.UpperDeck && phase === Phase.PowerFork)
          output.hit('shutter', 0.144, socket)
        else if (p === Phase.ReleaseDeck && phase === Phase.WindWinch)
          output.hit('catch', 0.198, socket)
        else if (phase >= 0 && !held && p !== Phase.Home) output.hit('latch', 0.182, hatch)
        phase = p
        previousAge = 0
        teeth = g.teeth
        width = b.w
        walking = held = false
        strained = false
      }
      // The same simulation clock owns the grip, motor and roof jaws. A
      // restored checkpoint has no arrival and cannot replay an old cue.
      const passed = (when: number) => previousAge < when && g.age >= when
      if (g.arrived && !reduced) {
        if (p === Phase.PowerFork) {
          if (passed(0.33)) output.hit('contact', 0.134, hatch, 0.69)
          if (passed(1.01)) output.hit('trolley', 0.185, friend(), 0.9)
        }
        if (p === Phase.LowerFloat) {
          if (passed(0.37)) output.hit('brake', 0.135, friend(), 0.71)
          if (passed(0.64)) output.hit('trolley', 0.117, friend(), 0.82)
        }
        const ship = pan(b.x + hullSpan(f) * 0.58)
        if (p === Phase.BoardFloat) {
          if (passed(takeCell)) output.hit('contact', 0.22, socket)
          if (passed(loadTrip)) output.hit('catch', 0.135, hatch)
          if (passed(1.13)) output.hit('trolley', 0.135, friend(), 1.34)
          if (passed(cargoSwitch)) output.hit('latch', 0.19, friend(), 1.26)
          if (passed(cargoDescent)) output.hit('shutter', 0.084, hatch)
        }
        if (p === Phase.LiftTraveler && passed(0.25) && plunger(f) > 0 && t - lastWater > 1.7)
          output.hit('brake', 0.064, pan(b.x + b.w), 1.45)
        if (p === Phase.HookCable) {
          if (passed(seatCell)) output.hit('contact', 0.28, ship)
          if (passed(ignition - 0.12)) output.hit('engine', 0.116, ship)
          if (passed(loadTension - 0.06)) output.hit('brake', 0.27, ship, 0.87)
          if (passed(2.82)) output.hit('trolley', 0.165, friend(), 1.06)
          if (passed(brakeReady - 0.05)) output.hit('catch', 0.158, friend(), 0.89)
          if (passed(brakeReady + 0.33)) output.hit('latch', 0.11, socket, 1.24)
        }
        if (p === Phase.Home) {
          if (passed(catchAt)) output.hit('left', 0.065, ship, 1.19)
          if (passed(seatAt - 0.04)) output.hit('latch', 0.079, ship, 1.34)
          if (passed(3.19 + flightDelay)) output.hit('latch', 0.041, ship, 0.78)
          if (passed(2.48 + flightDelay)) output.hit('away', 0.094, ship)
        }
        if (p === Phase.LaunchPier) {
          if (passed(tripLever)) output.hit('catch', 0.18, socket)
          if (passed(tripLever + 0.12)) output.hit('brake', 0.257, ship, 1.15)
          if (passed(tripLever + 0.43)) output.hit('shutter', 0.106, ship)
        }
      }
      // Only these two voices share the rhythm. Tie the sound and the
      // direction of each note to the lamp or glove at that instant.
      if (
        !g.travel &&
        ((!reduced && g.arrived) ||
          p === Phase.FirstContact ||
          g.returnedAt !== null ||
          p === Phase.Home)
      ) {
        const now = voiceTime(g)
        const said = (at: number) => now - (g.age - previousAge) < at && now >= at
        const start = reduced && p === Phase.Home ? 0.1 : replyAt(g),
          call = wristAt(g)
        for (let i = 0; i < 2; i++) {
          if (call >= 0 && said(call + beat * i))
            output.hit(
              'signal',
              0.085,
              p === Phase.FirstContact ? socket : pan(b.x + hullSpan(f) * 0.58 - s.unit * 0.3),
              i ? 1.07 : 1,
            )
          if (start >= 0 && said(start + beat * i)) {
            const rate =
              g.returnedAt !== null
                ? 0.79
                : p === Phase.BoardFloat
                  ? 1.21
                  : p === Phase.Home
                    ? 1.06
                    : 1
            output.hit('answer', p === Phase.Home ? 0.069 : 0.09, friend(), rate * (i ? 1.146 : 1))
            lastReply = t
          }
        }
      }
      if (p === Phase.WindWinch && !strained && g.pull > 0.041) {
        output.hit('strain', 0.446, friend())
        strained = true
      }
      previousAge = g.age
      if (p === Phase.Home) return
      if (g.hold > 0.11 && !held) {
        held = true
        if (t - lastReply > 0.38) output.hit('latch', 0.182, hatch)
      } else if (!g.hold) held = false
      if (p === Phase.WindWinch && g.teeth !== teeth) {
        teeth = g.teeth
        output.hit('catch', 0.198, socket)
      }
      if (water(p) && Math.abs(width - b.w) > 0.035 * s.unit) {
        // A slow sweep of the native border is still a single stroke.
        // Let the first splash fade before another gesture can restart it.
        if (t - lastResize > 0.48 && t - lastWater > 1.7) {
          const drain = b.w > width
          output.hit(drain ? 'drain' : 'pump', drain ? 0.193 : 0.225, pan(b.x + b.w * 0.62))
          lastWater = t
        }
        lastResize = t
        width = b.w
      }
      const walk =
        (g.travel > 0 && p !== Phase.CollectLamp) || (p === Phase.HookCable && arrival(g) < 1.05)
      if (walk) {
        const mark = Math.floor((2 * distance(f)) / strideLength)
        if (walking && mark !== step && t - lastStep > 0.15) {
          const left = mark % 2 === 0
          const at = g.travel
            ? crossingPosition(f).x
            : b.x + hullSpan(f) * 0.34 + distance(f) * s.unit
          output.hit(left ? 'left' : 'right', left ? 0.165 : 0.124, pan(at))
          lastStep = t
        }
        step = mark
      }
      walking = walk
    },
  }
}
