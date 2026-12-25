import { clamp, ease, mix, type Frame } from './world.ts'

// The last lift ends at glove height. The passenger makes two very short
// hops, with the astronaut actually carrying them across the sill in between.
// Coordinates are local to the hull. Keep the same contacts at every size.
export const catchAt = 0.76,
  seatAt = 2.66,
  flightDelay = 0.99

// As the glass closes, pull back to see the entire airframe. From here
// on the popup is just another view of the sky. The nose can be outside
// the browser while the pilot and exhaust are still framed by it.
export const liftOff = 3.05 + flightDelay
export const lastFrame = 7.62 + flightDelay
export function trajectory(
  { b, s, g }: Frame,
  width: number,
  deck: number,
  u: number,
  reduce = false,
) {
  const age = reduce ? 3.89 : g.age
  const k = Math.min(u / 418, (b.h * 0.41) / 704)
  const frame = reduce ? 1 : ease((age - 2.83) / 1.19)
  const fit = Math.min(1, (width * 0.91) / (1683 * k))
  const cx = mix(width * 0.58, width * 0.5 - (1683 / 2 - 425) * k * fit, frame)
  const take = reduce ? 0 : ease((age - liftOff) / 3.7)
  const recede = reduce ? 0 : ease((age - liftOff - 0.07) / 3.3)
  const magnification = mix(mix(1, fit, frame), 0.066, recede)
  // Bank out through the side of the window where there is sky to
  // spare. A straight climb hides the faces behind the browser title bar.
  const room = clamp((s.w - b.x - b.w) / (width * 0.83))
  const arc = Math.sin(Math.PI * take)
  const x = mix(b.x + cx, s.w * 0.71, take) + Math.min(width * 0.52, s.w * 0.165) * room * arc
  const y = mix(b.y + deck, s.h * 0.25, take) + s.h * mix(-0.075, 0.119, room) * arc
  return { x, y, magnification, recede }
}

// Center of the felt pad in the original hull painting.
export const bracketAt = (w: number, scale: number) => w * 0.58 + 431 * scale

export function boardPassenger(
  age: number,
  w: number,
  deck: number,
  u: number,
  scale: number,
  bracket: number,
) {
  const offer = ease((age - 0.08) / 0.36)
  const hop = ease((age - 0.22) / (catchAt - 0.22))
  const settle = ease((age - catchAt) / 0.24)
  const close = ease((age - 0.88) / 0.41) * (1 - ease((age - 1.56) / 0.41))
  const turn = ease((age - 1.68) / 0.46)
  const inside = ease((age - 1.97) / 0.69)
  const leap = ease((age - 2.23) / (seatAt - 2.23))
  const bounce = ease((age - seatAt) / 0.32)
  const size = mix(u, Math.min(u * 0.92, 444 * scale), inside)
  const x = w * 0.58 + 122 * scale * inside,
    y = deck - 6 * scale * inside
  const dx = (turn * 2 - 1) * (0.365 + 0.054 * close)
  const dy = -0.342 - 0.088 * close + 0.041 * Math.sin(Math.PI * settle)
  const grip = {
    x: dx,
    y: dy,
    amount: offer * (1 - ease((age - 2.26) / 0.38)),
    cell: false,
    passenger: true,
  }
  const lampX = mix(mix(w * 0.34, x + dx * size, hop), bracket, leap)
  const lampY =
    mix(mix(deck, y + dy * size, hop), deck - 0.347 * u, leap) -
    u *
      (0.154 * Math.sin(hop * Math.PI) +
        0.081 * Math.sin(leap * Math.PI) +
        0.024 * Math.sin(bounce * Math.PI))
  const lampSize = u * mix(1, 0.848, hop)
  return {
    x,
    y,
    size,
    grip,
    hop,
    close,
    turn,
    inside,
    settle,
    leap,
    bounce,
    lampX,
    lampY,
    lampSize,
  }
}
