import { openStudy, study } from './study'
import type { Exposure } from './step'
import { warmScenes } from './vista'
import { progress } from './progress'
import { soundscape } from './sound'
import { lastFrame, liftOff } from './boarding'
import { clearOfGlass } from './pod'
import './style.css'
import { cabinHandle, localHandle } from './handle'
import { guidePlayer } from './guidance'
import { sceneChapter, situation } from './rescue'
import {
  Phase,
  create,
  station,
  initial,
  step,
  suspend,
  chapter,
  chapters,
  starts,
  clamp,
  directions,
  type Cabin,
  type Frame,
} from './world'
import { stationBridge, cabinBridge, coversStation } from './bridge'
import { get, icon, layout, cabinView, cabinGuide, shipControls } from './ui'
import { Pen } from './ink'
import { drawStation } from './station'
import { drawCabin } from './cabin'

const host = get('game')
const cabinPage = new URLSearchParams(location.search).has('cabin')
const run = cabinPage && window.name.startsWith('cabin-') ? window.name.slice(6) : ''

function remote(id: string) {
  warmScenes(false)
  document.title = 'Rescue ship · Out of Bounds'
  host.className = 'remote'
  host.innerHTML = cabinView(true) + shipControls()
  const inside = new Pen(get<HTMLCanvasElement>('inside')),
    banner = get('banner'),
    pause = get('shipPause'),
    resumeButton = get('resumeShip'),
    guide = cabinGuide(host, true)
  // Chrome can leave this window in front of the station's menu. Keep
  // both the reason to move and a working way to resume on this side.
  function showPause(paused: boolean) {
    if (host.hasAttribute('data-paused') === paused) return
    host.toggleAttribute('data-paused', paused)
    pause.hidden = !paused
    if (paused && document.hasFocus()) resumeButton.focus({ preventScroll: true })
  }
  const { motion, recover, resume } = cabinBridge(
    id,
    (v) => {
      const { frame: f, reduced, paused } = v
      if (host.dataset.phase !== String(f.g.phase)) {
        host.dataset.phase = String(f.g.phase)
        get('switch').hidden = f.g.phase === Phase.Home
      }
      inside.reset(innerWidth, innerHeight)
      drawCabin(inside, f, reduced ? 0 : f.g.clock, reduced, v.viewport)
      if (host.dataset.reduced !== String(reduced)) host.dataset.reduced = String(reduced)
      guide(f)
      if (paused) {
        if (pause.hidden) get('shipGoal').textContent = situation(f.g)
        pause.toggleAttribute('data-beside', v.sideBySide)
      }
      showPause(paused)
      const oversized = f.g.phase !== Phase.Home && coversStation(f.b, f.s)
      const message = oversized
        ? 'Make this window smaller or choose One window.'
        : host.dataset.guide
          ? ''
          : v.hint
      banner.hidden = !message
      if (banner.textContent !== message) banner.textContent = message
    },
    (sleeping) => {
      showPause(false)
      banner.hidden = false
      const note = sleeping
        ? 'Return to the station tab to continue. One window moves the rescue back to that tab.'
        : 'Station unavailable. Choose One window to continue.'
      if (banner.textContent !== note) banner.textContent = note
    },
  )
  cabinHandle(host, get('edge'), motion)
  get('switch').onclick = recover
  resumeButton.onclick = resume
}

