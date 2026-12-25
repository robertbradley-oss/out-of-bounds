import { clamp, localBounds, Phase, type Frame } from './world'
import { get } from './ui'
import type { cabinMotion } from './bridge'

const movements = {
  up: [0, -1, 0],
  down: [0, 1, 0],
  left: [-1, 0, 0],
  right: [1, 0, 0],
  narrow: [0, 0, -1],
  wide: [0, 0, 1],
}
type Action = keyof typeof movements
const keys: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  '-': 'narrow',
  _: 'narrow',
  '+': 'wide',
  '=': 'wide',
}
// A grip can be mistaken for a vertical slider. Let the crossbar
// flex against the stops without moving a window on the player's behalf.
function crossbar(edge: HTMLElement) {
  let timer = 0
  return (dx: number, dy: number) => {
    if (Math.abs(dy) > 11 && Math.abs(dx) < Math.abs(dy) * 0.24) {
      edge.classList.add('resistance')
      clearTimeout(timer)
      timer = window.setTimeout(() => edge.classList.remove('resistance'), 1260)
    } else if (Math.abs(dx) > 8) edge.classList.remove('resistance')
  }
}

// Only the game-created cabin can receive these gestures.
// Always use the next measured position as truth. The OS may refuse a request.
export function cabinHandle(
  root: HTMLElement,
  edge: HTMLElement,
  motion: ReturnType<typeof cabinMotion>,
) {
  const resist = crossbar(edge)
  let drag: {
    id: number
    x: number
    y: number
    left: number
    top: number
    w: number
    resize: boolean
  } | null = null
  const disabled = () =>
    root.dataset.phase === String(Phase.Home) || root.hasAttribute('data-paused')
  root.addEventListener('pointerdown', (event) => {
    if (
      disabled() ||
      drag ||
      event.button !== 0 ||
      event.target instanceof HTMLButtonElement ||
      !window.opener
    )
      return
    drag = {
      id: event.pointerId,
      x: event.screenX,
      y: event.screenY,
      left: screenX,
      top: screenY,
      w: outerWidth,
      resize: event.target instanceof Node && edge.contains(event.target),
    }
    root.setPointerCapture(drag.id)
  })
  root.addEventListener('pointermove', (e) => {
    if (disabled() || !drag || e.pointerId !== drag.id || !(e.buttons & 1)) return
    const dx = e.screenX - drag.x,
      dy = e.screenY - drag.y
    if (drag.resize) {
      resist(dx, dy)
      if (dx) motion.resize(Math.max(200, Math.round(drag.w + dx)))
    } else motion.move(Math.round(drag.left + dx), Math.round(drag.top + dy))
  })
  root.addEventListener('lostpointercapture', () => {
    drag = null
  })
  window.addEventListener('keydown', (e) => {
    if (disabled() || !opener || e.altKey || e.ctrlKey || e.metaKey) return
    const action = keys[e.key]
    if (!action) return
    e.preventDefault()
    const [x, y, w] = movements[action],
      d = e.shiftKey ? 4 : 18
    if (w) motion.resize(outerWidth + w * d)
    else motion.move(screenX + x * d, screenY + y * d)
  })
}

// In-page input shares the same six commands. Measure deltas inside the
// viewport here, and in screen coordinates for the native handle above.
export function localHandle(f: Frame, cabin: HTMLElement, enabled: () => boolean) {
  const edge = get('size'),
    resist = crossbar(edge)
  let drag: { x: number; y: number; b: Frame['b']; size: boolean; id: number } | null = null
  let holding = 0,
    dirty = false

  function fit() {
    const { s, b } = f
    b.w = clamp(b.w, s.narrow, s.wide)
    b.h = s.height
    b.x = clamp(b.x, 3, s.w - b.w - 3)
    const { top, bottom } = localBounds(s)
    b.y = clamp(b.y, top, bottom)
    // The upper landing can be higher than a full-width title bar on
    // a short display. Keep a grab tab beside the stationary buttons.
    const tab = b.y < (s.h <= 540 ? 65 : 87)
    const right = tab ? Math.max(0, b.x + b.w - s.w + (s.h <= 540 ? 151 : 190)) : 0
    cabin.style.setProperty('--cut', right + 'px')
    cabin.classList.toggle('short-tab', b.w - right < 142)
    cabin.classList.toggle('grip-tab', b.w - right < 99)
    cabin.classList.toggle('under-mark', tab && b.x < 208)
    cabin.classList.toggle(
      'below',
      b.y >= (s.w > s.h || s.h <= 430 ? 67 : Math.min(206, s.h * 0.34)),
    )
    // Make the new hit area available to the very next touch.
    const snap = (x: number) => Math.round(x * devicePixelRatio) / devicePixelRatio
    cabin.style.transform = 'translate(' + snap(b.x) + 'px,' + snap(b.y) + 'px)'
    cabin.style.width = b.w + 'px'
    cabin.style.height = b.h + 'px'
    dirty = true
  }

  // Some touch browsers will swallow the first tap after a quick
  // drag as if it were stopping a scroll. The game owns this gesture.
  // Leave taps, menu scrolling and touches outside the ship alone.
  cabin.addEventListener(
    'touchmove',
    (e) => {
      if (drag && e.cancelable && e.touches.length === 1) e.preventDefault()
    },
    { passive: false },
  )
  cabin.onpointerdown = (e) => {
    if (drag || !enabled() || !e.isPrimary || e.button !== 0) return
    cabin.setPointerCapture(e.pointerId)
    drag = {
      x: e.clientX,
      y: e.clientY,
      b: { ...f.b },
      size: e.target instanceof Node && edge.contains(e.target),
      id: e.pointerId,
    }
  }
  cabin.onpointermove = (e) => {
    if (!drag || drag.id !== e.pointerId || !enabled()) return
    if (drag.size) {
      resist(e.clientX - drag.x, e.clientY - drag.y)
      f.b.w = drag.b.w + e.clientX - drag.x
    } else {
      f.b.x = drag.b.x + e.clientX - drag.x
      f.b.y = drag.b.y + e.clientY - drag.y
    }
    fit()
  }
  cabin.onlostpointercapture = () => {
    drag = null
  }

  function move(action: Action, small = false) {
    if (!enabled()) return
    const [x, y, w] = movements[action],
      d = f.s.unit * (small ? 0.066 : 0.27)
    f.b.x += x * d
    f.b.y += y * d
    f.b.w += w * d
    fit()
  }

  for (const action of Object.keys(movements) as Action[]) {
    const button = get(action)
    let repeated = false
    button.onclick = (e) => {
      // A hold is followed by a click. Keep taps and keyboard activation
      // without stepping off the target as the player lets go.
      if (!repeated || e.detail === 0) move(action)
      repeated = false
    }
    button.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      button.setPointerCapture(e.pointerId)
      clearInterval(holding)
      repeated = false
      const start = performance.now()
      holding = window.setInterval(() => {
        if (performance.now() - start > 300) {
          repeated = true
          move(action)
        }
      }, 90)
    }
    button.onlostpointercapture = () => clearInterval(holding)
  }

  return {
    fit,
    cancel() {
      // A new viewport invalidates the origin of an active drag.
      if (drag && cabin.hasPointerCapture(drag.id)) cabin.releasePointerCapture(drag.id)
      drag = null
      clearInterval(holding)
    },
    key(e: KeyboardEvent) {
      if (keys[e.key] && enabled()) {
        e.preventDefault()
        move(keys[e.key], e.shiftKey)
      }
    },
    consumeMove() {
      const changed = dirty
      dirty = false
      return changed
    },
  }
}
