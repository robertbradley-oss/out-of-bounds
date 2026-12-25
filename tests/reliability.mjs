import { chromium } from 'playwright'
import { preview } from './site.mjs'
import { checkWindowLink } from './window-link.mjs'
import { station } from '../src/world.ts'
import assert from 'node:assert/strict'

const { server, url } = await preview()
const errors = []
const metrics = (p) =>
  p.evaluate(() => {
    const border = Math.max(0, (outerWidth - innerWidth) / 2)
    return {
      left: screenX + border,
      top: screenY + outerHeight - innerHeight - border,
      w: innerWidth,
      h: innerHeight,
    }
  })
async function check(channel) {
  const browser = await chromium.launch({ channel, headless: false, args: ['--start-maximized'] })
  try {
    const ctx = await browser.newContext({ viewport: null })
    const watch = (page) => {
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push([msg.text(), msg.location().url])
      })
    }
    ctx.on('page', watch)
    const page = await ctx.newPage()
    await page.goto(url)
    await page.locator('#sound').click()
    const start = async (id) => {
      const next = ctx.waitForEvent('page', { timeout: 5500 })
      await page.locator('#' + id).click()
      const popup = await next
      await popup.locator('#banner').waitFor({ state: 'hidden', timeout: 5000 })
      return popup
    }
    let popup = await start('launch')
    const a = await metrics(page),
      s = station(a.w, a.h)
    // Escape in a native ship may leave it in front of the station.
    // The second keypress must work in whichever window receives it.
    const menu = page.locator('dialog[open]')
    const resume = popup.getByRole('button', { name: 'Resume' })
    for (const action of ['ship key', 'ship button', 'station key']) {
      await popup.keyboard.press('Escape')
      await menu.waitFor()
      await resume.waitFor()
      const goal = await page.locator('#situation').textContent()
      assert.match(goal, /board the rescue ship/)
      assert.equal(await popup.locator('#shipGoal').textContent(), goal)
      const last = await metrics(popup)
      const box = await menu.boundingBox()
      const left = last.left - a.left
      const right = left + last.w
      if (Math.max(left, a.w - right) >= box.width + 48) {
        assert.ok(box.x + box.width <= left || box.x >= right, 'Ship obscures the Pause menu')
        assert.ok(await popup.locator('#shipPause[data-beside]').isVisible())
      }
      await popup.keyboard.press('ArrowLeft')
      if (action === 'ship button') await resume.click()
      else if (action === 'station key') {
        await page.bringToFront()
        await page.keyboard.press('Escape')
      } else await popup.keyboard.press('Escape')
      await menu.waitFor({ state: 'hidden' })
      await resume.waitFor({ state: 'hidden' })
      assert.equal((await metrics(popup)).left, last.left)
    }
    console.log(channel, 'paused and resumed from both windows with the same objective')
    async function move(rise, gap) {
      const cdp = await ctx.newCDPSession(popup)
      const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget')
      const b = await metrics(popup)
      const left = Math.round(bounds.left + a.left + s.dock + s.unit * gap - b.left)
      const top = Math.round(
        bounds.top + a.top + Math.round(s.h * 0.638) + s.unit * rise - b.h * 0.746 - b.top,
      )
      await cdp.send('Browser.setWindowBounds', { windowId, bounds: { left, top } })
      await cdp.detach()
    }
    const isPhase = (n) => page.locator('#game[data-phase="' + n + '"]').waitFor({ timeout: 7300 })
    await move(0, 0.23)
    await page.waitForTimeout(1100)
    await popup.close()
    await page.locator('#menu[open]').waitFor({ timeout: 6000 })
    popup = await start('resume')
    await isPhase(0)
    const session = await ctx.newCDPSession(popup)
    const { windowId, bounds } = await session.send('Browser.getWindowForTarget')
    await session.send('Browser.setWindowBounds', {
      windowId,
      bounds: {
        left: Math.round(a.left + s.w - 32),
        top: Math.round(a.top + s.h - 32),
      },
    })
    await page.waitForTimeout(350)
    await page.locator('#recall').click()
    await popup.waitForFunction(
      ({ right, bottom }) => screenX < right && screenY < bottom,
      {
        right: a.left + s.w - 72,
        bottom: a.top + s.h - 48,
      },
      { timeout: 3500 },
    )
    await isPhase(0)
    const resize = async (height) => {
      await session.send('Browser.setWindowBounds', { windowId, bounds: { height } })
    }
    await resize(Math.round(s.h * 0.84 + bounds.height - (await metrics(popup)).h))
    await popup
      .locator('#banner')
      .filter({ hasText: /smaller/ })
      .waitFor({ timeout: 5000 })
    await move(0, 0.23)
    await page.waitForTimeout(1250)
    await isPhase(0)
    await resize(bounds.height)
    await popup.locator('#banner').waitFor({ state: 'hidden', timeout: 5000 })
    await session.detach()
    for (let i = 0; i < 10; i++) {
      await move(i % 2 ? 0.57 : -0.53, 0.18)
      await page.waitForTimeout(975)
      await isPhase(0)
      await move([0, 0.063, -0.08, 0.14, -0.1][i % 5], 0.08 + (i % 4) * 0.15)
      if (i === 3) {
        await page.waitForTimeout(820)
        await move(-0.6, 0.2)
        await page.waitForTimeout(740)
        await isPhase(0)
        await move(0, 0.25)
      }
      await isPhase(1)
      if (i === 9) break
      // Leave the cabin exactly where it was solved. A replay must
      // reset the geometry as well as the phase.
      await page.locator('#pause').click()
      await page.locator('#choose').click()
      await page.locator('[data-chapter="0"]').click()
      await isPhase(0)
      await popup.locator('#game[data-phase="0"]').waitFor({ timeout: 4000 })
      const after = await metrics(popup)
      assert.ok(
        after.left - a.left - s.dock > s.unit * 0.78,
        'Replay left the window over the dock',
      )
    }
    await popup.locator('#switch').click()
    await page.locator('#game[data-mode="local"][data-phase="1"]').waitFor({ timeout: 4400 })
    console.log(
      channel,
      'passed 10/10 joins, 10 deliberate misses, interrupted walk, off-screen recall, oversized window, replay, close/reopen and in-page handoff',
    )
    await ctx.close()
    await checkWindowLink(browser, url, watch)
  } finally {
    await browser.close()
  }
}
try {
  for (const channel of ['chrome', 'msedge']) await check(channel)
  assert.deepEqual(errors, [])
} finally {
  await server.close()
}