if (run) remote(run)
else if (new URLSearchParams(location.search).has('step')) openStudy(host)
else start()
function start() {
  let exposure: Exposure | undefined
  const saves = progress()
  const { read, write } = saves
  host.innerHTML = layout()
  const sky = new Pen(get<HTMLCanvasElement>('sky')),
    inside = new Pen(get<HTMLCanvasElement>('inside'))
  const cabin = get('cabin'),
    guide = cabinGuide(cabin, false),
    menu = get<HTMLDialogElement>('menu'),
    hint = get('hint'),
    tools = get('tools')
  const init = station(innerWidth, innerHeight)
  const f: Frame = { s: init, b: initial(init), g: create() }
  const link = stationBridge(
    () => {
      if (f.g.phase !== Phase.Home) play('local')
    },
    () => suspend(f.g),
    (key) => {
      if (key === 'm') get('sound').click()
      if (key === 'h' && !paused) hint.click()
      if (f.g.phase === Phase.Home) return
      if (paused && (key === 'Escape' || key === 'resume')) dismiss()
      else if (key === 'Escape') show('pause', true)
    },
  )
  const modePref = matchMedia('(prefers-reduced-motion: reduce)')
  const portrait = matchMedia('(max-aspect-ratio: 1/1), (pointer: coarse)')
  function orderOptions() {
    const actions = get('launch').parentElement!
    const top = portrait.matches ? get('single') : get('launch')
    if (actions.firstElementChild !== top) actions.prepend(top)
  }
  orderOptions()
  portrait.addEventListener('change', orderOptions)
  modePref.addEventListener('change', () => {
    if (read('motion') !== null) return
    reduced = modePref.matches
    if (f.g.phase === Phase.Home && reduced) shortEnding = true
    sync()
  })
  let reduced = read('motion') === null ? modePref.matches : read('motion') === 'reduced'
  let audible = read('sound') !== 'off',
    help = false
  let mode: 'title' | 'native' | 'local' = 'title',
    paused = false,
    waiting = false,
    page: 'pause' | 'disconnect' | 'how' | 'select' = 'pause'
  let error = '',
    previousPhase = 0
  let prev = performance.now(),
    acc = 0,
    pauseDrawn = false,
    until = 0,
    coach = guidePlayer()
  const input = localHandle(f, cabin, () => mode === 'local' && !paused && f.g.phase !== Phase.Home)
  let lastTransmission = 0
  let nextPaint = 0,
    queued = false
  function schedule() {
    if (!queued && !document.hidden) {
      queued = true
      requestAnimationFrame(render)
    }
  }
  let finale: 'aboard' | 'departed' | 'view' | 'complete' = 'aboard'
  let shortEnding = false
  const audio = soundscape()
  function sound() {
    const ctl = get('sound'),
      label = audible ? 'Turn sound off' : 'Turn sound on'
    if (ctl.title !== label) {
      ctl.innerHTML = icon(audible ? 'sound' : 'mute')
      ctl.title = label
      ctl.setAttribute('aria-label', label)
    }
    audio.enable(audible && !paused && !waiting && !document.hidden && mode !== 'title', f)
  }
  // Activating a station control can put a maximized station in front
  // of its own ship. Only bring it back on an explicit playing action.
  function returnToShip() {
    if (mode === 'native' && !paused && f.g.phase !== Phase.Home && !document.hidden) link.recall()
  }
  get('sound').onclick = () => {
    audible = !audible
    write('sound', audible ? 'on' : 'off')
    sound()
    returnToShip()
  }
  let shownChapter = -1
  function identifyScene() {
    const g = f.g,
      end = g.phase === Phase.Home
    const part = mode === 'title' || end ? -1 : sceneChapter(g)
    shownChapter = part
    get('chapter').textContent =
      part < 0 ? 'Out of Bounds' : '0' + (part + 1) + ' / ' + chapters[part]
    const notice =
      mode === 'title'
        ? ''
        : end
          ? finale === 'complete'
            ? 'Home. Two lights in the same window.'
            : 'Safe aboard.'
          : situation(g)
    const status = get('announce')
    if (status.textContent !== notice) status.textContent = notice
  }
  function sync() {
    nextPaint = 0
    schedule()
    const title = mode === 'title',
      end = f.g.phase === Phase.Home,
      local = mode === 'local'
    get('intro').hidden = !title
    get('credit').hidden = !title
    get('playControls').hidden = !local || end
    get('recall').hidden = mode !== 'native' || end
    get('restore').hidden = !waiting
    cabin.hidden = !local || (end && finale !== 'aboard')
    get('ending').hidden = !end || finale !== 'complete'
    get('finalView').hidden = !end || (finale !== 'view' && finale !== 'complete')
    get('pause').hidden = title || end
    hint.hidden = title || end
    get('fresh').hidden = saves.phase === Phase.FirstContact || saves.phase === Phase.Home
    get('launch').querySelector('span')!.textContent = get('fresh').hidden
      ? 'Open rescue window'
      : 'Continue in two windows'
    get('single').querySelector('span')!.textContent = get('fresh').hidden
      ? 'Play in one window'
      : 'Continue in one window'
    hint.setAttribute('aria-pressed', String(help))
    hint.title = help ? 'Hide hint (H)' : 'Show hint (H)'
    hint.setAttribute('aria-label', help ? 'Hide hint' : 'Show hint')
    hint.setAttribute('aria-keyshortcuts', 'H')
    get('pause').setAttribute('aria-keyshortcuts', 'Escape')
    get('sound').setAttribute('aria-keyshortcuts', 'M')
    get('adjust').setAttribute('aria-expanded', String(!tools.hidden))
    get('adjust').setAttribute('aria-controls', 'tools')
    get('motion').textContent = reduced ? 'Allow motion' : 'Reduce motion'
    host.dataset.reduced = String(reduced || (end && shortEnding))
    host.dataset.mode = mode
    host.dataset.phase = String(f.g.phase)
    identifyScene()
  }
  // Only the simulation advances these stages. A changed media preference
  // can shorten the sequence, but cannot reopen a window or strand focus.
  function advanceEnding(viewport: Cabin) {
    const age = f.g.age
    if (finale === 'aboard' && (shortEnding ? age >= 1.25 : clearOfGlass(f, viewport))) {
      finale = 'departed'
      link.detach()
      sync()
    }
    if (finale === 'departed' && (shortEnding || age >= lastFrame)) {
      finale = 'view'
      sync()
    }
    if (finale === 'view' && (shortEnding || age >= lastFrame + 1.55)) {
      finale = 'complete'
      sync()
      get('again').focus({ preventScroll: true })
    }
  }
  function close() {
    suspend(f.g)
    paused = false
    prev = performance.now()
    acc = 0
    if (menu.open) menu.close()
    sync()
    sound()
  }
  function play(which: 'native' | 'local', selected?: Frame['g']) {
    warmScenes(true)
    waiting = false
    let state = selected ?? saves.resume()
    const replay = !!selected || state.phase === Phase.Home
    if (state.phase === Phase.Home) state = create()
    finale = 'aboard'
    shortEnding = false
    audio.reset()
    error = ''
    tools.hidden = true
    help = false
    coach = guidePlayer()
    if (which === 'local') link.detach()
    if (state.phase === Phase.FirstContact) exposure = undefined
    f.g = state
    f.s = station(innerWidth, innerHeight)
    f.b = initial(f.s, state.phase)
    if (which === 'local' && f.s.h <= 480 && state.phase !== Phase.WindWinch)
      f.b.y = Math.max(f.b.y, Math.min(68, Math.round(f.s.h * 0.232)))
    input.cancel()
    if (which === 'native' && !link.open(f.b)) {
      which = 'local'
      error = 'New window blocked. Drag the ship here.'
      until = performance.now() + 6000
    }
    previousPhase = f.g.phase
    mode = which
    if (mode === 'local') input.fit()
    saves.save(f.g, replay)
    close()
    if (which === 'local') cabin.focus({ preventScroll: true })
  }
  function title() {
    link.detach()
    waiting = false
    mode = 'title'
    finale = 'aboard'
    shortEnding = false
    f.g = create()
    help = false
    tools.hidden = true
    refreshTitle()
    close()
    get(portrait.matches ? 'single' : 'launch').focus({ preventScroll: true })
  }
  // Escape inside the ship can leave it over the middle of the station.
  // Put the options in the wider free strip, allowing for the OS border.
  let pausedFromShip = false
  function placeMenu() {
    const { b, s } = f
    const left = clamp(b.x, 0, s.w)
    const right = clamp(s.w - b.x - b.w, 0, s.w)
    const spare = Math.max(left, right) - menu.offsetWidth
    const start = left >= right ? 0 : s.w - right
    const position = spare >= 48 ? Math.round(start + spare / 2) + 'px' : ''
    if (menu.style.marginLeft !== position) menu.style.marginLeft = position
    return !!position
  }
  function show(which: typeof page = 'pause', fromShip = false) {
    page = which
    pausedFromShip = fromShip
    menu.style.marginLeft = ''
    menu.dataset.page = page
    paused = true
    lastTransmission = -Infinity
    const lost = which === 'disconnect',
      about = which === 'how',
      finish = f.g.phase === Phase.Home
    const selecting = which === 'select'
    get('menuTitle').textContent = lost
      ? 'Signal lost'
      : about
        ? 'Anatomy of a single step'
        : selecting
          ? 'Choose a scene'
          : 'Paused'
    get('notice').textContent = lost
      ? 'The ship window stopped responding. Reopen it or keep going here.'
      : about
        ? 'One frozen frame. Pull the gold line right and watch the front boot.'
        : selecting
          ? 'Replay any scene you have reached.'
          : (mode === 'local'
              ? 'Drag the ship or use the arrows. Resize with the right edge or − and +. Tap the bulb or press H for a hint.'
              : 'Drag the ship or its title bar. Resize at the right edge or with − and +. H gives a hint.') +
            (saves.temporary
              ? ' Progress lasts until you close this page.'
              : ' Progress saves on this device.')
    const print = get('exposure')
    print.hidden = !about
    if (about) study(print, exposure)
    else print.replaceChildren()
    const brief = get('situation')
    brief.hidden = about || selecting || finish
    brief.textContent = situation(f.g)
    menu.setAttribute('aria-describedby', brief.hidden ? 'notice' : 'situation notice')
    get('resume').textContent = lost ? 'Reopen ship' : finish || selecting ? 'Back' : 'Resume'
    get('inpage').hidden = mode !== 'native' || finish
    get('popout').hidden = mode !== 'local' || finish || selecting || about
    input.cancel()
    suspend(f.g)
    get('return').hidden = about
    for (const key of ['restart', 'choose', 'motion'])
      get(key).hidden = lost || about || finish || selecting
    get('scenes').hidden = !selecting
    for (const btn of menu.querySelectorAll<HTMLButtonElement>('[data-chapter]'))
      btn.disabled = Number(btn.dataset.chapter) > saves.furthest
    if (!menu.open) menu.showModal()
    if (pausedFromShip) placeMenu()
    get('resume').focus({ preventScroll: true })
    sound()
  }
  function dismiss() {
    if (page === 'disconnect') play('local')
    else {
      close()
      returnToShip()
    }
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    dismiss()
  }
  get('resume').onclick = () => {
    if (page === 'disconnect') {
      link.detach()
      play('native')
    } else dismiss()
  }
  get('motion').onclick = () => {
    reduced = !reduced
    write('motion', reduced ? 'reduced' : 'full')
    sync()
  }
  function refreshTitle() {
    if (mode !== 'title') return
    saves.refresh()
    sync()
  }
  window.addEventListener('storage', refreshTitle)
  get('launch').onclick = () => {
    refreshTitle()
    play('native')
  }
  get('single').onclick = () => {
    refreshTitle()
    play('local')
  }
  get('popout').onclick = () => play('native')
  get('fresh').onclick = () => play(portrait.matches ? 'local' : 'native', create())
  get('inpage').onclick = () => play('local')
  get('restart').onclick = () =>
    play(mode === 'native' ? 'native' : 'local', create(starts[chapter(f.g.phase)]))
  get('again').onclick = () => play(mode === 'native' ? 'native' : 'local', create())
  get('return').onclick = title
  get('choose').onclick = get('selectScene').onclick = () => show('select')
  get('scenes').onclick = (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-chapter]')
    if (btn && !btn.disabled)
      play(mode === 'native' ? 'native' : 'local', create(starts[Number(btn.dataset.chapter)]))
  }
  get('how').onclick = () => show('how')
  get('restore').onclick = get('recall').onclick = () => link.recall(true)
  get('pause').onclick = () => show()
  get('adjust').onclick = () => {
    tools.hidden = !tools.hidden
    sync()
  }
  hint.onclick = () => {
    help = !help
    sync()
    returnToShip()
  }
  document.addEventListener('keydown', (e) => {
    if (!e.repeat && !e.altKey && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'm') {
      get('sound').click()
      return
    }
    if (paused || mode === 'title' || e.altKey || e.metaKey || e.ctrlKey) return
    if (f.g.phase === Phase.Home) return
    if (e.key === 'Escape' && f.g.phase !== Phase.Home) {
      e.preventDefault()
      show()
      return
    }
    if (e.key.toLowerCase() === 'h') {
      if (!e.repeat) hint.click()
      return
    }
    input.key(e)
  })
  window.onresize = () => {
    const old = f.s,
      s = station(innerWidth, innerHeight)
    input.cancel()
    if (mode === 'local') {
      f.b.x *= s.w / old.w
      f.b.y *= s.h / old.h
      f.b.w *= s.wide / old.wide
    }
    f.s = s
    pauseDrawn = false
    nextPaint = 0
    schedule()
    if (mode === 'local') input.fit()
    if (mode === 'native') link.refresh()
    suspend(f.g)
    if (waiting) showLastPosition()
  }
  document.addEventListener('visibilitychange', () => {
    nextPaint = 0
    schedule()
    prev = performance.now()
    acc = 0
    input.cancel()
    suspend(f.g)
    if (!document.hidden && mode === 'native') link.refresh()
    sound()
  })
  window.addEventListener('pagehide', () => link.detach())
  function updateHint(now: number) {
    const p = f.g.phase
    const visible = p !== Phase.Home && mode !== 'title'
    get('advice').hidden = !visible
    if (!visible) {
      f.guide = undefined
      return ''
    }
    if (shownChapter !== sceneChapter(f.g) || get('announce').textContent !== situation(f.g))
      identifyScene()
    const advice = (f.guide = coach(f, help))
    get('transmission').hidden = !advice.goal
    const edge = !tools.hidden && (advice.action === 'raise' || advice.action === 'lower')
    const note =
      error && now < until
        ? error
        : edge
          ? advice.action === 'raise'
            ? 'Use − to narrow the ship'
            : 'Use + to widen the ship'
          : !tools.hidden && p === Phase.FirstContact && !advice.action && advice.detail
            ? 'Use the arrows to move the ship'
            : advice.detail
    if (get('prompt').textContent !== advice.goal) get('prompt').textContent = advice.goal
    if (get('direction').textContent !== note) get('direction').textContent = note
    return help ? directions(f) : ''
  }
  function showLastPosition() {
    // Keep the traveler visible, even when the player minimized the
    // cabin halfway through a step. No input or simulation in the echo.
    const { b, s, g } = f,
      t = reduced ? 0 : g.clock
    const c = sky.c
    sky.reset(s.w, s.h)
    drawStation(sky, f, t, reduced, false)
    if (!coversStation(b, s)) {
      inside.reset(b.w, b.h)
      drawCabin(inside, f, t, reduced)
      c.save()
      c.globalAlpha = 0.76
      c.drawImage(inside.c.canvas, b.x, b.y, b.w, b.h)
      c.setLineDash([5, 6])
      c.lineWidth = 1.5
      c.strokeStyle = '#ffe6b6'
      c.strokeRect(b.x, b.y, b.w, b.h)
      c.restore()
    }
    const button = get('restore')
    button.style.left = clamp(b.x + b.w * 0.5, 104, s.w - 104) + 'px'
    button.style.top = clamp(b.y + b.h * 0.22, 88, s.h - 112) + 'px'
    button.hidden = false
  }
  function render(time: number) {
    queued = false
    if (finale === 'complete' || document.hidden) return
    schedule()
    // A 240 Hz display otherwise paints each fixed simulation step four
    // times and queues four identical cabin messages. Let input cut in.
    const moved = input.consumeMove()
    if (time < nextPaint - 0.65 && !moved) return
    const period = 1000 / 60
    nextPaint = Math.min(time + period, Math.max(time, nextPaint + period))
    const stalled = time - prev > 220
    const dt = stalled ? 0 : clamp((time - prev) * 0.001, 0, 0.08)
    prev = time
    const native = mode === 'native',
      title = mode === 'title'
    const b = native ? link.pose() : f.b
    const usable = b && !(native && coversStation(b, f.s))
    if (stalled || (native && !usable && f.g.phase !== Phase.Home)) {
      suspend(f.g)
      acc = 0
    }
    // A minimized window is still part of this crossing. Freeze it in
    // place until both pages can see the same instant again.
    const resting = native && !b && f.g.phase !== Phase.Home && link.resting()
    if (waiting !== resting) {
      waiting = resting
      if (waiting) {
        showLastPosition()
        get('advice').hidden = false
        get('transmission').hidden = false
        get('prompt').textContent = 'Ship out of view'
        get('direction').textContent = 'Restore the ship or choose One window in Pause.'
      } else {
        get('restore').hidden = true
        if (!b) link.refresh()
      }
      sound()
    }
    if (waiting) return
    if (native && !b && !paused && link.lost() && f.g.phase !== Phase.Home) show('disconnect')
    const g = f.g
    // Once airborne, dragging the glass can reveal another part of
    // the sky, but can no longer steer the departing passengers.
    if (b && (g.phase !== Phase.Home || (g.age < liftOff && usable))) f.b = b
    if (!paused && (usable || title || g.phase === Phase.Home) && !document.hidden) {
      if (title) g.clock += dt
      else {
        acc += dt
        const teeth = g.teeth
        while (acc >= 1 / 60) {
          step(f, 1 / 60, reduced)
          audio.update(f, reduced)
          acc -= 1 / 60
        }
        if (g.phase !== previousPhase || teeth !== g.teeth) {
          // A hint belongs to the move that prompted it. Keep it through
          // a broken crossing or a partial pull, then let the next scene
          // make its own case before offering another direction.
          if (g.phase !== previousPhase) help = false
          saves.save(g)
          previousPhase = g.phase
          if (g.phase === Phase.Home) {
            shortEnding = reduced
            tools.hidden = true
            input.cancel()
          }
          sync()
        }
        if (g.phase === Phase.Home) advanceEnding(b ?? f.b)
      }
    }
    const still = reduced || shortEnding
    const t = still ? 0 : g.clock,
      tip = updateHint(time)
    const ending = g.phase === Phase.Home && !get('finalView').hidden
    if ((!paused || !pauseDrawn) && !ending) {
      sky.reset(f.s.w, f.s.h)
      // Keep only the last opening pose before the handoff for How it works.
      // The drawings can be rebuilt from this frame without saving a replay.
      if (g.phase === Phase.FirstContact && !g.broken && g.travel >= 0.42 && g.travel < 0.5)
        exposure = { frame: structuredClone(f), reduced: still }
      drawStation(sky, f, t, still, title)
      // Closing or minimizing the ship in the last seconds shouldn't
      // hide the catch. Continue it on the station at its last position.
      if (native && g.phase === Phase.Home && !b && finale === 'aboard' && g.age < liftOff) {
        inside.reset(f.b.w, f.b.h)
        drawCabin(inside, f, t, still)
        sky.c.drawImage(inside.c.canvas, f.b.x, f.b.y, f.b.w, f.b.h)
      }
      if (mode === 'local' && !cabin.hidden) {
        const b = f.b
        inside.reset(b.w, b.h)
        drawCabin(inside, f, t, still)
        guide(f)
      }
    }
    pauseDrawn = paused
    if (native && finale === 'aboard' && (!paused || time - lastTransmission > 400)) {
      const sideBySide = paused && pausedFromShip && placeMenu()
      link.draw({
        frame: f,
        viewport: g.phase === Phase.Home && b ? b : undefined,
        reduced: still,
        paused,
        sideBySide,
        hint: tip,
      })
      lastTransmission = time
    }
    if (import.meta.env.DEV && location.search.includes('debug'))
      host.dataset.frame = JSON.stringify(f)
  }
  sync()
  sound()
  if (new URLSearchParams(location.search).has('resume')) {
    history.replaceState(null, '', location.pathname)
    play('local')
  }
}
