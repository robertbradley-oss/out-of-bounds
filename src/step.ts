import { create, station, type Frame } from './world.ts'

export type Exposure = { frame: Frame; reduced: boolean }

// The last station update before the handoff in the opening recording.
// Keep the pose, not an image. Both renderers and the replay test use it.
export function recordedStep(): Exposure {
  const s = station(2560, 1305)
  const b = { x: 1064, y: 439, w: 820, h: 528 }
  const g = {
    ...create(),
    clock: 485 / 60,
    age: 485 / 60,
    travel: 0.49332957443060427,
    start: 0.75,
    gap: 0.1363537760699123,
    rise: -0.0006941646781745951,
    stationTime: 0.8124638875546188,
    cabinTime: 2.462906814589854,
    stance: 1,
    approach: 0.9494979470284819,
    hold: 22 / 60,
    palm: 1,
    imprint: { x: 0.1708721025178861, y: 1.7884717013170324, at: 481 / 60 },
    roll: 0.00027358145654903627,
    slosh: -0.0022607314732081365,
    sloshSpeed: 0.000742934901808867,
    brace: 0.0011797583327435646,
    lastWidth: s.w,
    lastHeight: s.h,
    stableX: 1072,
    stableY: 829.8879999999999,
    clickAge: 485 / 60,
    sample: { ...b },
  }
  return { frame: { s, b, g }, reduced: false }
}
