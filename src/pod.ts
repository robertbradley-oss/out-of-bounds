import { Pen, night } from './ink'
import { hull, ready } from './vista'
import { hullSpan } from './rescue'
import { ease, type Frame } from './world'
import { traveler } from './traveler'
import { lamp } from './lamp'
import { reply, doubleFlash } from './companion'
import { acting } from './acting'
import { boardPassenger, bracketAt, flightDelay, trajectory, liftOff } from './boarding'
import { socketPanel, drive } from './equipment'

export function interior(d: Pen, w: number, y: number, u: number, clearance = y) {
  const scale = Math.min(u / 418, clearance / 704)
  if (ready(hull)) {
    d.c.drawImage(
      hull,
      w * 0.58 - 425 * scale,
      y - 692 * scale,
      hull.naturalWidth * scale,
      hull.naturalHeight * scale,
    )
  } else {
    d.box(w * 0.55, y - u * 1.21, w * 0.5, u * 1.21, '#ad6838', 0.13 * u)
    d.box(w * 0.58, y - u * 1.16, w * 0.28, u * 1.16, '#eead59', 0.06 * u)
  }
  d.glow(w * 0.58 + 180 * scale, y - 408 * scale, 373 * scale, '#ff9325', 0.27)
  const at = bracketAt(w, scale)
  // A felt-lined saddle with room for two small brass boots. It stays
  // in sight beside the pilot, through the whole rescue.
  const c = d.c
  c.save()
  c.translate(at, y - u * 0.346)
  c.scale(0.01 * u, 0.01 * u)
  d.box(-15, 1, 31, 6, night, 1.5)
  d.box(-14, 2, 28, 3, '#9c6742')
  d.box(-12, 0, 24, 2, '#ffd390')
  for (const side of [-1, 1]) {
    const x = side * 14
    d.box(x - 2.8, -6, 5.4, 13, night, 1.6)
    d.box(x - 1.6, -5, 3.1, 9, '#c5884d', 1)
    d.oval(x, 2, 1.34, 1.34, '#fee2ab')
    d.box(x - 1.4, -5, 2, 2, '#ffe7bb')
    d.line([side * 4, 0, side * 9, 0], '#61422a', 1.85)
  }
  c.restore()
  return at
}

// Paint the fixed glass and rim in hull coordinates, once in each window.
// Revealing a slice of the pane keeps clipping out of the moving scene.
let pane: HTMLCanvasElement | undefined
function canopyGlass() {
  if (pane) return pane
  pane = document.createElement('canvas')
  pane.width = 858
  pane.height = 624
  const d = new Pen(pane, { willReadFrequently: true })
  const c = d.c
  c.translate(-158, -139)
  c.lineJoin = c.lineCap = 'round'
  const glass = new Path2D()
  glass.moveTo(277, 178)
  glass.lineTo(868, 178)
  glass.quadraticCurveTo(967, 179, 967, 264)
  glass.lineTo(967, 631)
  glass.quadraticCurveTo(967, 706, 896, 706)
  glass.lineTo(257, 706)
  glass.quadraticCurveTo(204, 700, 210, 617)
  glass.lineTo(237, 241)
  glass.quadraticCurveTo(242, 193, 277, 178)
  glass.closePath()
  c.fillStyle = d.grad(
    277,
    180,
    272,
    535,
    '#96c6d37c',
    '#4568813d',
    '#0d232727',
    '#1a28393f',
    '#0a182985',
  )
  c.fill(glass)
  c.save()
  c.clip(glass)
  d.poly([241, 173, 387, 173, 201, 463, 198, 343], '#b6deee66')
  d.poly([420, 173, 460, 173, 217, 542, 219, 489], '#dffbff44')
  d.poly([768, 694, 974, 396, 976, 438, 795, 699], '#c2f1fc2e')
  c.restore()
  for (const [color, width] of [
    ['#141b25', 57],
    ['#78533d', 39],
    ['#d8ae7b', 24],
    ['#5f6b6a', 13],
  ] as const) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(glass)
  }
  d.line([234, 262, 217, 519], '#c2e7f7', 7)
  d.line([292, 177, 735, 177], '#fff0b7', 6)
  d.line([314, 201, 707, 201], '#ffcf7a', 6)
  d.line([276, 218, 263, 241, 260, 330], '#d8faff9c', 11)
  return pane
}

