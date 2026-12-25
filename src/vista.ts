import { Pen, pulse } from './ink'
import { chapter, clamp, ease, Phase, arrival, cargoDescent, type Frame } from './world'

// Two clipped views of the same painting. All particles and light paths use
// station coordinates and the same clock, including inside a separate popup.
function load(name: string, priority: 'high' | 'low' = 'low') {
  const im = new Image()
  im.decoding = 'async'
  im.fetchPriority = priority
  im.src = import.meta.env.BASE_URL + name
  return im
}
export const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0
export const dusk = load('dusk.webp', 'high')
export const pier = load('pier.webp', 'high'),
  hull = load('cab.webp', 'high')
const paintings = [dusk]

// The title and the step study only need the pier, cabin and opening sky.
// Give the other scenes a head start once someone chooses to play.
export function warmScenes(station: boolean) {
  if (paintings.length > 1) return
  for (const file of ['relay.webp', 'reservoir.webp', 'line.webp', 'ice.png']) {
    paintings.push(load(file))
  }
  if (station) load('home.png')
}

function panorama(d: Pen, f: Frame, part: number, t: number, title: boolean, cropTop = false) {
  const { s, b } = f,
    { w, h } = s,
    c = d.c
  const art = ready(paintings[part]) ? paintings[part] : dusk
  if (!ready(art)) return
  const aspect = w / h,
    portrait = aspect < 1.1
  // Keep the planet, a strip of dark sky behind the helmet and the low
  // horizon in frame. Crop empty space on tall displays.
  const width = Math.max(h * (portrait ? 1.24 : 1.5), w) * 1.045,
    height = Math.max(h, Math.min(h * 1.18, width * 0.5625)) * 1.05
  const offset = title ? 0 : clamp((b.x - s.dock) / w, -0.35, 0.45)
  const x =
    -(width - w) * (portrait ? [0.43, 0.11, 0.64, 0.23, 0.31][part] : 0.36) +
    (t ? (Math.sin(t * 0.092) * 0.005 - offset * 0.019) * w : 0)
  const y = (h - height) * (part === 0 ? 0.78 : 0.44) + (t ? Math.cos(t * 0.11) * h * 0.004 : 0)
  if (cropTop && y < 0) {
    const cut = (-y / height) * art.naturalHeight
    c.drawImage(art, 0, cut, art.naturalWidth, art.naturalHeight - cut, x, 0, width, height + y)
  } else c.drawImage(art, x, y, width, height)
}
// The lower berth is under the ice. Track the same freight platform down
// past a lip of rock and back into the sky, using station coordinates even
// for the sliver of the background inside the ship window.
function shaft(d: Pen, f: Frame, t: number, outside: number, depth: number) {
  const c = d.c,
    { w, h } = f.s
  if (depth <= 0 || depth >= 1) {
    panorama(d, f, depth <= 0 ? outside : 2, t, false)
    return
  }
  const seam = h * (1.25 - depth * 1.5)
  // The lip travels beyond both edges. Stop each painting at the edge
  // of the viewport so that overscan never leaves a strip of bare canvas.
  if (seam > 0) {
    c.save()
    c.translate(0, Math.min(0, seam - h))
    panorama(d, f, outside, t, false)
    c.restore()
  }
  if (seam < h) {
    c.save()
    c.translate(0, Math.max(0, seam))
    panorama(d, f, 2, t, false, true)
    c.restore()
  }
  c.drawImage(rockLip(w, h), 0, seam - h * 0.25, w, h * 0.48)
}

