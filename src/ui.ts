import { cargo } from './rescue'
import { chapters, geometry, movement, water, type Frame } from './world'
import { wordmark } from './title'
import { windowLight } from './window-light'

const glyphs = {
  radio: '<path d="M2 10v4M6 6v12M10 2v20M14 8v8M18 5v14M22 10v4" stroke-width="2"/>',
  window:
    '<rect x="2" y="4" width="15" height="13" rx="2"/><rect x="9" y="10" width="13" height="10" rx="2" fill="none"/><path d="M10 13h11"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  sound: '<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18.5 5q7 7 0 14"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  hint: '<path d="M8 17c0-4-3-4-3-8a7 7 0 0 1 14 0c0 4-3 4-3 8ZM9 21h6"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  water: '<path d="M2 10q3-4 6 0t6 0 7 0M2 16q3-4 6 0t6 0 7 0"/>',
  controls: '<path d="M12 3v18M3 12h18M8 7l4-4 4 4m-8 10 4 4 4-4M7 8l-4 4 4 4m10-8 4 4-4 4"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  star: '<path d="m12 1 1.8 8.8L23 12l-9.2 1.8L12 23l-1.8-9.2L1 12l9.2-2.2z" fill="currentColor" stroke="none"/>',
}
export function icon(k: keyof typeof glyphs) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    glyphs[k] +
    '</svg>'
  )
}
export const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
export function control(id: string, label: string, name: keyof typeof glyphs) {
  return (
    '<button class="circle" id="' +
    id +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    icon(name) +
    '</button>'
  )
}
export function shipControls() {
  return `
  <p class="sr">Use arrow keys to move, minus to narrow and plus to widen. H gives a hint. Escape pauses or resumes.</p>
  <button class="small" id="switch">One window</button>
  <div id="banner" role="status">Connecting to the station…</div>
  <section id="shipPause" aria-labelledby="shipPaused" hidden>
    <strong id="shipPaused">Paused</strong>
    <p id="shipGoal"></p>
    <button class="primary" id="resumeShip" aria-keyshortcuts="Escape" aria-describedby="shipGoal shipOptions">Resume <kbd aria-hidden="true">Esc</kbd></button>
    <small id="shipOptions">Options in the main window</small>
  </section>`
}
export function cabinView(native: boolean) {
  return `
  <canvas id="inside" aria-hidden="true"></canvas>
  ${
    native
      ? '<span class="native-grip">⠿ &nbsp; Drag ship</span>'
      : '<span class="grab" id="grab" aria-hidden="true"><i></i><span>Rescue ship</span><i></i></span>'
  }
  <span class="size" id="${native ? 'edge' : 'size'}" aria-hidden="true">
    <span id="pull">${icon('arrow')}<span id="pullText"></span></span>
  </span>
  <div id="cue" ${native ? 'role="status"' : 'aria-hidden="true"'} hidden>
    <span id="cueIcon"></span><span id="cueText"></span>
  </div>`
}

