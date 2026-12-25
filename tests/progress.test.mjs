import { test } from 'node:test'
import assert from 'node:assert/strict'
import { progress } from '../src/progress.ts'
import { create, Phase } from '../src/world.ts'

const slot = 'out-of-bounds-v1'
function shelf(entries = []) {
  const items = new Map(entries)
  return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) }
}

test('a v1 cable checkpoint restores earned catches and unlocks the right scene', () => {
  const store = shelf([[slot, JSON.stringify({ version: 1, phase: 6, teeth: 2 })]])
  const saves = progress(() => store)
  assert.equal(saves.phase, Phase.WindWinch)
  assert.equal(saves.furthest, 3)
  const g = saves.resume()
  assert.equal(g.hoist, 2 / 3)
  g.teeth = 0
  assert.equal(saves.resume().teeth, 2, 'running game must not mutate saved state')
  saves.save(create(), true)
  assert.equal(progress(() => store).furthest, 3)
})

test('older stations retain personal progress without overwriting a later catch', () => {
  const store = shelf()
  const lead = progress(() => store),
    behind = progress(() => store),
    stale = progress(() => store)
  const g = create(Phase.WindWinch)
  g.teeth = 2
  lead.save(g)
  g.teeth = 1
  behind.save(g)
  assert.equal(behind.resume().teeth, 1)
  stale.refresh()
  assert.equal(stale.resume().teeth, 2)
  behind.save(create(Phase.PowerFork), true)
  stale.refresh()
  assert.equal(stale.phase, Phase.PowerFork)
  assert.equal(stale.furthest, 3)
})

test('denied and full storage keep an in-memory rescue through a mode change', () => {
  for (const storage of [
    () => {
      throw Error('storage denied')
    },
    () => ({
      getItem: () => null,
      setItem: () => {
        throw Error('quota')
      },
    }),
  ]) {
    const saves = progress(storage)
    saves.save(create(Phase.BoardFloat))
    saves.refresh()
    assert.equal(saves.temporary, true)
    assert.equal(saves.resume().phase, Phase.BoardFloat)
    assert.equal(saves.furthest, 2)
  }
})
test('malformed saves and preferences leave the game playable', () => {
  const store = shelf([
    [slot, '{"version":1,'],
    ['chapter', 'not a number'],
  ])
  const saves = progress(() => store)
  assert.equal(saves.phase, 0)
  assert.equal(saves.furthest, 0)
  saves.save(create(Phase.PowerFork))
  assert.equal(progress(() => store).phase, Phase.PowerFork)
})

test('Pages keeps shared-origin preferences separate and preserves the v1 checkpoint', () => {
  const store = shelf([
    [slot, JSON.stringify({ version: 1, phase: 1, teeth: 0 })],
    ['motion', 'reduced'],
    ['sound', 'off'],
    ['chapter', '4'],
  ])
  const hosted = () => progress(() => store, 'player.github.io')
  const saves = hosted()
  assert.equal(saves.phase, Phase.PowerFork)
  assert.equal(saves.furthest, 1)
  assert.equal(saves.read('sound'), null)
  assert.equal(saves.read('motion'), null)
  saves.write('motion', 'full')
  saves.write('sound', 'on')
  saves.save(create(Phase.BoardFloat))
  assert.equal(JSON.parse(store.getItem(slot)).phase, Phase.BoardFloat)
  assert.equal(hosted().read('motion'), 'full')
  assert.equal(hosted().read('sound'), 'on')
  assert.equal(hosted().furthest, 2)
  assert.equal(store.getItem('chapter'), '4')
  assert.equal(store.getItem('motion'), 'reduced')
  assert.equal(store.getItem('sound'), 'off')
  assert.equal(progress(() => store, '127.0.0.1').read('sound'), 'off')
})