// The lip is a single moving layer. Rasterize the translucent facets once
// so the first descent doesn't compile new GPU paths as the lift starts.
let rock: HTMLCanvasElement | undefined
function rockLip(w: number, h: number) {
  const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3700000 / (w * h)))
  const width = Math.round(w * scale),
    height = Math.round(h * 0.48 * scale)
  if (rock?.width === width && rock.height === height) return rock
  rock = document.createElement('canvas')
  rock.width = width
  rock.height = height
  const d = new Pen(rock, { willReadFrequently: true })
  d.c.setTransform(width / w, 0, 0, height / (h * 0.48), 0, (height * 0.25) / 0.48)
  d.box(
    0,
    -h * 0.25,
    w,
    h * 0.48,
    d.grad(
      0,
      -h * 0.25,
      0,
      h * 0.48,
      '#03122500',
      '#030e1bca',
      '#03101d',
      '#052336ad',
      '#092a3a00',
    ),
  )
  for (const side of [-1, 1]) {
    const ridge = [-1, 0]
    for (let n = 0; n <= 80; n++) {
      const k = n / 80
      const ice =
        0.027 * Math.sin(k * 16 + side * 2) +
        0.018 * Math.cos(k * 29) +
        0.009 * Math.sin(n * 2.6) +
        0.002 * Math.sin(n * 21)
      ridge.push(k * (w + 2) - 1, side * h * (0.071 + ice))
    }
    ridge.push(w + 1, 0)
    d.poly(
      ridge,
      d.grad(0, 0, 0, side * h * 0.111, '#030c18', '#061422', side === 1 ? '#14405a' : '#143247'),
    )
    for (let i = 2; i < ridge.length - 4; i += 2) {
      const [x, y, a, b] = ridge.slice(i, i + 4)
      d.line([x, y, a, b], side === 1 ? '#5bb7c84d' : '#9ac9e73d', 1.2)
      if ((b - y) * side < 0) d.poly([x, y, a, b, x + w * 0.05, y * 0.23], '#377a9a29')
    }
  }
  return rock
}

function weather(d: Pen, f: Frame, t: number, stage: number) {
  const { w, h, unit: u } = f.s,
    c = d.c
  const drift = stage === 3 ? 2.75 : 1
  c.save()
  // Fine, mostly still stars and a solitary, infrequent service satellite.
  if (stage !== 2) {
    for (let i = 1; i < 65; i++) {
      const x = ((i * 0.75487766) % 1) * w,
        y = ((i * 0.52771) % 1) ** 1.3 * h * 0.66
      if (stage === 0 && x < w * 0.55 && y < h * 0.46) continue
      const a = Math.sin(i * 37.5 + t * 0.9)
      c.globalAlpha = 0.4 + 0.26 * a
      const r = (i % 6 === 1 ? 1.5 : 0.85) * clamp(u / 108, 0.75, 1.6)
      d.box(x, y, r, r, '#eff6ff')
      if (i % 17 === 0) d.glow(x, y, 5 * r, '#adeaff', 0.45)
    }
    const k = ((t + 2) % 27) / 12
    if (k < 1 && t) {
      c.globalAlpha = 0.7 * ease(k * 5) * ease((1 - k) * 5)
      const x = w * (0.47 + 0.53 * k),
        y = h * (0.2 - 0.16 * k)
      d.line(
        [x - w * 0.052, y + h * 0.016, x, y],
        d.grad(x, y, -w * 0.052, h * 0.016, '#fff6d193', '#bddcff00'),
        1,
      )
      d.oval(x, y, 1.6, 1.4, '#fff6d1')
      d.glow(x, y, 8, '#b3ddff', 0.45 + pulse(t) * 0.45)
    }
  }
  for (let i = 1; i <= 118; i++) {
    const k = (i * 0.31709) % 1,
      x = w * ((i * 0.6180339 + t * drift * (0.006 + 0.016 * k * k)) % 1)
    const y =
      h * (0.15 + 0.85 * ((i * 0.743 + t * (0.008 + 0.018 * k)) % 1)) +
      Math.sin(t * 0.6 + i * 2) * u * 0.072
    const r = clamp(u / 115, 0.68, 1.5) * (0.44 + k * k * 0.95)
    c.globalAlpha = (0.19 + 0.26 * k) * clamp((y / h - 0.16) * 3)
    d.line([x, y, x + r * drift, y + r * 0.55], '#d4edff', r)
  }
  c.restore()
}

