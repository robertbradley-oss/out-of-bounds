import assert from 'node:assert/strict'
import { station } from '../src/world.ts'

// Delayed geometry and a departing popup don't surface in one-window tests.
// Observe the real message boundary and paint calls without a test API in the game.
export async function checkWindowLink(browser, url, watch) {
  const pageAt = async (phase, teeth = 0) => {
    const ctx = await browser.newContext({ viewport: null })
    ctx.setDefaultTimeout(5500)
    ctx.on('page', watch)
    await ctx.addInitScript(() => {
      const post = MessagePort.prototype.postMessage
      window.oldReports = 0
      MessagePort.prototype.postMessage = function (data, ...rest) {
        if (data?.type === 'pose' && window.delayReports) {
          window.oldReports++
          data = { ...data, when: data.when - 850 }
        }
        return post.call(this, data, ...rest)
      }
      const draw = CanvasRenderingContext2D.prototype.drawImage
      window.recoveredFrames = 0
      CanvasRenderingContext2D.prototype.drawImage = function (source, ...rest) {
        if (this.canvas.id === 'sky' && source.id === 'inside') window.recoveredFrames++
        return draw.call(this, source, ...rest)
      }
    })
    const page = await ctx.newPage()
    await page.goto(url)
    await page.evaluate(
      ({ phase, teeth }) => {
        localStorage.setItem('out-of-bounds-v1', JSON.stringify({ version: 1, phase, teeth }))
        localStorage.setItem('sound', 'off')
      },
      { phase, teeth },
    )
    await page.reload()
    const next = page.waitForEvent('popup')
    await page.locator('#launch').click()
    const ship = await next
    await ship.locator('#game[data-phase="' + phase + '"]').waitFor()
    const cdp = await ctx.newCDPSession(ship)
    const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget')
    const set = (bounds) => cdp.send('Browser.setWindowBounds', { windowId, bounds })
    const screen = station(...(await page.evaluate(() => [innerWidth, innerHeight])))
    await page.waitForTimeout(520)
    return { page, ship, screen, bounds, set, ctx }
  }
  {
    const { page, ship, screen, bounds, set, ctx } = await pageAt(6, 1)
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('out-of-bounds-v1')))
    const check = async (teeth) => assert.deepEqual(await save(), { version: 1, phase: 6, teeth })
    await check(1)
    await ship.evaluate(() => {
      window.delayReports = true
    })
    await set({ left: bounds.left + Math.round(screen.w * 0.14) })
    await page.waitForTimeout(650)
    assert.ok(await ship.evaluate(() => window.oldReports >= 2))
    await check(1)
    await ship.evaluate(() => {
      window.delayReports = false
    })
    await page.waitForTimeout(440)
    await check(1)
    // A fresh report establishes an origin. It is still possible to
    // wind the winch by taking up the slack and pulling a second time.
    await set({ left: bounds.left })
    await page.waitForTimeout(240)
    await set({ left: bounds.left + Math.round(screen.w * 0.095) })
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('out-of-bounds-v1')).teeth === 2,
    )
    await ship.reload()
    await ship.locator('#game[data-phase="6"]').waitFor()
    await check(2)
    await ctx.close()
  }
  {
    const { page, ship, screen, bounds, set, ctx } = await pageAt(11)
    const border = await ship.evaluate(() => outerWidth - innerWidth)
    await set({ width: screen.narrow + border })
    await page.locator('#game[data-phase="12"]').waitFor()
    await ship.close()
    await page.waitForFunction(() => window.recoveredFrames > 3)
    await page.locator('#again:focus').waitFor({ timeout: 14000 })
    assert.equal(
      await page.locator('#announce').textContent(),
      'Home. Two lights in the same window.',
    )
    await ctx.close()
  }
  console.log(
    'Stale geometry, fresh movement, winch reload and closing the ship during boarding verified',
  )
}
