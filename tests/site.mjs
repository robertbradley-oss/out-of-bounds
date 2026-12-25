import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { serve } from '../scripts/server.mjs'
import { release } from '../scripts/files.mjs'

export async function preview() {
  const { site } = release()
  const root = join(process.cwd(), 'dist')
  const { server, url } = await serve(root, [0], '/out-of-bounds')
  try {
    assert.equal((await fetch(new URL('/', url))).status, 404)
    assert.equal((await fetch(url + 'README.md')).status, 404)
    for (const file of site) {
      const response = await fetch(url + file)
      assert.equal(response.status, 200, file)
      const received = Buffer.from(await response.arrayBuffer())
      assert.ok(received.equals(readFileSync(join(root, file))), file)
    }
    console.log(site.length, 'built files served under /out-of-bounds/ with no root fallback')
    return { server, url }
  } catch (error) {
    server.close()
    throw error
  }
}

export async function checkSite(browser, url, watch) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  context.setDefaultTimeout(7000)
  const requests = [],
    failures = []
  context.on('page', watch)
  context.on('request', (r) => requests.push(r.url()))
  context.on('response', (r) => {
    if (r.status() >= 400) failures.push(r.url())
  })
  const page = await context.newPage()
  const save = 'out-of-bounds-v1'
  try {
    await page.goto(url)
    await page.locator('#game[data-mode="title"]').waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.equal(context.pages().length, 1)
    const initial = requests.map((r) => r.slice(url.length))
    assert.ok(initial.some((path) => path.endsWith('.woff2')))
    for (const file of ['dusk.webp', 'pier.webp', 'cab.webp'])
      assert.ok(initial.includes(file), file)
    assert.ok(
      !initial.some((path) => /\.(mp3|wav|png)$/.test(path)),
      'No audio or later paintings on arrival',
    )
    assert.equal(
      await page.locator('link[rel="icon"]').evaluate((el) => el.href),
      url + 'signal.svg',
    )
    const seeded = { version: 1, phase: 6, teeth: 2 }
    await page.evaluate(({ save, seeded }) => localStorage.setItem(save, JSON.stringify(seeded)), {
      save,
      seeded,
    })
    const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), save)
    await page.goto(url + '?step')
    await page.locator('#explanation').waitFor()
    assert.deepEqual(await page.locator('.numbers b').allTextContents(), [
      '1061.7',
      '1064',
      '−2.3 px',
    ])
    const slider = page.getByRole('slider')
    await slider.press('ArrowRight')
    assert.equal(await slider.inputValue(), '1')
    await page.getByRole('button', { name: 'Separate the drawings' }).click()
    assert.equal(await slider.inputValue(), '100')
    await page.getByRole('link', { name: 'Play Out of Bounds here!', exact: true }).click()
    assert.equal(page.url(), url)
    await page.goto(url + '?cabin')
    await page.locator('#game[data-mode="title"]').waitFor()
    assert.deepEqual(await read(), seeded)
    await page.goto(url + '?resume')
    await page.locator('#game[data-mode="local"][data-phase="6"]').waitFor()
    assert.equal(page.url(), url)
    await page.reload()
    await page.getByRole('button', { name: 'Continue in two windows' }).waitFor()
    assert.deepEqual(await read(), seeded)

    const next = page.waitForEvent('popup')
    await page.locator('#launch').click()
    const child = await next
    const linked = child.locator('#game.remote[data-phase="6"]')
    await linked.waitFor()
    assert.equal(child.url(), url + '?cabin')
    await child.reload()
    await linked.waitFor()
    await child.keyboard.press('Escape')
    await page.locator('#menu[open][data-page="pause"]').waitFor()
    await child.locator('#resumeShip').click()
    await page.locator('#menu').waitFor({ state: 'hidden' })
    await child.locator('#switch').click()
    await page.locator('#game[data-mode="local"][data-phase="6"]').waitFor()
    assert.deepEqual(await read(), seeded)
    assert.deepEqual(failures, [])
    assert.deepEqual(
      requests.filter((path) => !path.startsWith(url)),
      [],
    )
    console.log('Direct entry, step, checkpoint, cabin refresh, pause and return verified')
  } finally {
    await context.close()
  }
}
