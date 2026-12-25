import assert from 'node:assert/strict'

// Observe the browser's decoded sources and transport. This does not
// require a particular audio output device or inspect the player's system.
export async function checkSound(browser, url, watch) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'reduce',
  })
  const requests = []
  context.on('page', watch)
  context.on('request', (r) => {
    if (/\.(wav|mp3)$/.test(r.url())) requests.push(r.url())
  })
  context.setDefaultTimeout(6300)
  await context.addInitScript(() => {
    window.clips = []
    // Name a decoded buffer by the local response which supplied it.
    const names = new WeakMap()
    const bytes = Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer = async function () {
      const data = await bytes.call(this)
      names.set(data, this.url.split('/').pop())
      return data
    }
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = async function (data) {
      const result = await decode.call(this, data)
      names.set(result, names.get(data))
      return result
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.transport = this.context
      window.clips.push({
        name: names.get(this.buffer),
        at: this.context.currentTime,
        rate: this.playbackRate.value,
        loop: this.loop,
        duration: this.buffer.duration,
      })
      return start.apply(this, args)
    }
  })
  const page = await context.newPage()
  await page.goto(url)
  const state = async (expected) =>
    page.waitForFunction((s) => window.transport?.state === s, expected)
  const loops = () => page.evaluate(() => window.clips.filter((x) => x.loop).length)
  await page.locator('#single').waitFor()
  assert.equal(requests.length, 0, 'the title should be silent and fetch no sound')
  await page.locator('#single').click()
  await state('running')
  await page.waitForFunction(() => window.clips.filter((x) => x.name === 'peep.wav').length === 2)
  const signals = await page.evaluate(() => window.clips.filter((x) => !x.loop))
  assert.deepEqual(
    signals.map((c) => c.name),
    ['reply.wav', 'reply.wav', 'peep.wav', 'peep.wav'],
  )
  for (const offset of [0, 2]) {
    const [a, b] = signals.slice(offset, offset + 2)
    assert.ok(Math.abs(b.at - a.at - 0.69) < 0.14, 'the two voices keep the same rhythm')
    assert.ok(b.rate > a.rate, 'the second note lifts')
  }
  for (const clip of ['peep.wav', 'brake.wav', 'strain.wav', 'trolley.wav'])
    assert.equal(requests.filter((path) => path.endsWith('/' + clip)).length, 1)
  await page.keyboard.press('m')
  await state('suspended')
  await page.keyboard.press('m')
  await state('running')
  await page.keyboard.press('Escape')
  await state('suspended')
  await page.locator('#resume').click()
  await state('running')
  assert.equal(await loops(), 1, 'resume must not double the ambience')
  await page.keyboard.press('m')
  await state('suspended')
  await page.evaluate(() =>
    localStorage.setItem('out-of-bounds-v1', JSON.stringify({ version: 1, phase: 11 })),
  )
  requests.length = 0
  await page.reload()
  await page.locator('#single').click()
  for (let i = 0; i < 16; i++) await page.keyboard.press('-')
  await page.locator('#ending').waitFor()
  assert.equal(requests.length, 0, 'mute must survive a new visit and completion')
  await page.keyboard.press('m')
  await state('running')
  const scores = () =>
    page.evaluate(() => window.clips.filter((x) => !x.loop && x.duration > 10).length)
  assert.equal(await scores(), 1, 'sound can be enabled for the first time after arrival')
  await page.locator('#how').click()
  await state('suspended')
  await page.keyboard.press('Escape')
  await state('running')
  assert.equal(await scores(), 1, 'the closing cue must resume in place')
  await page.locator('#again').click()
  await page.waitForFunction(() => window.clips.some((x) => x.loop))
  assert.equal(await loops(), 1, 'a new game restarts the wind once')
  await context.close()
  console.log(
    'Silent title, two voices and rhythm, mute, pause, late unmute and replay audio verified',
  )
}