export function vista(d: Pen, f: Frame, t: number, reduce: boolean, room = false, title = false) {
  const { s, g, b } = f,
    c = d.c,
    part = chapter(g.phase)
  c.save()
  // Allow the cabin to move past the outside of the shared painting.
  if (room || !ready(dusk)) d.box(0, 0, room ? b.w : s.w, room ? b.h : s.h, '#071425')
  if (room) c.translate(-b.x, -b.y)
  const delay =
    g.phase === Phase.HookCable
      ? 2.52
      : g.phase === Phase.BoardFloat
        ? cargoDescent
        : g.phase === Phase.LaunchPier
          ? 1.97
          : 0.38
  const fade = ease((arrival(g, reduce) - delay) / 1.35)
  const transition =
    !title &&
    part > 0 &&
    [Phase.PowerFork, Phase.BoardFloat, Phase.HookCable, Phase.LaunchPier].includes(g.phase)
  const underground = g.phase === Phase.BoardFloat || g.phase === Phase.HookCable
  if (transition && underground && fade < 1) {
    const descending = g.phase === Phase.BoardFloat
    shaft(d, f, t, descending ? 1 : 3, descending ? fade : 1 - fade)
  } else {
    if (transition && fade < 1) {
      panorama(d, f, part - 1, t, title)
      c.globalAlpha = fade
    }
    panorama(d, f, part, t, title)
  }
  c.globalAlpha = 1
  if (title && s.w <= s.h) {
    d.box(
      0,
      0,
      s.w,
      s.h * 0.54,
      d.grad(0, 0, 0, s.h * 0.54, '#03102522', '#03102546', '#031025bb', '#031025ba', '#03102500'),
    )
  }
  // Keep hardware readable against the bright ground.
  d.box(
    0,
    s.h * 0.54,
    s.w,
    s.h * 0.46,
    d.grad(0, s.h * 0.54, 0, s.h * 0.46, '#04132200', '#03132910', '#07182946', '#020c1bca'),
  )
  weather(d, f, t, transition && fade < 0.5 ? part - 1 : part)
  if (!room) {
    const shade = c.createRadialGradient(
      s.w * 0.47,
      s.h * 0.51,
      0,
      s.w * 0.47,
      s.h * 0.51,
      Math.max(s.w * 0.65, s.h * 0.72),
    )
    shade.addColorStop(0.35, '#010b1500')
    shade.addColorStop(1, '#02061370')
    d.box(0, 0, s.w, s.h, shade)
  }
  c.restore()
}

// Ragged, wind-scoured rock lip. A closer layer than the ice field.
export function foreground(d: Pen, f: Frame, t: number) {
  const { s, b, g } = f,
    c = d.c
  for (const side of [1, -1]) {
    c.save()
    c.translate(side === 1 ? 0 : s.w, s.h)
    c.scale(side, 1)
    const size = Math.min(s.w * 0.35, s.h * 0.67)
    const depth = s.h * (side === 1 ? 0.22 : 0.15)
    const drift = t ? clamp((b.x - s.dock) / s.w, -0.4, 0.4) * side * 0.06 : 0
    const root = chapter(g.phase) * 47
    const path = [-10, 1]
    for (let i = 0; i <= 85; i++) {
      const k = i / 85,
        x = size * (k + drift) - 6,
        y =
          -depth *
          ((1 - k) ** 1.8 +
            0.052 * Math.sin(root + k * 21) +
            0.034 * Math.cos(i * 5.68) +
            0.012 * Math.sin(i * 8))
      path.push(x, y)
    }
    path.push(size + 100, 8)
    d.poly(path, d.grad(0, -depth, 0, depth, '#12273b', '#07121f', '#030b16'))
    for (let i = 2; i < path.length - 6; i += 2) {
      const [x, y, x2, y2] = path.slice(i, i + 4)
      if (y2 > y)
        d.poly(
          [x, y, x2, y2, x2 + size * 0.03, y2 + depth * 0.1],
          i % 6 ? '#243e5259' : '#38576a73',
        )
      if (i % 10 !== 0) d.line([x, y, x2, y2], '#93c4d638', 0.8)
    }
    c.restore()
  }
}