// The pilots are still visible when the airlock seals. Coordinates here
// follow the bevels on the painted hull, including its bronze sill.
function canopy(d: Pen, door: number, deck: number, scale: number, shut: number, age: number) {
  if (!shut) return
  const c = d.c
  c.save()
  c.translate(door - 425 * scale, deck - 692 * scale)
  c.scale(scale, scale)
  const lip = 166 + shut * 541
  const height = lip - 120
  c.imageSmoothingQuality = 'medium'
  c.drawImage(canopyGlass(), 0, 0, 858, height, 158, 139, 858, height)
  // A moving reflection follows the door down. Keep it inside the bevels.
  const streak = 468 + age * 26
  const end = Math.min(lip, 672)
  if (end > 216) {
    const shift = (end - 216) * 0.56
    d.poly(
      [streak, 216, streak + 179, 216, streak + 179 - shift, end, streak - shift, end],
      '#e6fcff12',
    )
  }
  const band = [231, lip, 930, lip]
  d.line(band, night, 44)
  d.line(band, '#8a5c42', 30)
  d.line([241, lip - 7, 941, lip - 7], '#fbd393', 8)
  for (const at of [276, 899]) {
    d.box(at - 34, lip - 19, 68, 35, night, 9)
    d.box(at - 23, lip - 10, 46, 15, shut > 0.98 ? '#acffed' : '#ffae56', 4)
  }
  c.restore()
}

// The cargo lift sinks out of view. Keep the hull at its previous scale
// while making space above the traveler for the little lamp's arc.
export function departureDeck(height: number, age: number) {
  return height * (0.41 + 0.176 * ease(age / 0.64))
}

// Windows fades the last contents of a closed popup. Wait until the
// cabin has left it to avoid a second, motionless ghost of the ship.
export function clearOfGlass(f: Frame, viewport = f.b) {
  const { b, s, g } = f
  if (g.age < liftOff + 1.78) return false
  const w = hullSpan(f),
    u = Math.min(s.unit, b.h * 0.36, w * 0.33)
  const { x, y, magnification: k } = trajectory(f, w, departureDeck(b.h, g.age), u)
  return (
    x - u * k * 1.1 > viewport.x + viewport.w ||
    y + u * k * 1.2 < viewport.y ||
    g.age > liftOff + 3.18
  )
}

