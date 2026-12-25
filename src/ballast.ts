import { Pen, night, pulse } from './ink'
import { hull, ready, pier } from './vista'
import { hullSpan } from './rescue'
import { clamp, ease, mix, wellSpan, lowStop, type Frame } from './world'

// The platform is guided by the two uprights. Its height comes from volume.
// Only the free surface sloshes. The passenger cannot miss a latch on a wave.
export function pool(
  d: Pen,
  f: Frame,
  t: number,
  u: number,
  y: number,
  deck: number,
  open = 1,
  stroke = 0,
) {
  const c = d.c,
    { b, g } = f,
    { h } = b,
    w = b.w - stroke
  const slosh = t ? g.slosh : 0
  const level = y + u * 0.078
  if (level > h + u * 0.14) return
  const depth = Math.max(1, h - level)
  const flap = (j: number) =>
    Math.sin(j * 21 + t * 2.21) * 0.015 +
    Math.cos(j * 39 - t * 2.42) * 0.008 +
    slosh * 0.145 * Math.cos(j * Math.PI)
  const wave = (j: number) => level + u * flap(j)
  c.save()
  const rim: number[] = []
  for (let j = 0; j <= 72; j++) rim.push((w * j) / 72, wave(j / 72))
  // The wave itself is shallow and translucent. Begin the deeper water
  // below the lowest possible trough so the reflections stay submerged.
  const trough = level + u * (0.023 + 0.145 * Math.abs(slosh))
  d.poly([...rim, w, h + u, 0, h + u], '#41cadbc2')
  if (h > trough) {
    d.box(
      0,
      trough,
      w,
      h - trough,
      d.grad(0, trough, 0, h - trough, '#187b9a00', '#005e82bc', '#041626fd'),
    )
  }
  // The reflected doorway breaks into horizontal ripples. Sample the same
  // painted sill and keep its reflection directly under the real hatch.
  if (open > 0 && ready(hull)) {
    const scale = Math.min(u / 418, deck / 704)
    const start = hullSpan(f) * 0.58 - 425 * scale,
      edge = deck - 692 * scale
    const alpha = c.globalAlpha
    c.save()
    c.translate(0, 2 * level)
    c.scale(1, -1)
    for (let i = 0; i < 48; i++) {
      const r = i / 48,
        k = depth / 48
      const v = level - (i + 1) * k
      const dist =
        (Math.sin(i * 3.125 + t * 1.73) * 0.049 + Math.sin(i * 0.57 + t * 2) * 0.034) *
        (1 + Math.abs(slosh) * 4)
      c.globalAlpha = alpha * open * (0.36 + r * 0.06) * (1 - r) ** 1.1
      if (v + k < edge || v > edge + hull.naturalHeight * scale || 2 * level - (v + k) < trough)
        continue
      c.drawImage(
        hull,
        0,
        (v - edge) / scale,
        hull.naturalWidth,
        (k + 0.4) / scale,
        start + u * dist,
        v,
        hull.naturalWidth * scale,
        k + 0.4,
      )
    }
    c.restore()
  }
  for (let i = 1; i <= 18 + 18 * open; i++) {
    const a = (i * 0.618 + t * 0.007) % 1,
      bob = Math.sin(i + t * 1.75)
    const x = w * (0.65 + 0.238 * (a - 0.5)) + 0.056 * u * bob
    const r = ((i * 0.437) % 1) ** 1.63
    d.box(
      x,
      wave(x / w) + depth * r,
      u * (0.046 + 0.031 * bob),
      Math.max(0.76, 0.013 * u),
      i % 5 ? '#ffe6a985' : '#ffeecebf',
    )
  }
  for (let i = 1; i <= 6 + 11 * open; i++) {
    const x = ((i * 0.5324) % 1) * w,
      yy = h - ((i * 0.636 + t * (0.08 + (0.16 * (i % 3)) / 3)) % 1) * (h - wave(x / w))
    const r = ((i % 3) + 1) * 0.0048 * u
    d.oval(x + Math.sin(i + t * 2) * 3, yy, r, r, '#b2f5ff87')
  }
  for (let i = 0; i < 21; i++) {
    const x = (i * 0.87367 + t * 0.003) % 1
    const y = wave(x) + u * (0.025 + ((i * 0.81) % 1) ** 2 * 0.36)
    d.line([x * w, y, x * w + (0.04 + 0.13 * (i % 4)) * u, y + Math.sin(i + t)], '#b4fff042', 1)
  }
  c.restore()
  d.line(rim, '#4cc8d8a1', u * 0.04)
  d.line(rim, '#aefff9', Math.max(1, u * 0.011))
}

