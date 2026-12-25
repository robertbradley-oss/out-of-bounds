import { chromium, firefox, webkit } from 'playwright'
import { checkSite, preview } from './site.mjs'
import assert from 'node:assert/strict'
import { station, geometry, create } from '../src/world.ts'
import { lifecycle } from './lifecycle.mjs'
import { checkSound } from './sound.mjs'

const channel = process.env.NATIVE
const engine = { chromium, firefox, webkit }[process.env.ENGINE || 'chromium']
if (!engine || (channel && engine !== chromium))
  throw new Error(
    'Use Chromium for native windows, or set ENGINE to chromium, webkit or firefox for one window.',
  )
const browser = await engine.launch({
  headless: !channel,
  channel,
  args: channel
    ? [
        '--start-maximized',
        ...(process.env.SCALE ? ['--force-device-scale-factor=' + Number(process.env.SCALE)] : []),
      ]
    : [],
})
const { server, url } = await preview()
console.log('Browser under test', channel || engine.name(), browser.version())
const engineErrors = []
const capture = process.env.CAPTURE
const sizes = channel
  ? [[0, 0]]
  : engine !== chromium
    ? [[1366, 768]]
    : [
        [1366, 768],
        [390, 844],
      ]
function watch(page) {
  page.on('pageerror', (error) => engineErrors.push(error.message))
  page.on('console', (event) => {
    if (event.type() === 'error') engineErrors.push(event.text() + ' ' + event.location().url)
  })
}
const metrics = (p) =>
  p.evaluate(() => {
    const border = Math.max(0, (outerWidth - innerWidth) * 0.5)
    return {
      x: screenX + border,
      y: screenY + outerHeight - innerHeight - border,
      w: innerWidth,
      h: innerHeight,
    }
  })