// Keep the landing point and the bracket in the pod's local space.
export function departure(d: Pen, f: Frame, t: number, reduce: boolean, room: boolean) {
  const { s, b, g } = f,
    c = d.c,
    { h } = b,
    w = hullSpan(f),
    u = Math.min(s.unit, h * 0.36, w * 0.33)
  const age = reduce ? 3.89 : g.age
  const flight = age - flightDelay
  const deck = departureDeck(h, age),
    door = w * 0.58
  const { x, y, magnification, recede } = trajectory(f, w, deck, u, reduce)
  const flame = reduce ? 0 : ease((flight - 2.37) / 0.92)
  c.save()
  c.translate(x - (room ? b.x : 0), y - (room ? b.y : 0))
  c.scale(magnification, magnification)
  c.translate(-door, -deck)
  const bracket = interior(d, w, deck, u, h * 0.41)
  socketPanel(d, g, door, deck, u, t)
  const scale = Math.min(u / 418, (h * 0.41) / 704)
  // The pilot jets shorten as the main engines take over.
  drive(d, g, door, deck, u, scale, t, 1 - flame)
  if (flame) {
    for (const nozzle of [443, 1310]) {
      const at = door + (nozzle - 425) * scale
      const base = deck + 130 * scale
      const length = (0.7 + 1.9 * recede + 0.09 * Math.sin(53 * age + nozzle)) * u * flame
      d.glow(at, base, u * 0.43, '#ff8f34', flame * 0.92)
      d.poly(
        [
          at - u * 0.06,
          base,
          at + u * 0.06,
          base,
          at + u * 0.105,
          base + length * 0.32,
          at + u * 0.049,
          base + length,
          at - u * 0.047,
          base + length,
          at - u * 0.098,
          base + length * 0.32,
        ],
        d.grad(at, base, 0, length, '#fff7cc', '#ffb449d0', '#fb683200'),
      )
      d.glow(at, base + length * 0.24, u * 0.58, '#fc6223', 0.3 * flame)
      const width = u * 0.081
      d.poly(
        [
          at - width * 0.7,
          base,
          at + width * 0.7,
          base,
          at + width * 0.48,
          base + length * 0.29,
          at,
          base + length * 0.86,
          at - width * 0.49,
          base + length * 0.32,
        ],
        d.grad(at, base, 0, length * 0.8, '#ffffff', '#fff3c9ee', '#ffb25d00'),
      )
      for (let j = 1; j < 5; j++) {
        const f = (age * (1.87 + 0.28 * j) + j * 0.61) % 1
        const offset = (j - 2.5) * width * 0.58
        d.glow(
          at + offset,
          base + length * f,
          width * (1.22 + f * 1.43),
          '#ffa351',
          0.31 * flame * (1 - f),
        )
      }
    }
  }
  const act = acting(f, t, reduce)
  const {
    x: px,
    y: py,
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
  } = boardPassenger(age, w, deck, u, scale, bracket)
  act.face = turn * 2 - 1
  act.look = ease((age - 1.56) / 0.39) * 2 - 1
  act.gaze = 0.54 - 0.21 * hop - 0.14 * close + 0.09 * Math.sin(Math.PI * settle) - 0.15 * leap
  act.crouch = reduce ? 0 : 0.13 + 0.61 * (1 - inside) + 0.19 * Math.sin(Math.PI * settle)
  act.light = 1
  act.wave = reduce ? 0 : ease((age - 2.77) / 0.45) * (1 - ease((age - 3.55) / 0.43))
  act.reach = 0.98 - 0.66 * bounce
  act.walk = reduce ? 0 : Math.sin(inside * Math.PI) * 0.6
  act.stride = inside * 0.5
  act.lean = reduce ? 0 : 0.145 * (1 - hop) + 0.054 * close + 0.05 * inside
  if (grip.amount > 0) act.grip = grip
  const passenger = () => {
    lamp(d, lampX, lampY, lampSize, t, {
      stride: 0,
      flash: reply(g, t),
      look: 1 - turn * 2,
      recoil: Math.sin(settle * Math.PI) + Math.sin(bounce * Math.PI),
      rest: close,
      legs: 1,
      tilt: -0.21 + 0.16 * hop - 0.19 * close + 0.23 * Math.sin(leap * Math.PI),
    })
    d.glow(lampX, lampY - u * 0.24, u * 0.58, '#ff9f30', 0.1 + 0.17 * reply(g, t))
  }
  traveler(d, px, py, size, act, passenger)
  canopy(d, door, deck, scale, reduce ? 1 : ease((flight - 2.09) / 0.73), age)
  if (inside > 0)
    d.glow(lampX, lampY - u * 0.213, u * 0.28, '#ffbf4e', inside * (0.28 + 0.16 * reply(g, t)))
  c.restore()
  if (!room && recede > 0.36) {
    d.glow(x, y, u * 0.6, '#ffad52', recede * 0.63)
    d.glow(x, y, u * 0.18, '#fff6ba', recede * 0.74)
  }
}

