import { type Frame, ease } from './world'
import { Pen } from './ink'

// Crystals soften the outline of the gauntlet. Keep this little piece of
// glass on the moving vessel even while the station behind it slides by.
let frost: HTMLCanvasElement | undefined
function print() {
  if (frost) return frost
  const img = document.createElement('canvas')
  img.width = img.height = 192
  // Rasterize the rotated print once. Compiling a new compositing
  // path during the first live overlap can stall both windows.
  const d = new Pen(img, { willReadFrequently: true }),
    c = d.c
  c.translate(96, 99)
  c.rotate(0.18)
  c.lineCap = c.lineJoin = 'round'
  const fog = c.createRadialGradient(0, 0, 3, 0, 0, 86)
  fog.addColorStop(0, '#c4f4ffd0')
  fog.addColorStop(0.5, '#a1deff7a')
  fog.addColorStop(1, '#b3ebff00')
  d.box(-90, -90, 180, 180, fog)
  function pads(col: string, edge: number) {
    d.oval(0, 7, 19 + edge, 17 + edge, col)
    d.line([-11, 2, -25, -12, -27, -15], col, 8 + 2 * edge)
    for (const [x, y] of [
      [-15, -28],
      [-4, -36],
      [8, -33],
      [18, -24],
    ]) {
      d.line([x * 0.78, -9, x, y], col, 7 + 2 * edge)
    }
    d.line([-10, 28, 9, 28], col, 4 + edge)
  }
  pads('#c6fcffb9', 2.9)
  // The warm pads clear a dark negative in the fine mist.
  c.globalCompositeOperation = 'destination-out'
  pads('#0008', 0)
  c.globalCompositeOperation = 'source-over'
  d.line([-11, 20, -5, 23, 6, 23, 13, 19], '#e6fdffbc', 2.2)
  d.line([-26, -11, -23, -7, -19, -4], '#f5ffffaa', 2.4)
  for (let i = 1; i < 470; i++) {
    const a = i * 2.39996,
      l = ((i * 0.754878) % 1) ** 0.62 * 80
    const x = Math.sin(a) * l,
      y = Math.cos(a) * l
    c.globalAlpha = (1 - ease((l - 37) / 44)) * (0.16 + ((i * 0.417) % 1) * 0.64)
    d.oval(x, y, 0.55 + (i % 4) * 0.29, 0.6 + (i % 3) * 0.46, i % 4 ? '#e2faff' : '#4985a2')
  }
  c.globalAlpha = 1
  frost = img
  return img
}
export function condensation(d: Pen, { g, s }: Frame, reduce: boolean) {
  const mark = g.imprint
  if (!mark) return
  const age = g.clock - mark.at
  if (age > 7.8) return
  const u = s.unit,
    c = d.c
  const fade = reduce ? 0.39 : (0.1 + 0.68 * ease(age / 0.26)) * (1 - ease((age - 3.2) / 4.6))
  const width = u * 0.72
  c.save()
  c.translate(mark.x * u, mark.y * u)
  c.globalAlpha *= fade
  c.drawImage(print(), -width * 0.5, -width * 0.5, width, width)
  c.restore()
}