// A popup can cover the station's directions. Keep the next physical action
// beside the part the player is looking at, even in a detached window.
export function cabinGuide(root: HTMLElement, native: boolean) {
  const cue = get('cue'),
    label = get('cueText'),
    glyph = get('cueIcon'),
    pull = get('pullText')
  let previous = '',
    shift = 0
  return (f: Frame) => {
    const { moveX, moveY, dx, dy, spring } = geometry(f)
    if (spring !== shift) {
      shift = spring
      root.style.setProperty('--stroke', shift + 'px')
    }
    const action = f.guide?.action ?? ''
    const small = f.b.w < 310
    root.classList.toggle('wet', water(f.g.phase) && cargo(f.g) > 0.65)
    root.classList.toggle('demonstrate', !!f.guide?.demonstrate)
    const key =
      action === 'move' || action === 'reset'
        ? [action, moveX, moveY, small].join()
        : action + small
    if (key === previous) return
    previous = key
    root.dataset.guide = action
    if (action !== 'raise' && action !== 'lower') pull.textContent = ''
    cue.hidden = !action || action === 'crossing'
    if (cue.hidden) return
    if (action === 'move') {
      glyph.innerHTML = icon('arrow')
      glyph.style.transform = 'rotate(' + Math.atan2(moveY, moveX) + 'rad)'
      const verb = small ? 'Drag ' : native ? 'Drag this window ' : 'Drag the ship '
      label.textContent = verb + movement(moveX, moveY)
    } else if (action === 'pull' || action === 'reset') {
      glyph.innerHTML = icon('arrow')
      glyph.style.transform = action === 'reset' ? 'rotate(' + Math.atan2(-dy, -dx) + 'rad)' : ''
      label.textContent =
        action === 'reset' ? 'Back to the ring' : small ? 'Pull away' : 'Pull away from the ring'
    } else if (action === 'hold') {
      glyph.style.transform = ''
      glyph.innerHTML = icon('check')
      label.textContent = 'Hold still'
    } else {
      const up = action === 'raise'
      pull.textContent = up ? 'Drag edge left' : 'Drag edge right'
      glyph.style.transform = ''
      glyph.innerHTML = icon('water')
      const keycap = up ? '<kbd aria-label="minus">−</kbd>' : '<kbd aria-label="plus">+</kbd>'
      const change = native ? 'Hold ' + keycap : up ? 'Narrow' : 'Widen'
      label.innerHTML = change + (up ? ' to raise the water' : ' to lower the water')
    }
  }
}
export function layout() {
  return `
    <canvas id="sky" aria-hidden="true"></canvas>
    <div id="grain"></div><div id="finalView" role="img" aria-label="The traveler and the little lamp face each other on a window ledge. Lights shine across the valley." hidden>${windowLight}</div>
    <header><div id="mark">${icon('star')}<span id="chapter"></span></div>
    <nav>${control('recall', 'Bring the ship forward', 'window')}${control('hint', 'Show hint', 'hint')}${control('sound', 'Turn sound off', 'sound')}${control('pause', 'Pause', 'pause')}</nav></header>
    <section class="intro" id="intro">
      ${wordmark}
      <p id="tagline">Move the window. Bring them home.</p>
      <div class="actions">
        <button class="primary" id="launch">${icon('window')}<span>Open rescue window</span></button>
        <button id="single" class="plain"><span>Play in one window</span> ${icon('arrow')}</button>
        <button id="fresh" class="plain" hidden>Start over</button>
      </div>
    </section>
    <footer id="credit">A game by Robert Bradley</footer>
    <section id="cabin" tabindex="0" aria-label="Rescue ship. Use arrow keys to move. Minus narrows the window. Plus widens it." hidden>${cabinView(false)}</section>
    <button id="restore" hidden>${icon('window')} Restore ship</button>
    <div id="advice" hidden>
      <div id="transmission">${icon('radio')}<span id="prompt"></span></div><span id="direction" role="status" aria-live="polite"></span>
    </div>
    <div id="playControls" hidden>
      <button id="adjust" class="circle" title="Ship controls" aria-label="Ship controls">${icon('controls')}<span>Controls</span></button>
      <div id="tools" role="group" aria-label="Move or resize the ship" hidden>
        ${['left', 'up', 'down', 'right'].map((dir) => control(dir, 'Move ' + dir, 'arrow')).join('')}
        ${control('narrow', 'Narrow the window', 'minus')}${control('wide', 'Widen the window', 'plus')}
      </div>
    </div>
    <div class="sr" role="status" id="announce"></div>
    <dialog id="menu" aria-labelledby="menuTitle">
      <div class="brief">
        <h2 id="menuTitle">Paused</h2>
        <p id="situation"></p>
        <p id="notice"></p>
      </div>
      <section id="exposure" hidden></section>
      <button id="resume" class="primary">Resume</button>
      <button id="inpage">Play in one window</button>
      <button id="popout">Open rescue window</button>
      <button id="restart">Restart scene</button>
      <button id="choose">Choose a scene</button>
      <div id="scenes" hidden>${chapters.map((name, i) => '<button data-chapter="' + i + '">0' + (i + 1) + ' · ' + name + '</button>').join('')}</div>
      <button id="motion">Reduce motion</button>
      <button id="return">Return to title</button>
    </dialog>
    <section id="ending" hidden>
      <small>Signal received</small><h2>Home.</h2>
      <p>Two lights in the same window.</p>
      <button id="again" class="primary">Play again</button>
      <button id="selectScene" class="plain">Choose a scene</button>
      <button id="how" class="plain">How it works</button>
    </section>`
}
