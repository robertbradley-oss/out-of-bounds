import assert from 'node:assert/strict'

const key = 'out-of-bounds-v1'
const phase = (page, n) => page.locator('#game[data-phase="' + n + '"]').waitFor()
const read = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
const press = async (page, name, count) => {
  for (let i = 0; i < count; i++) await page.keyboard.press(name)
}

// Exercise the public controls and the versioned save boundary. No hooks
// into the renderer, clock or live game state are needed to stage a rescue.
export async function lifecycle(browser, url, watch) {
  async function station(n, teeth = 0, reducedMotion = 'reduce') {
    const ctx = await browser.newContext({ viewport: { width: 1350, height: 805 }, reducedMotion })
    ctx.setDefaultTimeout(6500)
    ctx.on('page', watch)
    const page = await ctx.newPage()
    await page.goto(url)
    await page.evaluate(
      ({ key, phase, teeth }) => {
        localStorage.setItem(key, JSON.stringify({ version: 1, phase, teeth }))
        localStorage.setItem('sound', 'off')
      },
      { key, phase: n, teeth },
    )
    await page.reload()
    await page.locator('#single').click()
    await phase(page, n)
    return page
  }
  // The next pointermove cannot wind the cable with coordinates from a
  // previous viewport, even when Chrome retains pointer capture.
  const p = await station(6)
  const box = () => p.locator('#cabin').boundingBox()
  const start = await box()
  await p.mouse.move(start.x + 50, start.y + 20)
  await p.mouse.down()
  await p.mouse.move(start.x + 55, start.y + 25)
  await p.setViewportSize({ width: 850, height: 580 })
  await p.waitForFunction(
    () => innerWidth === 850 && document.getElementById('cabin').offsetWidth < 300,
  )
  const scaled = await box()
  await p.mouse.move(start.x + 56, start.y + 25)
  await p.mouse.up()
  await p.waitForTimeout(600)
  assert.ok(Math.abs((await box()).x - scaled.x) < 2)
  assert.deepEqual(await read(p), { version: 1, phase: 6, teeth: 0 })
  await p.context().close()

  const tap = await station(0)
  await tap.locator('#adjust').click()
  const x = async () => (await tap.locator('#cabin').boundingBox()).x
  const left = tap.locator('#left')
  const first = await x()
  await left.click()
  const single = first - (await x())
  assert.ok(single > 0)
  await tap.evaluate(() =>
    document.addEventListener(
      'pointerup',
      () => {
        window.beforeClick = document.getElementById('cabin').getBoundingClientRect().x
      },
      { capture: true, once: true },
    ),
  )
  await left.hover()
  await tap.mouse.down()
  await tap.waitForFunction(
    (first) => document.getElementById('cabin').getBoundingClientRect().x < first,
    first - single,
  )
  await tap.mouse.up()
  const held = await tap.evaluate(() => window.beforeClick)
  assert.equal(await x(), held, 'release must not add a step')
  await tap.locator('#right').click()
  assert.ok(Math.abs((await x()) - held - single) <= 1)
  await tap.locator('#right').focus()
  await tap.keyboard.press('Escape')
  await tap.locator('#resume:focus').waitFor()
  await tap.keyboard.press('Escape')
  await tap.locator('#right:focus').waitFor()
  await tap.keyboard.press('h')
  await tap.locator('#hint[aria-pressed="true"]').waitFor()
  await tap.keyboard.press('h')
  await tap.locator('#hint[aria-pressed="false"]').waitFor()
  await tap.context().close()
  console.log('Single taps, held movement, release, help and focus return verified')

  // A returning player needs both the reason for the trip and a way
  // back into it. Check real button bounds before any automated scroll.
  const returning = await station(5)
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [480, 320],
  ]) {
    await returning.setViewportSize({ width, height })
    await returning.keyboard.press('Escape')
    const dialog = returning.getByRole('dialog', { name: 'Paused' })
    await dialog.waitFor()
    const objective = await returning.locator('#situation').innerText()
    assert.match(objective, /engine has power/i)
    assert.equal(await returning.locator('#announce').textContent(), objective)
    async function checkControls(count) {
      const buttons = returning.locator('#menu button:visible')
      const inside = await buttons.evaluateAll((items) => {
        const menu = document.querySelector('dialog').getBoundingClientRect()
        return items.filter((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.height >= 44 &&
            r.top >= menu.top &&
            r.bottom <= menu.bottom &&
            r.left >= menu.left &&
            r.right <= menu.right &&
            r.top >= 0 &&
            r.bottom <= innerHeight
          )
        }).length
      })
      assert.equal(inside, count, 'visible controls on ' + width + ' × ' + height)
    }
    await checkControls(6)
    await returning.locator('#choose').click()
    await checkControls(7)
    await returning.locator('#resume').click()
    await phase(returning, 5)
  }
  await returning.context().close()
  console.log('Restored objective and short-screen pause and chapter controls verified')

  const a = await station(6, 1)
  const b = await a.context().newPage(),
    title = await a.context().newPage()
  await b.goto(url)
  await b.locator('#single').click()
  await title.goto(url)
  await a.bringToFront()
  await press(a, 'ArrowRight', 8)
  await phase(a, 7)
  await b.bringToFront()
  await press(b, 'ArrowRight', 4)
  await b.locator('#direction').filter({ hasText: '2 of 3' }).waitFor()
  assert.equal((await read(b)).phase, 7)
  await title.bringToFront()
  await title.locator('#single').click()
  await phase(title, 7)
  await title.keyboard.press('Escape')
  await title.locator('#restart').click()
  await phase(title, 5)
  assert.equal((await read(title)).phase, 5)
  await title.context().close()
  console.log('Resized drag, separate active saves, older title and explicit replay verified')

  for (const first of ['no-preference', 'reduce']) {
    const page = await station(11, 0, first)
    await press(page, '-', 16)
    await phase(page, 12)
    if (first === 'reduce') await page.locator('#ending').waitFor()
    else await page.waitForTimeout(1900)
    await page.emulateMedia({ reducedMotion: first === 'reduce' ? 'no-preference' : 'reduce' })
    await page.waitForTimeout(250)
    await page.locator('#again:focus').waitFor({ timeout: 1500 })
    assert.equal(await page.locator('#cabin').isHidden(), true)
    await page.keyboard.press('Enter')
    await phase(page, 0)
    assert.equal((await read(page)).phase, 0)
    await page.context().close()
  }
  console.log('Both motion preference changes at completion, focus and replay verified')
}
