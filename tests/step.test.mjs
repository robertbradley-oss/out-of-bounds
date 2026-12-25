import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recordedStep } from '../src/step.ts'
import { crossingPosition, Phase, step } from '../src/world.ts'

const tick = 1 / 60

test('one step, two origins, one clock', () => {
  const { frame } = recordedStep()
  const at = () => {
    const { x, onShip } = crossingPosition(frame)
    return {
      tick: Math.round(frame.g.clock * 60),
      station: Number(x.toFixed(1)),
      cabin: Number((x - frame.b.x).toFixed(1)),
      onShip,
    }
  }
  assert.deepEqual(at(), { tick: 485, station: 1061.7, cabin: -2.3, onShip: false })
  step(frame, tick)
  assert.deepEqual(at(), { tick: 486, station: 1067.8, cabin: 3.8, onShip: true })
})

// Start each attempt with exactly the same frame. Move the ship out
// of reach either immediately or one simulation tick later.
function pullAway(wait) {
  const { frame } = recordedStep()
  for (let i = 0; i < wait; i++) step(frame, tick)
  frame.b.x += 2 * frame.s.unit
  for (let i = 0; i < 4 * 60; i++) {
    step(frame, tick)
    if (frame.g.phase !== Phase.FirstContact || !frame.g.travel) return frame.g.phase
  }
  assert.fail('The crossing never settled')
}

test('pull away at tick 485 and the astronaut returns to the pier', () => {
  assert.equal(pullAway(0), Phase.FirstContact)
})

test('wait one tick and the astronaut finishes on the ship', () => {
  assert.equal(pullAway(1), Phase.PowerFork)
})
