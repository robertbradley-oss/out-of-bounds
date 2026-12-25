export type Ink = string | CanvasGradient
export const night = '#061120'
export class Pen {
  c: CanvasRenderingContext2D
  constructor(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
    this.c = canvas.getContext('2d', {
      alpha: canvas.id !== 'sky' && canvas.id !== 'inside',
      ...options,
    })!
  }
  reset(w: number, h: number) {
    const d = Math.min(2, window.devicePixelRatio, Math.max(1, Math.sqrt(3700000 / (w * h))))
    const c = this.c,
      el = c.canvas
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
    }
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, w, h)
    c.lineCap = 'round'
    c.lineJoin = 'round'
  }
  box(x: number, y: number, w: number, h: number, fill: Ink, r = 0) {
    const c = this.c
    c.fillStyle = fill
    if (!r) c.fillRect(x, y, w, h)
    else {
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fill()
    }
  }
  oval(x: number, y: number, w: number, h: number, fill: Ink) {
    const c = this.c
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
  }
  line(ps: number[], color: Ink, width = 1) {
    const c = this.c
    c.beginPath()
    c.moveTo(ps[0], ps[1])
    for (let i = 2; i < ps.length; i += 2) c.lineTo(ps[i], ps[i + 1])
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  poly(ps: number[], color: Ink) {
    const c = this.c
    c.beginPath()
    c.moveTo(ps[0], ps[1])
    for (let i = 2; i < ps.length; i += 2) c.lineTo(ps[i], ps[i + 1])
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  grad(x: number, y: number, w: number, h: number, ...colors: string[]) {
    const g = this.c.createLinearGradient(x, y, x + w, y + h)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    return g
  }
  glow(x: number, y: number, r: number, col = '#ff922e', alpha = 0.5) {
    const c = this.c,
      g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col + '00')
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha *= alpha
    this.box(x - r, y - r, r * 2, r * 2, g)
    c.restore()
  }
}
export function pulse(t: number) {
  // Ordinary indicators breathe slowly. Only the two characters speak in pairs.
  return 0.5 - 0.5 * Math.cos(t * 1.91)
}
