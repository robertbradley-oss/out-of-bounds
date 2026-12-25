import { Pen, night } from './ink'
import { mix, ease, clamp } from './world'
import { strideLength, type Pose } from './acting'
import { flightCell } from './equipment'

const seam = '#493f3a',
  cream = '#fff3db',
  shade = '#9d907d'

function boot(d: Pen, act: Pose, side: number, sink: number) {
  const c = d.c,
    front = side === 1
  const profile = Math.abs(act.face)
  // During stance the sole moves backwards by exactly the distance the
  // hips moved forwards. The other leg clears the deck on its return arc.
  const phase = (((act.stride + (front ? 0.5 : 0)) % 1) + 1) % 1
  const swing = clamp((phase - 0.5) * 2)
  const lift = Math.sin(swing * Math.PI)
  const foot = (0.25 - phase + ease(swing)) * strideLength * 100
  // The waiting traveler can edge forward by .39 suit lengths. Put the
  // front boot down first, then bring the trailing boot in underneath.
  const stride = (act.approach * 2) % 1
  const step = clamp((stride - (front ? 0 : 0.38)) / 0.62)
  const advance = (ease(step) - stride) * 19.5
  const x = mix(side * 8 + advance, foot, act.walk) + (front ? act.test * 8 : 0)
  const tip = front ? Math.sin(profile * Math.PI) * 2.3 : 0
  const y =
    -3 - lift * act.walk * 9 - (front ? act.test * 3 : 0) - Math.sin(Math.PI * step) * 3 - tip
  const hip = side * 4,
    knee = (x + hip) * 0.5 + (3 + sink * 0.85 + lift * 4) * profile
  const leg = [hip, -34 + sink, knee, -19 + sink * 0.75, x, y - 3]
  d.line(leg, night, 15)
  d.line(leg, front ? '#d7c6aa' : '#a99982', 12.5)
  d.line(
    [hip + 3, -32 + sink, knee + 2, -19 + sink * 0.75, x + 3, y - 4],
    front ? cream : '#c0b29a',
    5,
  )
  d.line([knee - 4, -19 + sink * 0.75, knee + 5, -20 + sink * 0.75], seam, 1)
  d.box(knee - 1, -23 + sink * 0.68, 8, 6, front ? '#e1cdb3' : '#a69880', 2)
  d.line([x - 5, y - 7, x + 5, y - 7], shade, 2)
  c.save()
  c.translate(x - 2.25 * (1 - profile), y)
  c.rotate(lift * act.walk * (0.31 - swing * 0.71) + act.test * (front ? -0.19 : 0))
  d.box(-7, -6, 18.5, 10, night, 2)
  d.box(-6, -6, 16.5, 7, front ? '#e4d7bc' : '#a99c86', 2)
  d.box(-5, -6, 9, 2, front ? cream : '#d0c2ad', 1)
  d.line([5, 0, 5, -3, 9, -3], shade, 1.25)
  for (let i = -4; i < 10; i += 4) d.box(i, 2, 2, 1, '#66594c')
  c.restore()
}
function glove(d: Pen, x: number, y: number, angle: number, open: number) {
  const c = d.c
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  d.oval(0, 0, 5.6, 5.3, night)
  d.oval(0, 0, 4.6, 4.9, '#efdcb8')
  for (let i = -1.5; i <= 1.5; i++) {
    const pos = i * 1.9
    d.line([pos, 1, pos * (1 + 0.54 * open), 4 + open * (4 - Math.abs(i))], cream, 1.66)
  }
  d.line([3.2, -1, 6 + open, 2 - 3 * open], cream, 2.8)
  c.restore()
}
// Grip targets are fixed to the soles. Undo the torso transform for the
// wrists and battery so that a nod or breath cannot move a bolted handle.
function aim(act: Pose, sink: number, x: number, y: number) {
  const a = act.lean
  const dy = y + 32 - sink
  return {
    x: x * Math.cos(a) + dy * Math.sin(a),
    y: dy * Math.cos(a) - x * Math.sin(a) - 32 + Math.sin(act.time * 2.17) * 0.74,
  }
}
function arm(d: Pen, near: boolean, act: Pose, swing: number, sink: number) {
  const { wave, reach, gaze, time: t } = act
  const profile = Math.abs(act.face)
  const raised = near ? 0 : wave,
    point = near ? 0 : reach * (1 - wave) * profile
  const a = near ? mix(-14, -8, profile) : mix(14, 9, profile)
  let elbowX = a + (near ? -4 : 4 - profile) + swing * (near ? -6 : 6) + raised * 12 + point * 9
  let elbowY = -45 - raised * 19 - point * 7
  let x = elbowX + (near ? 6 : 5) * profile + swing * (near ? -8 : 8) + point * 10 + raised * 4
  let y = elbowY + 10 + raised * (-21 + Math.sin(t * 4.7) * 2.8) + point * (-8 + gaze * 16)
  const grip = act.grip
  if (grip && (grip.cell || grip.passenger || !near)) {
    const hold = grip.cell ? (near ? -11 : 10) : grip.passenger ? (near ? -9 : 6) : 0
    const target = aim(
      act,
      sink,
      grip.x * (act.face < 0 ? -100 : 100) + hold,
      grip.y * 100 + (grip.cell ? 6 : grip.passenger ? -2 : 0),
    )
    x = mix(x, target.x, grip.amount)
    y = mix(y, target.y - 1, grip.amount)
    elbowX = mix(elbowX, (a + x) * 0.47 - (near ? 3 : 0), grip.amount)
    elbowY = mix(elbowY, (y - 58) * 0.5 + (near ? 13 : 7), grip.amount)
  }
  const limb = [a, -58, elbowX, elbowY, x, y]
  d.line(limb, night, 13)
  d.line(limb, near ? '#baab93' : '#c3af94', 10.5)
  d.line([a + 1, -60, elbowX + 2, elbowY - 1, x + 1, y - 2], cream, 6.6)
  const angle = Math.atan2(y - elbowY, x - elbowX) - Math.PI * 0.5
  const c = d.c
  c.save()
  c.translate(elbowX, elbowY)
  c.rotate(Math.atan2(elbowY + 58, elbowX - a) - Math.PI * 0.5)
  d.line([-4, -7, 4, -7], '#ad411d', 3.6)
  d.line([-4, -3, 2, -3], '#7b6758', 1)
  c.restore()
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  d.box(-5, -4, 10, 4, seam, 1)
  if (!near) {
    d.box(-3, -4, 6, 2, '#ffe1a6', 1)
    d.glow(0, -3, 16 + 16 * act.signal, '#ffae46', 0.13 + wave * 0.19 + act.signal * 0.76)
    if (act.signal) d.glow(0, -3, 8, '#fff0bd', act.signal)
  }
  c.restore()
  const palm = near ? 0 : act.palm
  glove(d, x, y + 1, mix(angle + raised * 0.24, -2.96, palm), mix(raised + point * 0.53, 1, palm))
}
function helmet(d: Pen, act: Pose) {
  const c = d.c,
    { gaze, light, time: t } = act
  const profile = Math.abs(act.look),
    front = 1 - profile
  c.save()
  c.translate(act.face < 0 ? -act.look : act.look, -67)
  if (act.face < 0 !== act.look < 0) c.scale(-1, 1)
  c.rotate((gaze * 0.82 + Math.sin(t * 1.17) * 0.017) * profile)
  d.oval(0.5, -15, 21.6, 19.7, night)
  d.oval(0.5, -15, 20.5, 18.6, d.grad(-16, -3, 14, -28, '#6c625a', '#ac9f8d', '#e4dcc7', '#fffae8'))
  d.line([-14, -26, -10, -29, -3, -31], '#fff8e7', 1.3)
  // A face-on visor shows the full glass and both ear seals. The far
  // seal disappears around the rim as the astronaut looks to either side.
  if (profile < 0.42) {
    const r = 3.6 * (1 - ease(profile / 0.42))
    d.oval(18.1, -14, r + 1, 6.9, night)
    d.oval(18.1, -14, r, 5.8, cream)
  }
  c.save()
  c.translate(-10.5 * front, gaze * 4.5 * front)
  d.oval(9 + 1.5 * front, -15, 13.9 + 3.3 * front, 15.8, '#463b31')
  d.oval(
    10 + 0.5 * front,
    -15,
    12.9 + 3.4 * front,
    14.9,
    d.grad(2, -28, 9, 26, '#9f7646', '#e9c994', '#985431'),
  )
  d.oval(
    10.5,
    -15,
    12.4 + 3.2 * front,
    14.1,
    d.grad(0, -28, 5, 27, '#0d2134', '#315273', '#0d2339', '#070f1e', '#10171f'),
  )
  // The horizon and a warm moving image of the doorway reflected in glass.
  d.line([0, -15, 5, -17, 10, -16, 17, -18, 21, -17], '#6190a67d', 1.1)
  d.oval(6, -24, 4, 1.6, '#b8e5ea80')
  d.line([8, -26, 12, -26, 16, -24], '#d3f4ff', 1.3)
  d.oval(17, -20, 1.24, 1.2, '#d9eced')
  c.save()
  c.globalAlpha = light
  d.glow(18, -12, 15, '#ff862f', 0.68)
  d.box(15 - gaze * 3, -16, 3.5, 7, '#ffdb8b', 1)
  d.line([6, -7, 14, -8, 19, -9], '#ffa942', 1.3)
  d.line([15, -27, 19, -25, 22, -21], '#ffe9ac', 1.8)
  c.restore()
  c.restore()
  c.translate(-8 * front, -2 * front)
  d.oval(-10, -12, 5.5, 6.8, '#62594f')
  d.oval(-10, -12, 4.8, 5.9, '#decfb8')
  d.oval(-10, -12, 3, 4, '#968777')
  d.oval(-10, -12, 1.6, 2, '#cdbb96')
  d.line([-13, -7, -10, -3, -4, 0], '#807059', 1.3)
  c.restore()
}