// Keep the road on the valley floor below the horizon. A few lights,
// then the dome and the twin pulse seen again through the last window.
export function valley(d: Pen, f: Frame) {
  const { s, g } = f,
    { w, h } = s,
    c = d.c
  const u = Math.min(s.unit, w * 0.109)
  const road = ease((g.age - flightDelay - 3.15) / 2.38)
  if (!road) return
  c.save()
  const x0 = w * 0.722,
    y0 = h * 0.896
  for (let i = 0; i < 52; i++) {
    const r = (i + 0.29 * Math.sin(i * 3)) / 52
    if (r > road || i % 9 === 4) continue
    const x = w * (0.233 + 0.489 * r)
    const y =
      y0 +
      h *
        ((1 - r) * 0.034 +
          Math.sin(r * 12) * 0.011 +
          Math.sin(r * 27) * 0.0035 +
          (Math.sin(i * 2.6) + 1) * 0.002)
    const size = Math.max(0.73, u * (0.009 + 0.006 * (0.5 + 0.5 * Math.cos(i * 4))))
    const power = ease((road - r) * 23)
    d.glow(x, y, size * 4, '#ff9a39', power * 0.31)
    d.glow(x, y, size * 1.7, '#ffbc69', power * 0.64)
    c.globalAlpha = 0.93 * power
    d.oval(x, y, size, size * 0.73, i % 4 ? '#ffe5ac' : '#fffbd7')
    c.globalAlpha = 1
  }
  const lights = ease((g.age - flightDelay - 4.8) / 0.91)
  c.translate(x0, y0)
  c.scale(u / 100, u / 100)
  c.globalAlpha = lights * 0.85
  d.oval(0, 2, 89, 3.4, '#30415799')
  d.glow(0, -4, 69, '#ff9b46', 0.105)
  c.save()
  c.scale(1, 0.16)
  d.glow(0, 8, 123, '#ffb555', 0.46)
  c.restore()
  for (let i = 0; i < 21; i++) {
    const x = i * 7.3 - 73 + Math.cos(i * 6.98) * 4.8
    const high = 2 + Math.sin(i * 7) ** 2 * 6 + ([5, 7, 16].includes(i) ? 10 : 0)
    d.box(x - 1.7, -high, 4, high, '#40515b')
    d.line([x - 1.1, -high, x + 2, -high], '#ffd18c', 1.2)
    d.glow(x, -high, 7, '#ffb24d', 0.34)
    d.box(x + 3, -3, 1.5, 2, '#fff0bc')
    if (high > 11) d.line([x, -high, x, -high - 8], '#f4d28e', 1.32)
  }
  d.box(-17, -13, 34, 13, '#6b6b66')
  d.oval(0, -12, 14, 10.4, '#de9c52')
  d.oval(-0.5, -13, 12.5, 9, '#ffe4a4')
  for (const side of [-1, 1]) {
    d.line([0, -22, 5 * side, -19, 7 * side, -14, 7 * side, -9], '#82572e9c', 1.35)
    d.line([0, -22, 5 * side, -19], '#fff8ce', 0.9)
  }
  d.box(-23, -9, 46, 10, '#4e5152')
  d.line([-20, -8, 20, -8], '#ffdb92', 2.4)
  for (let x = -15; x < 18; x += 5) d.box(x, -5, 2, 4, '#ffe49a')
  d.line([0, -19, 0, -39], '#eac999', 2)
  d.glow(0, -9, 27, '#ffb556', 0.45)
  const signal = doubleFlash(g.age - flightDelay - 5.42)
  d.glow(0, -39, 13 + 19 * signal, '#ffc359', 0.39 + 0.49 * signal)
  d.line([-24 * signal, -39, 24 * signal, -39], '#fffbd6', 1.5)
  d.oval(0, -39, 2.2, 2.2, '#fff5cc')
  c.restore()
}

export function answer(d: Pen, f: Frame) {
  const { s, g } = f,
    c = d.c
  c.save()
  c.globalAlpha = ease((g.age - flightDelay - 6.62) / 0.94)
  d.box(0, 0, s.w, s.h, '#05121e')
  c.restore()
}