export function floatDeck(d: Pen, w: number, y: number, u: number) {
  const end = 0.54 * w,
    height = 0.151 * u
  d.box(0.007 * w, y, end * 0.986, height, night, 3)
  if (ready(pier)) d.c.drawImage(pier, 1380, 465, 598, 54, 0, y, end, height)
  const count = Math.max(3, Math.floor(end / (u * 0.43)))
  const step = end / (count + 0.46)
  for (let i = 0; i < count; i++) {
    const x = (i + 0.37) * step
    d.poly(
      [
        x,
        y + 0.12 * u,
        x + u * 0.054,
        y + 0.031 * u,
        x + step * 0.64,
        y + 0.031 * u,
        x + step * 0.64 - u * 0.054,
        y + 0.12 * u,
      ],
      '#e69335',
    )
    d.line([x + u * 0.058, y + 0.033 * u, x + step * 0.64, y + 0.033 * u], '#ffda96', 0.012 * u)
    d.oval(x + step * 0.745, y + 0.072 * u, 0.016 * u, 0.016 * u, '#b9c6c2')
  }
  d.box(0.021 * w, y + height, end * 0.91, 0.024 * u, '#162432a8', 2)
  d.line([0, y, end, y], '#ffda93', Math.max(1, u * 0.023))
}

// The safety arm belongs to the moving platform. It folds flush only
// at the lower stop, where the fixed pair of guide shoes meets the deck.
export function safetyArm(
  d: Pen,
  f: Frame,
  y: number,
  u: number,
  t: number,
  lift: number,
  opening: number,
) {
  const { b, g } = f
  const low = b.h * 0.79
  // Fold into the platform before it stows, and rise with it on deployment.
  const shut = g.travel ? 0 : ease((lift - lowStop) / 0.22) * ease((opening - 0.43) / 0.4)
  const seated = lift <= lowStop
  const c = d.c
  c.save()
  c.translate(0, low)
  c.scale(u / 100, u / 100)
  // A fixed rail and a foot resting on the tank floor. Its flat
  // pressure pad compresses as the striped arm folds into the float.
  const height = ((b.h - low) * 100) / u
  const reach = ((y - low) * 100) / u
  const spring = 17 - shut * 8
  d.box(0, reach + 6, 6, height - reach, night)
  d.box(1, reach + 7, 2.8, height - reach, '#597582')
  for (let i = -6; i > reach + 12; i -= 14) d.line([2, i, 5, i], '#c6e1df', 1.4)
  d.box(5, 18, 15, height - 18, '#0c2738')
  d.box(7, 18, 3.8, height - 18, '#4d6c78')
  d.poly([19, 26, 35, height, 19, height], '#132635')
  d.line([19, 26, 33, height], '#476475', 2)
  d.box(8, spring, 9, 22, '#8ea5a7')
  for (let i = 0; i < 4; i++) {
    const row = spring + 3 + (i * (24 - spring)) / 4
    d.line([6, row + 2, 18, row], night, 4.7)
    d.line([6, row + 1, 18, row - 1], '#c59353', 1.8)
  }
  d.box(2, 27, 20, 5, night)
  d.box(1, spring - 5, 23, 9, night, 1.3)
  d.box(3, spring - 4, 19, 3, seated ? '#96f3da' : '#cb925a')
  d.box(0, height - 6, 40, 6, night)
  c.restore()
  c.save()
  const pin = y + u * 0.072
  const foot = g.travel ? pin : mix(low + u * 0.072, pin, shut)
  if (foot > pin + 1) {
    d.line([0.115 * u, pin, 0.115 * u, foot], night, 0.091 * u)
    d.line([0.115 * u, pin, 0.115 * u, foot], '#b4d4d1', 0.043 * u)
  }
  c.translate(u * 0.115, pin)
  c.scale(u / 100, u / 100)
  c.rotate(-Math.PI * 0.5 * shut)
  d.box(-6, -7, 64, 14, night, 4)
  d.box(0, -6, 54, 12, '#58443d', 3)
  for (let j = 0; j < 3; j++) {
    const x = 8 + j * 12
    d.poly([x, -5, x + 7, -5, x + 2, 5, x - 5, 5], '#ffb94d')
  }
  d.box(43, -8, 14, 16, night, 3)
  d.box(46, -5, 8, 10, shut ? '#ff9c5b' : '#87b7bc', 2)
  if (shut) {
    d.line([50, -3, 50, 3], '#fff3cb', 3)
    d.glow(50, 0, 27, '#ff6b31', shut * (0.45 + 0.35 * pulse(t)))
  }
  d.oval(0, 0, 9, 9, night)
  d.oval(0, 0, 6, 6, '#a3a799')
  d.oval(0, 0, 3, 3, night)
  c.restore()
  c.save()
  c.translate(0.115 * u, foot)
  c.scale(u / 100, u / 100)
  d.oval(0, 0, 6, 6, night)
  d.oval(0, 0, 4, 4, seated ? '#baffeb' : '#ffdea4')
  if (seated) {
    d.line([-8, 0, 8, 0], '#baffeb', 2)
    d.glow(0, 0, 17, '#71ffdb', 0.4)
  }
  c.restore()
}