export function traveler(
  d: Pen,
  x: number,
  y: number,
  h: number,
  act: Pose,
  passenger?: () => void,
) {
  const c = d.c,
    t = act.time
  const facing = act.face < 0 ? -1 : 1,
    front = 1 - Math.abs(act.face)
  const swing = Math.cos(2 * Math.PI * act.stride) * act.walk
  const bob = act.walk * (Math.abs(swing) * 2.1 - 0.8)
  const sink = act.crouch * 6.2 + bob
  const world = passenger ? c.getTransform() : null
  c.save()
  c.translate(x, y)
  c.scale(h * 0.01 * facing, h * 0.01)
  d.oval(0, 0.4, 25, 2.1, '#000511ba')
  boot(d, act, -1, sink)
  boot(d, act, 1, sink)
  c.translate(0, -32 + sink)
  c.rotate(act.lean)
  c.translate(0, 32 - Math.sin(t * 2.17) * 0.74)
  arm(d, false, act, swing, sink)
  // Floating pack, webbing and flexible life support hose.
  c.save()
  c.translate(-1 + 15 * front, Math.sin(t * 2.17 - 0.4) * 0.65 + bob * 0.5)
  c.rotate(-act.lean * 0.32)
  d.box(-26, -66, 21, 36, night, 5)
  d.box(-25, -65, 19, 33, d.grad(-25, -48, 16, 0, '#8e2d14', '#e4752c', '#ae3b1a', '#742917'), 4)
  d.line([-24, -59, -24, -62, -21, -64, -14, -64], '#ffc16e', 1.3)
  d.box(-24, -56, 10, 6, '#623221', 1)
  d.box(-23, -55, 7, 4, '#ffdea4', 1)
  d.box(-25, -45, 10, 2, '#682d19')
  d.box(-23, -42, 6, 7, '#a2391e', 1)
  d.line([-21, -33, -19, -28, -13, -27, -10, -33], night, 2.4)
  c.restore()
  d.box(-14, -69, 30, 41, night, 9)
  d.box(-13, -67, 28, 38, d.grad(-13, -51, 26, 3, '#897865', '#d2c5af', '#fff2d8'), 8)
  for (let j = 0; j < 3; j++) {
    d.line([-12, -54 + j * 7, 2, -52 + j * 7, 14, -54 + j * 7], '#65584887', 1)
  }
  c.save()
  c.translate(-10.5 * front, 0)
  d.box(5, -59, 11, 13, '#96775b', 2)
  d.box(7, -58, 9, 10, '#eedabc', 2)
  d.box(10, -55, 5, 3, '#273e46')
  c.restore()
  d.box(-12, -36, 28, 4, '#43372e', 1)
  d.box(6 - 9 * front, -37, 7, 6, '#ab7344', 1)
  d.box(8 - 9 * front, -36, 4, 4, '#f7db9a')
  d.box(-13, -69, 28, 6, '#4a4540', 2)
  d.line([-10, -66, 11, -66], '#bf9d71', 1.3)
  if (act.grip?.cell) {
    c.save()
    const anchor = aim(act, sink, act.grip.x * 100 * facing, act.grip.y * 100)
    c.translate(anchor.x, anchor.y)
    c.rotate(-act.lean)
    c.scale(facing, 1)
    flightCell(d, 0, 0, 100)
    c.restore()
  }
  // A passenger sits in front of the chest and visor, supported by
  // the far glove. The near glove closes over the little boots.
  if (passenger && world) {
    helmet(d, act)
    c.save()
    c.setTransform(world)
    passenger()
    c.restore()
  }
  arm(d, true, act, swing, sink)
  if (!passenger) helmet(d, act)
  c.save()
  c.globalAlpha = act.light * 0.68
  d.glow(17 * act.face * facing, -44, 36, '#ffac46', 0.38)
  c.restore()
  c.restore()
}
