import type { Cabin, Frame } from './world.ts'
export type Scene = {
  frame: Frame
  viewport?: Cabin
  reduced: boolean
  paused: boolean
  sideBySide: boolean
  hint: string
}

// A maximized popup (or a browser that opened a tab) can cover every
// landmark. Don't use that rectangle as a stroke of the winch or a lift.
export function coversStation(b: Cabin, s: Frame['s']) {
  return b.w > s.w * 0.79 || b.h > s.h * 0.8
}

// screenX, outerWidth and window moves use display units. innerWidth is in
// zoomed CSS pixels. Use the wide station, not a tiny popup, to estimate the
// page zoom. DPR alone also includes OS display scaling.
export function zoomFactor(outer: number, inner: number) {
  const ratio = outer / inner
  const stops = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5]
  return stops.reduce((best, z) => (z <= ratio + 1.5 / inner ? z : best), 1)
}
export function bounds(zoom = zoomFactor(outerWidth, innerWidth), target: Window = window): Cabin {
  const { outerWidth, outerHeight, innerWidth, innerHeight, screenX, screenY } = target
  const border = Math.max(0, (outerWidth - innerWidth * zoom) / 2)
  return {
    x: screenX + border,
    y: screenY + Math.max(0, outerHeight - innerHeight * zoom - border),
    w: innerWidth,
    h: innerHeight,
  }
}
// A different display origin or scale re-bases screen coordinates.
// A transfer to that display is never an extra stroke of the ratchet.
type Display = Screen & { availLeft?: number; availTop?: number }
function display(target: Window) {
  const { availLeft, availTop, width, height } = target.screen as Display
  return [target.devicePixelRatio, availLeft, availTop, width, height].join(',')
}
// Chrome may publish screenX/Y a frame before changing screen. Mark
// that discontinuity too, so it cannot count as an outward stroke.
export function monitor(target: Window = window) {
  const { availLeft, availTop, width, height } = target.screen as Display
  const { screenX: x, screenY: y, outerWidth: w, outerHeight: h } = target
  const off =
    (availLeft !== undefined && (x + w <= availLeft || x >= availLeft + width)) ||
    (availTop !== undefined && (y + h <= availTop || y >= availTop + height))
  return display(target) + (off ? ',outside' : '')
}
// The native outer box can reach its new width one frame before the
// content viewport. Recomputing both insets from that mixed sample makes
// the opposite corner jump diagonally. Track each measured viewport size,
// but keep the last good insets until a changed browser frame settles.
export function cabinMeasurements() {
  let origin = '',
    side = 0,
    top = 0,
    pending = '',
    since = 0
  return (zoom: number, target: Window = window, now = performance.now()) => {
    const pose = bounds(zoom, target)
    const screen = monitor(target),
      key = screen + '/' + zoom
    const left = pose.x - target.screenX,
      above = pose.y - target.screenY
    if (key !== origin) {
      origin = key
      side = left
      top = above
      pending = ''
    } else if (Math.abs(left - side) > 1.5 || Math.abs(above - top) > 1.5) {
      const sample = left + ',' + above
      if (sample !== pending) {
        pending = sample
        since = now
      } else if (now - since >= 110) {
        side = left
        top = above
        pending = ''
      }
    } else pending = ''
    pose.x = target.screenX + side
    pose.y = target.screenY + top
    return { pose, display: screen, adjusting: !!pending }
  }
}
// On Windows with fractional display scaling, Chromium rounds the native
// rectangle *outwards* on every JS move. Repeated arrow presses can widen
// the lift without a resize gesture. Reuse the box at the start of a move.
// The title bar and the OS border never go through these commands.
export function cabinMotion(target: Window, scale: () => number) {
  const read = cabinMeasurements()
  const fractional = () => {
    const ratio = target.devicePixelRatio / scale()
    return target.navigator.platform === 'Win32' && Math.abs(ratio - Math.round(ratio)) > 0.01
  }
  const shape = () => ({
    width: target.outerWidth,
    height: target.outerHeight,
    w: target.innerWidth,
    h: target.innerHeight,
    display: monitor(target),
    zoom: scale(),
  })
  let start: ReturnType<typeof shape> | undefined
  let left = 0,
    top = 0,
    until = 0
  function matches(now: number) {
    return (
      start &&
      now < until &&
      start.display === monitor(target) &&
      start.zoom === scale() &&
      Math.abs(target.outerWidth - start.width) <= 2 &&
      Math.abs(target.outerHeight - start.height) <= 2 &&
      Math.abs(target.innerWidth - start.w) * start.zoom <= 2.1 &&
      Math.abs(target.innerHeight - start.h) * start.zoom <= 2.1
    )
  }
  return {
    move(x: number, y: number, now = performance.now()) {
      if (!fractional()) return target.moveTo(x, y)
      if (!start || !matches(now)) start = shape()
      left = x
      top = y
      until = now + 120
      target.moveTo(x, y)
      target.resizeTo(start.width - 1, start.height - 1)
    },
    resize(width: number) {
      start = undefined
      const rounding = fractional() ? 1 : 0
      target.resizeTo(width - rounding, target.outerHeight - rounding)
    },
    measure(now = performance.now()) {
      const sample = read(scale(), target, now)
      // One move can emit two resize events, first with a mixed viewport
      // then with the rounded one. Keep the existing size only within that
      // tiny band at the requested position. Never infer a position or
      // combine samples across displays, a real resize or a page zoom.
      if (
        start &&
        matches(now) &&
        Math.abs(target.screenX - left) <= 1 &&
        Math.abs(target.screenY - top) <= 1
      ) {
        sample.pose.w = start.w
        sample.pose.h = start.h
        sample.adjusting = false
      }
      return sample
    },
  }
}
export function stationBridge(
  onFallback: () => void,
  onReset: () => void,
  onKey: (key: string) => void,
) {
  let popup: Window | null = null,
    port: MessagePort | null = null,
    run = '',
    stationDisplay = monitor(),
    cabinDisplay = '',
    adjusting = false
  let pose: Cabin | null = null,
    seq = -1,
    last = 0,
    launched = 0,
    zoom = 1
  function invalidate() {
    pose = null
    onReset()
  }
  function owned(w: Window | null): w is Window {
    try {
      return (
        !!w &&
        !w.closed &&
        w.location.origin === location.origin &&
        w.location.pathname === location.pathname &&
        w.location.search === '?cabin' &&
        w.name === 'cabin-' + run
      )
    } catch {
      return false
    }
  }
  // The browser can pause rAF in a background tab for an arbitrary time.
  // Tell the cabin why the station went quiet before suspending the clock.
  document.addEventListener('visibilitychange', () => {
    port?.postMessage({ run, sleeping: document.hidden })
  })
  window.addEventListener('message', (ev) => {
    if (
      !popup ||
      ev.origin !== location.origin ||
      ev.source !== popup ||
      ev.data?.type !== 'ready' ||
      ev.data.run !== run
    )
      return
    port?.close()
    invalidate()
    const pair = new MessageChannel()
    seq = -1
    port = pair.port1
    port.onmessage = ({ data }) => {
      if (
        port !== pair.port1 ||
        data?.run !== run ||
        !Number.isSafeInteger(data.seq) ||
        data.seq <= seq
      )
        return
      seq = data.seq
      if (data.type === 'fallback') {
        onFallback()
        return
      }
      if (data.type === 'hidden') {
        invalidate()
        return
      }
      if (data.type === 'key' && ['h', 'Escape', 'm', 'resume'].includes(data.key)) {
        onKey(data.key)
        return
      }
      const p = data.pose
      if (
        data.type === 'pose' &&
        p &&
        [p.x, p.y, p.w, p.h].every((v) => Number.isFinite(v) && Math.abs(v) < 100000) &&
        p.w > 0 &&
        p.h > 0
      ) {
        // A burst queued during a long frame cannot attest to recent contact.
        if (
          !Number.isFinite(data.when) ||
          Math.abs(Date.now() - data.when) > 230 ||
          data.zoom !== zoom
        )
          return
        if (
          performance.now() - last > 230 ||
          cabinDisplay !== data.display ||
          adjusting ||
          data.adjusting
        )
          invalidate()
        adjusting = !!data.adjusting
        cabinDisplay = data.display
        pose = p
        last = performance.now()
      }
    }
    popup.postMessage({ type: 'link', run, zoom, sleeping: document.hidden }, location.origin, [
      pair.port2,
    ])
  })
  // Keep the current ship if opening a replacement is blocked. The
  // station owns the simulation and only the connection changes.
  function launch(left: number, origin: Cabin, y: number, width: number, height: number) {
    const name = crypto.randomUUID()
    const url = new URL(location.href)
    url.search = '?cabin'
    const fresh = window.open(
      url,
      'cabin-' + name,
      [
        'popup=yes',
        'width=' + width,
        'height=' + height,
        'left=' + left,
        'top=' + Math.round(origin.y + y * zoom - 64),
      ].join(','),
    )
    if (!fresh) return false
    if (owned(popup)) popup.close()
    port?.close()
    port = null
    popup = fresh
    run = name
    invalidate()
    last = 0
    launched = performance.now()
    // Some desktop browsers briefly expose the initial about:blank
    // before navigating. Keep it as dark as the station, if accessible.
    try {
      if (popup?.location.href === 'about:blank') {
        popup.document.documentElement.style.backgroundColor = '#071321'
        popup.document.documentElement.style.colorScheme = 'dark'
      }
    } catch {
      /* Some browsers isolate the empty document. */
    }
    return true
  }
  return {
    open(b: Cabin) {
      zoom = zoomFactor(outerWidth, innerWidth)
      const origin = bounds(zoom)
      const left = Math.round(origin.x + b.x * zoom)
      const width = Math.round(b.w * zoom)
      const height = Math.round(b.h * zoom)
      if (popup && !popup.closed && run) {
        // A deliberate scene restart should also reset the puzzle pieces.
        // Reuse only the still-owned cabin, never a navigated browser.
        try {
          if (owned(popup)) {
            const r = bounds(zoom, popup)
            const side = r.x - popup.screenX
            const top = r.y - popup.screenY
            invalidate()
            launched = performance.now()
            popup.resizeTo(Math.round(width + 2 * side), Math.round(height + top + side))
            popup.moveTo(Math.round(left - side), Math.round(origin.y + b.y * zoom - top))
            popup.focus()
            port?.postMessage({ run, zoom })
            return true
          }
        } catch {
          /* A new player gesture can launch a fresh cabin below. */
        }
        port?.close()
        port = null
      }
      return launch(left, origin, b.y, width, height)
    },
    recall(retrieve = false) {
      if (!owned(popup)) return
      if (retrieve && !popup.document.hidden) {
        const a = bounds(zoom),
          b = bounds(zoom, popup)
        const x = (b.x - a.x) / zoom,
          y = (b.y - a.y) / zoom
        // Focus alone can't recover a window dragged beyond the desktop.
        // Respect a partial overlap as long as the cabin is still reachable.
        if (x + b.w < 72 || y + b.h < 48 || x > a.w - 72 || y > a.h - 48) {
          const left = Math.round(a.x + Math.max(0, a.w * 0.975 - b.w) * zoom)
          // A browser may clamp moveTo to the ship's own display. A
          // deliberate recall can open a new view on this one instead.
          if (
            display(popup) !== display(window) &&
            launch(left, a, a.h * 0.14, Math.round(b.w * zoom), Math.round(b.h * zoom))
          )
            return
          invalidate()
          launched = performance.now()
          popup.moveTo(left - (b.x - popup.screenX), Math.round(a.y + a.h * 0.14 * zoom))
        }
      }
      popup.focus()
    },
    resting() {
      return owned(popup) && popup.document.hidden
    },
    refresh() {
      invalidate()
      launched = performance.now()
      zoom = zoomFactor(outerWidth, innerWidth)
      port?.postMessage({ run, zoom })
    },
    pose() {
      if (!popup || popup.closed || !pose || performance.now() - last > 230) return null
      const current = monitor()
      if (current !== stationDisplay) {
        stationDisplay = current
        onReset()
      }
      const a = bounds(zoom)
      return { ...pose, x: (pose.x - a.x) / zoom, y: (pose.y - a.y) / zoom }
    },
    lost() {
      return !popup || popup.closed || performance.now() - Math.max(last, launched) > 2600
    },
    draw(view: Scene) {
      port?.postMessage({ run, view })
    },
    detach() {
      // The player may have navigated the window elsewhere since launch.
      if (owned(popup)) popup.close()
      port?.close()
      port = null
      popup = null
      pose = null
      run = ''
    },
  }
}
export function cabinBridge(
  run: string,
  draw: (v: Scene) => void,
  orphan: (sleeping: boolean) => void,
) {
  let port: MessagePort | null = null,
    seq = 0,
    last = performance.now(),
    prev = '',
    sent = 0,
    done = false,
    zoom = 1,
    sleeping = false
  const motion = cabinMotion(window, () => zoom)
  const post = (type: string, key?: string, sample = motion.measure()) =>
    port?.postMessage({ type, key, seq: ++seq, run, ...sample, when: Date.now(), zoom })
  window.addEventListener('message', (ev) => {
    if (
      ev.origin !== location.origin ||
      !opener ||
      ev.source !== opener ||
      ev.data?.type !== 'link' ||
      ev.data.run !== run ||
      !ev.ports[0]
    )
      return
    port?.close()
    port = ev.ports[0]
    zoom = ev.data.zoom
    sleeping = ev.data.sleeping
    port.onmessage = ({ data }) => {
      if (data?.run !== run) return
      if (typeof data.sleeping === 'boolean') {
        sleeping = data.sleeping
        last = performance.now()
        if (!sleeping) post(document.hidden ? 'hidden' : 'pose')
      }
      if (data.zoom) {
        zoom = data.zoom
        post(document.hidden ? 'hidden' : 'pose')
      }
      if (data.view) {
        last = performance.now()
        draw(data.view)
      }
    }
    post(document.hidden ? 'hidden' : 'pose')
  })
  const check = () => {
    if (done) return
    if (!opener || opener.closed || sleeping || performance.now() - last > 3600) {
      orphan(sleeping && !!opener && !opener.closed)
    }
    if (port && !document.hidden && !sleeping) {
      const sample = motion.measure()
      const p = JSON.stringify(sample)
      if (p !== prev || performance.now() - sent > 74) {
        post('pose', undefined, sample)
        sent = performance.now()
        prev = p
      }
    }
  }
  document.addEventListener('visibilitychange', () => {
    post(document.hidden ? 'hidden' : 'pose')
    check()
  })
  window.addEventListener('resize', check)
  window.addEventListener('pagehide', () => {
    post('hidden')
    done = true
  })
  window.addEventListener('pageshow', () => {
    if (done) {
      done = false
      tick()
    }
  })
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    const key = e.key === 'Escape' ? e.key : e.key.toLowerCase()
    if (['h', 'Escape', 'm'].includes(key)) {
      e.preventDefault()
      post('key', key)
    }
  })
  const tick = () => {
    check()
    if (!done) requestAnimationFrame(tick)
  }
  tick()
  opener?.postMessage({ type: 'ready', run }, location.origin)
  function recover() {
    // Missing frames do not mean the station has closed. Returning to its
    // existing simulation prevents two pages overwriting the same save.
    try {
      if (
        port &&
        opener &&
        !opener.closed &&
        opener.location.origin === location.origin &&
        opener.location.pathname === location.pathname &&
        opener.document.getElementById('game')?.dataset.mode === 'native'
      ) {
        post('fallback')
        opener.focus()
        return
      }
    } catch {
      /* A navigated station is no longer in this rescue. */
    }
    window.name = ''
    location.replace(location.pathname + '?resume')
  }
  return { motion, recover, resume: () => post('key', 'resume') }
}
