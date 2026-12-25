import { chapter, chapters, checkpoint, clamp, create, restore, type Game } from './world.ts'

// Preserve the original save keys. Accessing localStorage itself can throw,
// even before getItem, when storage is restricted by the browser.
const slot = 'out-of-bounds-v1'
type Shelf = Pick<Storage, 'getItem' | 'setItem'>

export function progress(
  storage: () => Shelf = () => window.localStorage,
  host = globalThis.location?.hostname ?? '',
) {
  // Repositories on the same Pages host share storage. Keep other projects'
  // generic settings out of the game and preserve the launcher's old keys.
  const shared = host.endsWith('.github.io')
  const name = (key: string) => (shared && key !== slot ? slot + ':' + key : key)
  function read(key: string) {
    try {
      return storage().getItem(name(key))
    } catch {
      return null
    }
  }
  function write(key: string, value: string) {
    try {
      storage().setItem(name(key), value)
      return true
    } catch {
      return false
    }
  }
  function saved() {
    try {
      return restore(JSON.parse(read(slot) || 'null'))
    } catch {
      return create()
    }
  }
  function unlocked() {
    return clamp(Math.floor(Number(read('chapter')) || 0), 0, chapters.length - 1)
  }

  let current = checkpoint(saved())
  let furthest = Math.max(chapter(current.phase), unlocked())
  let temporary = false
  return {
    read,
    write,
    get phase() {
      return current.phase
    },
    get furthest() {
      return furthest
    },
    get temporary() {
      return temporary
    },
    // Reload a title screen when a different tab progresses. A live game
    // keeps its own checkpoint, even when persistence has been denied.
    refresh() {
      if (temporary) return
      current = checkpoint(saved())
      furthest = Math.max(furthest, unlocked(), chapter(current.phase))
    },
    resume() {
      return restore(current)
    },
    save(game: Game, explicit = false) {
      current = checkpoint(game)
      const newer = saved()
      furthest = Math.max(furthest, chapter(current.phase), chapter(newer.phase), unlocked())
      // Only choosing a scene or starting over may rewind a shared save.
      if (
        !explicit &&
        (newer.phase > current.phase ||
          (newer.phase === current.phase && newer.teeth > current.teeth))
      )
        return
      temporary = !write(slot, JSON.stringify(current))
      if (!temporary) write('chapter', String(furthest))
    },
  }
}
