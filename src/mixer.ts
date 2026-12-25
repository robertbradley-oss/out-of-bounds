import { arrival, cargoDescent, clamp, Phase, type Frame } from './world'

const files = {
  wind: 'floe.mp3',
  cave: 'cavern.mp3',
  latch: 'latch.wav',
  left: 'boot-a.wav',
  right: 'boot-b.wav',
  signal: 'reply.wav',
  answer: 'peep.wav',
  brake: 'brake.wav',
  trolley: 'trolley.wav',
  strain: 'strain.wav',
  catch: 'tooth.wav',
  pump: 'ballast.wav',
  drain: 'drain.wav',
  shutter: 'shutter.wav',
  contact: 'contact.wav',
  engine: 'engine.wav',
  away: 'away.wav',
  score: 'return.mp3',
}
type Clip = keyof typeof files
type Bed = 'wind' | 'cave'
type Effect = Exclude<Clip, Bed | 'score'>

// One graph in the station. Decode once, after the player enables sound.
// A missing clip should never delay a crossing or play a stale step.
export function mixer(ctx: AudioContext) {
  const master = ctx.createGain()
  master.gain.value = 1.86
  master.connect(ctx.destination)
  const buffers = new Map<Clip, AudioBuffer>()
  const live = new Set<AudioBufferSourceNode>()
  const loops = new Map<Bed, GainNode>()
  let enabled = false,
    phase = -1,
    elapsed = 0,
    scored = false

  function start(name: Clip, level: number, pan = 0, offset = 0, loop = false, rate = 1) {
    const buffer = buffers.get(name)
    if (!enabled || !buffer || offset >= buffer.duration) return
    const src = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = level
    src.buffer = buffer
    src.loop = loop
    src.playbackRate.value = rate
    src.connect(gain)
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner()
      position.pan.value = clamp(pan, -0.7, 0.7)
      gain.connect(position).connect(master)
    } else gain.connect(master)
    live.add(src)
    src.onended = () => {
      live.delete(src)
      if (scored && phase === Phase.Home && !live.size) void ctx.suspend().catch(() => {})
    }
    src.start(0, offset)
    return gain
  }

  function bed(name: Bed, level: number) {
    let node = loops.get(name)
    if (!node && level > 0) {
      node = start(name, 0, 0, 0, true)
      if (node) loops.set(name, node)
    }
    node?.gain.setTargetAtTime(level, ctx.currentTime, phase === Phase.Home ? 0.72 : 0.33)
  }

  function blend() {
    if (!enabled || phase < 0) return
    const cave = phase === Phase.BoardFloat || phase === Phase.LiftTraveler
    const home = phase === Phase.Home
    bed('wind', home ? 0 : cave ? 0.36 : 1.17)
    bed('cave', cave ? 1.35 : 0)
    if (home && !scored) scored = !!start('score', 0.43, 0, elapsed)
  }

  for (const name of Object.keys(files) as Clip[]) {
    void fetch(import.meta.env.BASE_URL + files[name])
      .then((r) => r.arrayBuffer())
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        buffers.set(name, buffer)
        if (name === 'wind' || name === 'cave' || name === 'score') blend()
      })
      .catch(() => {
        /* Silent play remains available. */
      })
  }

  return {
    enable(value: boolean) {
      if (value === enabled && ctx.state === (value ? 'running' : 'suspended')) return
      enabled = value
      // Keep the score and ambience in place. A click or a boot landing
      // from before a pause should not ring out in a different scene.
      if (!enabled)
        for (const source of live) {
          if (!source.loop && source.buffer !== buffers.get('score')) source.stop()
        }
      void (value ? ctx.resume() : ctx.suspend()).catch(() => {})
      blend()
    },
    reset() {
      for (const source of live) source.stop()
      live.clear()
      loops.clear()
      scored = false
      phase = -1
    },
    scene(f: Frame) {
      elapsed = f.g.age
      const location =
        f.g.phase === Phase.BoardFloat && arrival(f.g) < cargoDescent ? Phase.UpperDeck : f.g.phase
      if (phase === location) return
      phase = location
      blend()
      if (phase === Phase.Home) {
        // Allow the outside wind to finish its fade. No silent sources
        // need to keep running behind the last frame.
        for (const source of live) if (source.loop) source.stop(ctx.currentTime + 6)
      }
    },
    hit(name: Effect, level: number, pan: number, rate = 1) {
      start(name, level, pan, name === 'latch' ? 0.125 : 0, false, rate)
    },
  }
}
