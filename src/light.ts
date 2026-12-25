import { Pen, pulse } from './ink'
import { cargo, hullSpan, tripLever } from './rescue'
import { Phase, loadTension, clamp, ease, geometry, mix, readyAt, type Frame } from './world'

// Light comes from the open door, not the browser edge. Both views project
// the same cone, so even ice motes in the light continue through the border.
export function warmth(f: Frame) {
  const { dx, dy, float } = geometry(f),
    u = f.s.unit
  if (float || f.g.phase === Phase.WindWinch) return 0
  return ease(1 - Math.hypot(dx * 0.57, dy) / (u * 3.2)) * ease(1 + dx / u)
}

// The penumbra is static in lamp space. Rasterize it once per window.
// Only the beam's length, direction, intensity and dust change with a move.
function makeCone() {
  const el = document.createElement('canvas')
  el.width = 768
  el.height = 320
  const c = el.getContext('2d')!
  const data = c.createImageData(el.width, el.height)
  // Compute the opacity before rounding to byte channels. Stacking many
  // faint additive polygons produces colored steps in some rasterizers.
  const rays = [-0.48, -0.16, 0.083, 0.32, 0.57]
  const widths = [0.09, 0.26, 0.067, 0.157, 0.12]
  const profile = new Float32Array(1024)
  for (let i = 0; i < profile.length; i++) {
    const v = (2 * i) / (profile.length - 1) - 1
    let value = 0.8 * Math.exp(-3.3 * v * v)
    for (let j = 0; j < rays.length; j++) {
      const d = (v - rays[j]) / widths[j]
      value += (j % 2 ? 0.19 : 0.117) * Math.exp(-3 * d * d)
    }
    profile[i] = value * ease((1 - Math.abs(v)) / 0.27)
  }
  for (let x = 0; x < el.width; x++) {
    const r = 1 - x / el.width
    const half = el.height * (0.068 + 0.432 * r)
    const alpha = 129 * ease((1 - r) / 0.86) * (1 - 0.18 * r)
    for (let y = 0; y < el.height; y++) {
      const at = (x + el.width * y) * 4
      const v = (y - el.height * 0.51) / half
      if (Math.abs(v) >= 1) continue
      data.data[at] = 255
      data.data[at + 1] = 184 - 35 * r
      data.data[at + 2] = 82 - 18 * r
      data.data[at + 3] = profile[Math.round((v + 1) * 511.5)] * alpha
    }
  }
  c.putImageData(data, 0, 0)
  return el
}
let cone: HTMLCanvasElement | undefined
export function beam(d: Pen, f: Frame, t: number, room = false) {
  const { b, s, g } = f,
    { y, x, dx, float } = geometry(f)
  const c = d.c,
    u = s.unit
  if (float || g.phase === Phase.WindWinch || g.phase === Phase.Home || dx < -u) return
  const deck = deckHeight(f, !t),
    cy = b.y + deck
  const light = warmth(f)
  const signal = pulse(t - 1.46)
  const originX = b.x + hullSpan(f) * 0.62,
    originY = cy - Math.min(u * 0.87, deck * 0.56)
  const fall = mix(b.x - u * 0.47, x - u * 2.42, Math.sqrt(light))
  const aimY = mix(cy - u * 0.45, y - u * 0.48, light)
  const length = Math.max(u, originX - fall)
  c.save()
  if (room) c.translate(-b.x, -b.y)
  c.translate(originX, originY)
  c.rotate(-Math.atan2(aimY - originY, length))
  c.globalCompositeOperation = 'lighter'
  cone ??= makeCone()
  const reflection = g.phase === Phase.FirstContact ? 0.24 + 0.76 * light : 1
  c.globalAlpha = (0.46 + 0.36 * light + 0.09 * signal) * reflection
  c.drawImage(cone, -length, -u * 1.28, length, u * 2.56)
  const answer = t && g.phase === Phase.FirstContact ? (t % 8) - 2.55 : 0
  // Two brief glints run outward through the same dust in both projections.
  for (const lag of [0, 0.69]) {
    const r = (answer - lag) / 1.47
    if (r <= 0 || r >= 1) continue
    c.save()
    c.translate(-length * r, 0)
    c.scale(1, 0.52)
    c.globalAlpha = Math.sin(Math.PI * r)
    d.glow(0, 0, u * 0.9, '#ffbd5e', 0.12 + 0.19 * light)
    c.restore()
  }
  for (let i = 1; i <= 39; i++) {
    const r = (i * 0.618 + t * 0.09 * (0.3 + (i % 5) / 5)) % 1
    const yy = (0.5 - ((i * 0.739) % 1)) * (0.36 + 1.15 * r) * u + Math.sin(i + t) * 0.024 * u
    c.globalAlpha = (0.19 + 0.62 * light) * reflection * Math.sin(Math.PI * r)
    d.oval(-length * r, yy, Math.max(0.55, u * 0.007), Math.max(0.48, u * 0.006), '#ffca7d')
  }
  c.restore()
  if (!room && light > 0.02 && (!g.arrived || g.age >= readyAt(g))) {
    c.save()
    c.globalAlpha = light
    d.glow(x - u * 0.72, y - u * 0.45, u * 1.08, '#ff8d32', 0.23)
    c.translate(x - u * 0.72, y)
    c.scale(1, 0.11)
    d.glow(0, 0, u * 1.16, '#ff9c43', 0.65)
    c.restore()
  }
}