export function liftRails(
  d: Pen,
  f: Frame,
  y: number,
  deck: number,
  u: number,
  lift: number,
  open = 1,
) {
  const { h } = f.b,
    w = wellSpan(f),
    top = h * mix(0.795, 0.41, open),
    stroke = h * mix(0.092, 0.38, open)
  if (open) {
    d.c.save()
    d.c.globalAlpha *= ease(open * 1.4)
    d.box(w * 0.54, deck, f.b.w - w * 0.54, 0.13 * u, night)
    if (ready(pier))
      d.c.drawImage(pier, 1430, 464, 560, 52, w * 0.54, deck, f.b.w - w * 0.54, u * 0.116)
    d.line([w * 0.54, deck, f.b.w, deck], '#ffcf84', 2)
    d.c.restore()
  }
  const x = w * 0.34
  for (const offset of [-0.317, 0.317]) {
    const rail = x + u * offset,
      start = h * mix(0.784, 0.312, open)
    d.box(
      rail - 0.033 * u,
      start,
      0.066 * u,
      h - start,
      d.grad(rail - 0.033 * u, 0, 0.066 * u, 0, '#091824', '#5c7588', '#253849', '#0d2637'),
    )
    d.line([rail - u * 0.017, start, rail - u * 0.017, y], '#8ca3b3', 0.007 * u)
    d.box(rail - 0.048 * u, start, 0.096 * u, u * 0.099, night, 2)
    d.box(rail - 0.041 * u, start + 0.013 * u, 0.082 * u, u * 0.053, '#db9755', 1)
    d.box(rail - 0.057 * u, y - u * 0.048, 0.114 * u, u * 0.29, '#111e2a', 3)
    d.box(rail - 0.042 * u, y - u * 0.043, 0.084 * u, u * 0.254, '#79736c', 1)
    d.oval(rail, y + 0.17 * u, 0.023 * u, 0.023 * u, night)
  }
  // A sight glass on the dry side indicates the two attainable levels.
  // Leave a clear line of sight past the near engine when it fires.
  const rod = w * 0.673
  d.box(rod - u * 0.046, top, u * 0.097, stroke + u * 0.09, '#071928d8', 3)
  d.box(rod - u * 0.018, top + 0.032 * u, u * 0.038, stroke, '#486375')
  d.box(rod - u * 0.018, y + 0.032 * u, u * 0.038, stroke * lift, '#80edff')
  for (let i = 0; i < 7; i++) {
    if (open < 0.3 && i % 3) continue
    const yy = top + (stroke * i) / 6
    const lit = !(i % 6) && Math.abs(yy - y) < u * 0.14
    d.line(
      [rod + u * 0.065, yy, rod + (i % 3 ? 0.132 : 0.222) * u, yy],
      lit ? '#ffdf95' : '#acd2d6',
      1.6,
    )
  }
  d.box(rod - u * 0.057, y, 0.118 * u, 0.052 * u, '#ffcd7c', 1)
  floatDeck(d, w, y, u)
  if (open)
    d.glow(w * 0.53, deck, 0.35 * u, lift > 0.91 ? '#ffe27f' : '#67cef9', 0.39 + 0.28 * clamp(lift))
}

