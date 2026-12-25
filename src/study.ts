import { crossingPosition } from './world'
import { recordedStep, type Exposure } from './step'
import { drawStation } from './station'
import { drawCabin } from './cabin'
import { dusk, pier, hull } from './vista'
import { Pen } from './ink'
import { icon } from './ui'
import './study.css'

// Two close-ups in the original coordinate systems. Only the paper
// moves when the reader pulls them apart. The clock stays on one tick.
function print(canvas: HTMLCanvasElement, shot: Exposure, cabin: boolean) {
  const { frame: f, reduced } = shot
  const { b, s, g } = f
  const d = new Pen(canvas)
  const scale = 448 / s.unit
  const t = reduced ? 0 : g.clock
  const left = cabin ? 0 : b.x
  const deck = crossingPosition(f).lip - (cabin ? b.y : 0)
  d.c.save()
  d.c.setTransform(scale, 0, 0, scale, (cabin ? 0 : 840) - left * scale, 635 - deck * scale)
  d.c.lineCap = d.c.lineJoin = 'round'
  if (cabin) drawCabin(d, f, t, reduced)
  else drawStation(d, f, t, reduced, false)
  d.c.restore()
}

const tenths = (x: number) => Math.round(Number(x.toFixed(1)) * 10)
const number = (x: number) => String(tenths(x) / 10).replace('-', '−')
export function study(container: HTMLElement, own?: Exposure) {
  const shot = own ?? recordedStep()
  const { frame } = shot
  const x = crossingPosition(frame).x
  const offset = frame.b.x
  const local = x - offset
  const equal = tenths(x) - tenths(offset) === tenths(local)
  const origin = own ? 'Your first crossing' : 'From the recording'
  const notes =
    location.hostname === 'robertbradley-oss.github.io'
      ? '<a href="https://github.com/robertbradley-oss/out-of-bounds/blob/main/BUILD-NOTES.md" rel="noreferrer">Inside the crossing ↗</a>'
      : ''
  container.innerHTML = `
    <div class="caption">${icon('star')} ${origin} <span>Tick ${Math.round(frame.g.clock * 60)}</span></div>
    <div class="proof">
      <canvas width="1680" height="810" aria-hidden="true"></canvas>
      <div class="pane"><canvas width="840" height="810" aria-hidden="true"></canvas></div>
      <div class="rule" aria-hidden="true"><i>↔</i></div>
      <input type="range" min="0" max="100" step="1" value="0" aria-label="Separate the two drawings" aria-describedby="explanation" />
    </div>
    <div class="numbers" role="group" aria-label="Horizontal positions in CSS pixels">
      <div>Station x<b>${number(x)}</b></div><span>−</span>
      <div>Cabin edge<b>${number(offset)}</b></div><span>${equal ? '=' : '≈'}</span>
      <div>Cabin x<b>${number(local)} px</b></div>
    </div>
    <p id="explanation">The station draws the whole astronaut. The cabin draws the same pose relative to its left edge. ${
      own
        ? 'Slide the two views together and the outlines meet.'
        : 'The center is still outside. One boot is already in.'
    }</p>
    <div class="study-actions"><button type="button">Separate the drawings</button>${notes}</div>`
  const [stationPrint, cabinPrint] = container.querySelectorAll('canvas')
  const paint = () => {
    if (!container.contains(stationPrint)) return
    print(stationPrint, shot, false)
    print(cabinPrint, shot, true)
  }
  paint()
  if (![dusk, pier, hull].every((image) => image.complete)) {
    void Promise.allSettled([dusk, pier, hull].map((image) => image.decode())).then(paint)
  }
  const slider = container.querySelector('input')!
  const toggle = container.querySelector('button')!
  function reveal() {
    const value = slider.valueAsNumber
    container.style.setProperty('--separation', value * 0.29 + '%')
    slider.setAttribute(
      'aria-valuetext',
      value === 0 ? 'Joined' : value === 100 ? 'Apart' : value + '% apart',
    )
    toggle.textContent = value >= 50 ? 'Join the drawings' : 'Separate the drawings'
  }
  slider.oninput = reveal
  toggle.onclick = () => {
    slider.value = slider.valueAsNumber < 50 ? '100' : '0'
    reveal()
  }
  reveal()
}

export function openStudy(host: HTMLElement) {
  document.title = 'Anatomy of a single step · Out of Bounds'
  host.className = 'inspection'
  host.innerHTML = `<article class="study">
    <div class="brief"><h1>Anatomy of a single step</h1><p>One frozen frame. Pull the gold line right and watch the front boot.</p></div>
    <section id="exposure"></section>
    <a class="back" href="./">Play Out of Bounds here! ${icon('arrow')}</a>
  </article>`
  study(host.querySelector('section')!)
}