export function deckHeight({ g, b }: Frame, reduce: boolean) {
  const { h } = b,
    p = g.phase
  if (p === Phase.HookCable || p === Phase.LowerFloat || p === Phase.BoardFloat) {
    const lift = reduce ? Number(p !== Phase.HookCable) : cargo(g)
    const thrust =
      p === Phase.HookCable && !reduce && g.arrived
        ? ease((g.age - loadTension + 0.27) / 0.27) *
          (1 - ease((g.age - loadTension - 0.025) / 0.48))
        : 0
    return h * (mix(0.746, 0.41, lift) - 0.089 * thrust)
  }
  if (p === Phase.LaunchPier && !reduce && g.arrived)
    return (
      h *
      (0.746 +
        0.031 *
          Math.sin((g.age - tripLever) * 5.4) *
          ease((g.age - tripLever) / 0.12) *
          (1 - ease((g.age - tripLever - 0.43) / 0.92)))
    )
  return (
    h *
    ([Phase.LiftTraveler, Phase.CollectLamp, Phase.LiftLamp, Phase.Home].includes(p) ? 0.41 : 0.746)
  )
}

export function contact(d: Pen, f: Frame, t: number, room: boolean) {
  const { s, b, g } = f,
    { x, y, cy, near, dx, dy, loose } = geometry(f)
  const c = d.c,
    u = s.unit
  const locked = !g.broken && (near || (!!g.travel && loose))
  const engaged = locked ? 1 : clamp(1 - Math.hypot(dx, dy) / u / 2)
  const bright = locked ? '#bafff0' : '#ffdf9b'
  const side = room ? 1 : -1
  const px = room ? 0 : locked ? Math.min(x, b.x) : x,
    py = (room ? cy - b.y : y) - u * 0.18
  const r = 0.248 * u
  c.save()
  c.translate(px, py)
  c.scale(side, 1)
  c.globalAlpha = 0.53 + engaged * 0.47
  // When the gap is within reach, join the two half rings with rails.
  if (locked && !room && dx > 0) {
    for (const k of [-1, 1]) d.line([0, k * r, -dx, k * r + dy], bright, 1.6)
  }
  c.beginPath()
  c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2)
  c.strokeStyle = '#081621ba'
  c.lineWidth = 4
  c.stroke()
  c.lineWidth = locked ? 2.35 : 1.75
  c.strokeStyle = bright
  c.stroke()
  if (locked) {
    const settle = clamp(g.hold / 0.35)
    c.beginPath()
    c.arc(0, 0, r + u * 0.044, -Math.PI / 2, Math.PI * (settle - 0.5))
    c.lineWidth = 2
    c.stroke()
    if (!g.broken && g.travel > 0 && g.travel < 0.22 && t) {
      const k = g.travel / 0.22
      c.globalAlpha = 1 - k
      c.beginPath()
      c.arc(0, 0, r + ease(k) * u * 0.45, -Math.PI / 2, Math.PI / 2)
      c.stroke()
    }
  }
  c.restore()
}