async function rescue([width, height]) {
  const mobile = width === 390
  const context = await browser.newContext({
    viewport: channel ? null : { width, height },
    isMobile: mobile,
    hasTouch: mobile,
  })
  context.on('page', watch)
  const a = await context.newPage()
  a.setDefaultTimeout(7300)
  const keys = !!process.env.KEYS && !mobile
  // Use the browser's tab order, including within the two modal menus.
  async function activate(id) {
    if (!keys) return a.locator(id).click()
    const item = a.locator(id)
    await item.waitFor()
    for (let i = 0; i < 22; i++) {
      if (await item.evaluate((node) => node === document.activeElement)) {
        await a.keyboard.press('Enter')
        return
      }
      await a.keyboard.press('Tab')
    }
    assert.fail('Unable to reach ' + id + ' by keyboard')
  }
  await a.goto(url)
  await activate('#sound')
  const next = channel ? context.waitForEvent('page') : null
  await activate(channel ? '#launch' : '#single')
  const child = next && (await next)
  const cdp = child && !keys && (await context.newCDPSession(child))
  const touch = mobile ? await context.newCDPSession(a) : null
  const stationBounds = await metrics(a)
  const s = station(stationBounds.w, stationBounds.h)
  const el = a.locator('#cabin')
  const cabinPage = child || a
  const cue = cabinPage.locator('#cue')
  const grip = cabinPage.locator('#pull')
  const edge = cabinPage.locator('.size')
  async function contactPoint() {
    const label = await grip.boundingBox()
    if (label) return label
    const bar = await edge.boundingBox()
    assert.ok(bar)
    return { x: bar.x + bar.width - 27, y: bar.y + bar.height * 0.61 - 8, width: 20, height: 16 }
  }
  async function box() {
    if (!child) {
      const box = await el.boundingBox()
      return { ...box, w: box.width, h: box.height }
    }
    const m = await metrics(child)
    return { ...m, x: m.x - stationBounds.x, y: m.y - stationBounds.y }
  }
  async function place(x, y, w) {
    const b = await box()
    if (child && keys) {
      // OS moves can be coalesced and rounded. Observe the real result
      // after each press. No window bounds commands in this route.
      async function nudge(axis, target, less, more) {
        for (let i = 0; i < 110; i++) {
          const diff = target - (await box())[axis]
          if (Math.abs(diff) < 4) return
          await child.keyboard.press(
            (Math.abs(diff) < 13 ? 'Shift+' : '') + (diff < 0 ? less : more),
          )
          await child.waitForTimeout(31)
        }
        assert.fail('Native key did not reach ' + axis + ' ' + target)
      }
      if (w) await nudge('w', w, '-', '=')
      else {
        await nudge('x', x, 'ArrowLeft', 'ArrowRight')
        await nudge('y', y, 'ArrowUp', 'ArrowDown')
      }
      return
    }
    if (cdp) {
      const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget')
      const left = Math.round(bounds.left + x - b.x),
        top = Math.round(bounds.top + y - b.y)
      const width = Math.round(bounds.width + (w ?? b.w) - b.w)
      await cdp.send('Browser.setWindowBounds', {
        windowId,
        bounds: w ? { left, top, width } : { left, top },
      })
      await a.waitForTimeout(115)
    } else {
      // Exercise the visible direction label itself, including its nested arrow.
      const handle = w && (await contactPoint())
      const mx = handle ? handle.x + handle.width * 0.5 : b.x + b.w * 0.46,
        my = handle ? handle.y + handle.height * 0.5 : b.y + 15
      if (touch) {
        const send = (type, points) =>
          touch.send('Input.dispatchTouchEvent', { type, touchPoints: points })
        await send('touchStart', [{ x: mx, y: my }])
        for (let i = 1; i <= 7; i++)
          await send('touchMove', [
            { x: mx + ((w ? w - b.w : x - b.x) * i) / 7, y: my + ((y - b.y) * i) / 7 },
          ])
        await send('touchEnd', [])
        await a.waitForTimeout(100)
        return
      }
      if (keys) {
        const stride = 0.27 * s.unit
        async function nudge(delta, down, up) {
          for (let i = 0; i < Math.round(Math.abs(delta) / stride); i++)
            await a.keyboard.press(delta < 0 ? down : up)
        }
        if (w) {
          for (let i = 0; i < Math.ceil(Math.abs(w - b.w) / stride); i++)
            await a.keyboard.press(w < b.w ? '-' : '=')
        } else {
          await nudge(x - b.x, 'ArrowLeft', 'ArrowRight')
          await nudge(y - b.y, 'ArrowUp', 'ArrowDown')
        }
        return
      }
      await a.mouse.move(mx, my)
      await a.mouse.down()
      await a.mouse.move(mx + (w ? w - b.w : x - b.x), my + y - b.y, { steps: 7 })
      await a.mouse.up()
    }
  }
  async function target(phase) {
    const b = await box(),
      g = create(phase)
    const { x, dy } = geometry({ s, b, g })
    await place(x + s.unit * 0.19, b.y - dy)
  }
  async function resize(w) {
    const b = await box()
    // For a real popup, test the grip's resize handler while the pointer
    // stays inside the window. Outward movement still uses window bounds.
    if (child && !keys && w < b.w) {
      const handle = await contactPoint()
      assert.ok(handle)
      const x = handle.x + handle.width / 2
      const y = handle.y + handle.height / 2
      await child.mouse.move(x, y)
      await child.mouse.down()
      await child.mouse.move(x + w - b.w, y)
      await child.mouse.up()
      return
    }
    await place(b.x, b.y, w)
  }
  async function state(n) {
    try {
      await a.locator('#game[data-phase="' + n + '"]').waitFor()
    } catch (e) {
      console.error(
        'Expected phase',
        n,
        'Observed',
        await a.locator('#game').getAttribute('data-phase'),
        await a.locator('#advice').textContent(),
        s,
        await box(),
        engineErrors,
      )
      if (capture) await a.screenshot({ path: capture + '/failure.png' })
      throw e
    }
    await a.waitForTimeout(205)
    if (capture) {
      await a.screenshot({ path: capture + '/' + (channel || width) + '-' + n + '.png' })
      if (child && !child.isClosed())
        await child.screenshot({ path: capture + '/' + channel + '-cab-' + n + '.png' })
    }
  }
  if (child) await child.waitForSelector('#banner', { state: 'hidden', timeout: 6000 })
  await state(0)
  assert.ok(await cue.isHidden())
  // Native startup may deliver one last move as the browser settles.
  await a
    .locator('#direction')
    .filter({ hasText: /top bar/ })
    .waitFor({ timeout: 3000 })
  await cabinPage.keyboard.press('h')
  await cue.waitFor()
  assert.match(await cue.innerText(), /Drag .*(left|up|down|right)/)
  assert.ok(await grip.isHidden())
  await cabinPage.keyboard.press('h')
  await cue.waitFor({ state: 'hidden' })
  await target(0)
  await cue.filter({ hasText: 'Hold still' }).waitFor({ timeout: 2500 })
  await state(1)
  assert.ok(await cue.isHidden())
  const reloaded = !child && !mobile
  if (reloaded) {
    await a.reload()
    await activate('#single')
    await a.locator('#game[data-phase="1"]').waitFor()
  }
  await target(1)
  await state(2)
  await target(2)
  await state(3)
  await target(3)
  await state(4)
  assert.ok(await edge.isVisible())
  assert.ok(await grip.isHidden())
  assert.equal(await a.locator('#direction').innerText(), '')
  await cabinPage.keyboard.press('h')
  await a
    .locator('#direction')
    .filter({ hasText: /striped edge left/ })
    .waitFor()
  await grip.waitFor()
  assert.equal(await grip.textContent(), 'Drag edge left')
  if (child) {
    assert.ok(await child.locator('.native-grip').isHidden())
    assert.match(await cue.innerText(), /Hold −/)
  }
  await cabinPage.keyboard.press('h')
  await grip.waitFor({ state: 'hidden' })
  if (!keys && !child) {
    const { x, y, width, height } = await contactPoint()
    const b = await box()
    await a.mouse.move(x + width / 2, y + height / 2)
    await a.mouse.down()
    await a.mouse.move(x + width / 2, y - 40, { steps: 8 })
    await a.mouse.up()
    assert.ok(await edge.evaluate((node) => node.classList.contains('resistance')))
    assert.equal((await box()).w, b.w)
  }
  await resize(s.narrow)
  await state(5)
  assert.ok(await grip.isHidden())
  await target(5)
  await state(6)
  await a.waitForTimeout(470)
  // When the bridge returns the reservoir should still reach the far
  // piston. A clip at 49.5% used to expose the sky beneath the engine.
  // Sample the water above the lower rod, clear of the jet and wall.
  const visible = await cabinPage.locator('#inside').evaluate((canvas) => {
    const { width: w, height: h } = canvas
    const { data } = canvas
      .getContext('2d')
      .getImageData(
        Math.floor(w * 0.78),
        Math.floor(h * 0.88),
        Math.floor(w * 0.1),
        Math.floor(h * 0.04),
      )
    let water = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 1] - data[i] > 28 && data[i + 2] - data[i] > 36) water++
    }
    return (water * 4) / data.length
  })
  assert.ok(visible > 0.55, 'Water missing behind the engine: ' + visible)
  const hook = await box()
  if (touch) await place(hook.x, hook.y + 120)
  else if (child && keys && process.env.SCALE) {
    // A scaled desktop may not have space for one long stroke. Keep the
    // popup on this display and exercise repeated short pulls instead.
    const stroke = s.w * 0.093
    for (let i = 0; i < 3; i++) {
      if (i) await place(hook.x, hook.y)
      await place(hook.x + stroke, hook.y)
      const current = await box()
      assert.ok(
        Math.abs(current.w - hook.w) <= 3 && Math.abs(current.h - hook.h) <= 3,
        'Native arrows should translate the ship without resizing it',
      )
    }
  } else if (child && process.env.SCALE) {
    // Stay on the station display. With --force-device-scale-factor a
    // far-edge jump can transfer to the next monitor even when most of
    // the window appears to be on the first. A transfer must earn nothing.
    const display = () =>
      child.evaluate(() => [screen.availLeft, screen.availTop, devicePixelRatio])
    const before = await display()
    await place(hook.x + s.w * 0.252, hook.y)
    assert.deepEqual(await display(), before)
  } else await place(s.w - hook.w - 6, hook.y)
  await state(7)
  await target(7)
  await state(8)
  // A hint to find the astronaut mustn't announce the next passenger.
  await cabinPage.keyboard.press('h')
  await a.locator('#hint[aria-pressed="true"]').waitFor()
  await target(8)
  await state(9)
  assert.equal(await a.locator('#hint').getAttribute('aria-pressed'), 'false')
  assert.equal(await a.locator('#direction').textContent(), '')
  assert.ok(await a.locator('#transmission').isHidden())
  if (mobile) {
    // Tap controls offer a way to play without dragging. Enabling them
    // must not turn on explicit help, especially here.
    const toggle = a.getByRole('button', { name: 'Ship controls' })
    await toggle.tap()
    await a.locator('#wide').waitFor({ timeout: 1000 })
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true')
    await a.waitForTimeout(190)
    assert.equal(await a.locator('#hint').getAttribute('aria-pressed'), 'false')
    assert.equal(await a.locator('#direction').textContent(), '')
    assert.ok(await a.locator('#transmission').isHidden())
    assert.ok(await grip.isHidden())
    await toggle.tap()
    await a.locator('#wide').waitFor({ state: 'hidden', timeout: 1000 })
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  }
  // The second use leaves room to infer the inverse. Verify that the
  // player can still request an immediate direction in either window.
  assert.ok(await grip.isHidden())
  await cabinPage.keyboard.press('h')
  await grip.filter({ hasText: 'Drag edge right' }).waitFor()
  assert.equal(await grip.textContent(), 'Drag edge right')
  const clearance = await edge.evaluate((handle) => {
    const stripes = getComputedStyle(handle, '::before')
    const left =
      handle.getBoundingClientRect().right - parseFloat(stripes.right) - parseFloat(stripes.width)
    return left - handle.querySelector('#pull svg').getBoundingClientRect().right
  })
  assert.ok(clearance >= 4, 'The grip hides the widening arrow at the end of its 4px animation')
  await resize(s.wide)
  await state(10)
  assert.equal(await a.locator('#hint').getAttribute('aria-pressed'), 'false')
  await target(10)
  await state(11)
  assert.ok(await grip.isHidden())
  await cabinPage.keyboard.press('h')
  await grip.filter({ hasText: 'Drag edge left' }).waitFor()
  assert.equal(await grip.textContent(), 'Drag edge left')
  await resize(s.narrow)
  await state(12)
  await a.locator('#ending').waitFor({ timeout: 14000 })
  await a.waitForTimeout(1600)
  if (capture) await a.screenshot({ path: capture + '/' + (channel || width) + '-end.png' })
  await activate('#how')
  const exposure = a.locator('#exposure')
  // A checkpoint can restore the scene, but never a personal frame.
  await exposure.locator('.caption').waitFor()
  const expected = reloaded ? 'From the recording' : 'Your first crossing'
  assert.ok((await exposure.locator('.caption').textContent()).includes(expected))
  const slider = exposure.getByRole('slider')
  const snapshot = await a.evaluate(() => JSON.stringify(localStorage))
  await slider.press('End')
  assert.equal(await slider.getAttribute('aria-valuetext'), 'Apart')
  await slider.press('Home')
  assert.equal(await slider.getAttribute('aria-valuetext'), 'Joined')
  assert.equal(await a.evaluate(() => JSON.stringify(localStorage)), snapshot)
  if (capture) await a.screenshot({ path: capture + '/' + (channel || width) + '-step.png' })
  await activate('#resume')
  if (keys) {
    // How it works is last in the document. Forward Tab can enter
    // browser chrome. Verify dialog focus return and step back once.
    await a.locator('#how:focus').waitFor()
    await a.keyboard.press('Shift+Tab')
    await a.locator('#selectScene:focus').waitFor()
  }
  await activate('#selectScene')
  await activate('[data-chapter="2"]')
  await a.locator('#game[data-phase="3"]').waitFor()
  await context.close()
  console.log(
    'All twelve transitions, ending and chapter selection verified',
    channel || width,
    keys ? 'keyboard' : touch ? 'touch' : channel ? 'window geometry and grip drag' : 'pointer',
  )
}
try {
  if (!channel && engine === chromium) await checkSite(browser, url, watch)
  if (!process.env.ONLY_RECOVERY) for (const pair of sizes) await rescue(pair)
  if (!channel) {
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1180, height: 720 },
    })
    const p = await context.newPage()
    watch(p)
    p.setDefaultTimeout(4500)
    await p.addInitScript(() => {
      window.open = () => null
    })
    await p.goto(url)
    await p.locator('#launch').click()
    await p.locator('#game[data-mode="local"][data-reduced="true"]').waitFor()
    await p
      .locator('#direction')
      .filter({ hasText: /blocked/ })
      .waitFor()
    await p.locator('#adjust').click()
    await p.locator('#narrow').click()
    await p.keyboard.press('Escape')
    await p.locator('#motion').click()
    await p.locator('#restart').click()
    await p.locator('#game[data-reduced="false"]').waitFor()
    await p.locator('#hint').click()
    await p.locator('#direction').filter({ hasText: /Move/ }).waitFor()
    await context.close()
    console.log('Blocked popup, reduced motion, hints and restart verified')
    await lifecycle(browser, url, watch)
    if (engine === chromium) await checkSound(browser, url, watch)
  }
  assert.deepEqual(engineErrors, [])
} finally {
  await browser.close()
  await server.close()
}