// The striped wall pushes a telescopic piston into the same water that
// supports the float. Fixed holes slide under the brass collar on the wall.
export function piston(d: Pen, f: Frame, u: number, open: number, stroke = 0) {
  const { h } = f.b,
    w = f.b.w - stroke
  const c = d.c,
    base = wellSpan(f) * 0.73
  const top = mix(0.797, 0.438, open) * h,
    bottom = 0.944 * h
  const x = w - 0.125 * u,
    y = bottom - 0.038 * u
  const dark = '#0b1a27'
  c.save()
  // The lower seam joins the fixed side and the moving wall. It stays
  // in view when the water is tucked under the walking deck.
  const seam = h - 0.032 * u
  d.box(0, seam, w, h - seam, night)
  d.line([0, seam, w, seam], '#74979e', Math.max(1, u * 0.012))
  c.globalAlpha *= 0.77 + 0.23 * open
  if (stroke > 0) {
    d.box(w - 1, top, stroke + 1, h - top, '#0a1729')
    for (const at of [top + 0.09 * u, h * 0.61, bottom - 0.09 * u]) {
      d.line([x, at, f.b.w, at], dark, u * 0.129)
      d.line([x, at, f.b.w, at], '#c5a775', u * 0.046)
    }
  }
  d.line([base, y, x, y], night, u * 0.083)
  d.line([base, y, x, y], '#617888', u * 0.047)
  d.line([base, y - u * 0.015, x, y - u * 0.015], '#c0dbdf', u * 0.009)
  for (let at = base; at < x - u * 0.12; at += 0.19 * u) d.oval(at, y, u * 0.012, u * 0.012, dark)
  d.box(base - 0.083 * u, y - 0.064 * u, 0.298 * u, 0.132 * u, dark, 0.023 * u)
  d.box(base - 0.056 * u, y - 0.045 * u, 0.247 * u, 0.079 * u, '#44566a', 0.016 * u)
  d.box(base - 0.038 * u, y - 0.036 * u, 0.19 * u, 0.014 * u, '#bac6c6')
  d.box(x - 0.063 * u, top - 0.032 * u, 0.19 * u, bottom - top + 0.068 * u, dark, 0.028 * u)
  d.box(
    x - 0.038 * u,
    top,
    0.153 * u,
    bottom - top,
    d.grad(x - 0.038 * u, 0, 0.15 * u, 0, '#edbc74', '#6c5b4a', '#151f2d'),
  )
  d.box(x + 0.007 * u, top, 0.025 * u, bottom - top, '#463d3a')
  for (const at of [top, y]) {
    d.box(x - 0.113 * u, at - u * 0.059, 0.227 * u, 0.123 * u, night, 0.026 * u)
    d.box(x - 0.096 * u, at - u * 0.042, 0.195 * u, 0.087 * u, '#8a6240', 0.013 * u)
    d.box(x - 0.096 * u, at - u * 0.043, 0.194 * u, 0.02 * u, '#ffd694')
    d.oval(x - 0.052 * u, at, 0.023 * u, 0.023 * u, night)
  }
  if (open > 0.6) {
    // A pair of horizontal channels slides into the wall. Keep both
    // below the passenger's sightline even on a narrow portrait cabin.
    const axle = h * 0.61,
      left = base - 0.02 * u
    for (const offset of [-0.048, 0.048]) {
      const line = [left, axle + offset * u, x, axle + offset * u]
      d.line(line, night, 0.044 * u)
      d.line(line, '#97acb1', 0.021 * u)
    }
    d.box(left - u * 0.047, axle - 0.117 * u, 0.095 * u, 0.234 * u, night, 0.019 * u)
    d.box(left - u * 0.03, axle - 0.097 * u, 0.064 * u, 0.188 * u, '#8b7154', 0.018 * u)
    d.oval(left, axle, 0.023 * u, 0.023 * u, '#f4c488')
  }
  if (open < 0.7) {
    for (let i = 0; i < 3; i++) {
      const z = top + u * (0.075 + i * 0.065)
      d.line([x - 0.01 * u, z + 0.038 * u, x + 0.061 * u, z], '#ffcc74', u * 0.033)
    }
  }
  c.restore()
}
