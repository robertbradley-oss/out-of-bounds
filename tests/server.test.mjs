import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from '../scripts/server.mjs'

test('two builds with equal HTML lengths retain separate, complete previews', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'oob-preview-'))
  const index = join(root, 'index.html'),
    assets = join(root, 'assets')
  const bundle = join(assets, 'game.js'),
    sound = join(root, 'floe.mp3')
  mkdirSync(assets)
  writeFileSync(index, 'one')
  writeFileSync(bundle, 'start()')
  writeFileSync(sound, 'first')
  const running = []
  t.after(async () => {
    for (const preview of running) await new Promise((resolve) => preview.close(resolve))
    for (const path of [index, bundle, sound]) unlinkSync(path)
    rmdirSync(assets)
    rmdirSync(root)
  })
  async function start(ports) {
    const { url, server } = await serve(root, ports)
    if (server) running.push(server)
    return new URL(url)
  }
  const first = await start([0])
  assert.equal(first.hostname, '127.0.0.1')
  const port = Number(first.port)
  assert.equal((await start([port])).href, first.href)
  assert.equal(running.length, 1)
  writeFileSync(sound, 'other')
  const next = await start([port, 0])
  assert.notEqual(first.port, next.port, 'a changed binary is a new build')
  assert.equal(await (await fetch(first + 'floe.mp3')).text(), 'first')
  assert.equal(await (await fetch(next + 'floe.mp3')).text(), 'other')
  assert.equal(await (await fetch(next + '?cabin')).text(), 'one')
  assert.equal(await (await fetch(next + 'assets/game.js')).text(), 'start()')
  const head = await fetch(next, { method: 'HEAD' })
  assert.equal(await head.text(), '')
  const etag = head.headers.get('etag')
  assert.ok(etag)
  assert.equal((await fetch(next, { headers: { 'If-None-Match': etag } })).status, 304)
  assert.equal((await fetch(next + 'floe.mp3', { headers: { 'If-None-Match': etag } })).status, 200)
  assert.equal((await fetch(next + 'scripts/play.mjs')).status, 404)
  assert.equal((await fetch(next, { method: 'POST' })).status, 404)
  writeFileSync(index, 'two')
  await assert.rejects(start([port, Number(next.port)]), /busy/)
  writeFileSync(index, '<script src="./assets/missing.js"></script>')
  await assert.rejects(start([0]), /Missing dist\/assets\/missing\.js/)
  writeFileSync(index, '<link rel="stylesheet" href="./assets/missing.css">')
  await assert.rejects(start([0]), /Missing dist\/assets\/missing\.css/)
})
