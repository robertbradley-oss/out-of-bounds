import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Change the release lists deliberately. A new local file is never
// included just because it has an extension the game understands.
export const assets = [
  'away.wav',
  'ballast.wav',
  'boot-a.wav',
  'boot-b.wav',
  'brake.wav',
  'cab.webp',
  'cavern.mp3',
  'contact.wav',
  'drain.wav',
  'dusk.webp',
  'engine.wav',
  'floe.mp3',
  'home.png',
  'ice.png',
  'latch.wav',
  'line.webp',
  'manrope-license.txt',
  'peep.wav',
  'pier.webp',
  'relay.webp',
  'reply.wav',
  'reservoir.webp',
  'return.mp3',
  'shutter.wav',
  'signal.svg',
  'strain.wav',
  'tooth.wav',
  'trolley.wav',
]

const common = [
  'Play Out of Bounds.cmd',
  'scripts/play.mjs',
  'scripts/server.mjs',
  'PLAY.md',
  'CREDITS.md',
]

export const source = [
  ...common,
  '.gitattributes',
  '.github/workflows/check.yml',
  '.gitignore',
  '.prettierrc',
  'BUILD-NOTES.md',
  'README.md',
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.js',
  'media/corner.png',
  'media/crossing.gif',
  'media/crossing.mp4',
  'media/prints.webp',
  'media/still.jpg',
  'scripts/files.mjs',
  'scripts/package.ps1',
  'src/acting.ts',
  'src/ballast.ts',
  'src/boarding.ts',
  'src/bridge.ts',
  'src/cabin.ts',
  'src/companion.ts',
  'src/equipment.ts',
  'src/glass.ts',
  'src/guidance.ts',
  'src/handle.ts',
  'src/ink.ts',
  'src/lamp.ts',
  'src/light.ts',
  'src/machinery.ts',
  'src/main.ts',
  'src/mixer.ts',
  'src/pod.ts',
  'src/progress.ts',
  'src/rescue.ts',
  'src/sound.ts',
  'src/station.ts',
  'src/step.ts',
  'src/study.css',
  'src/study.ts',
  'src/style.css',
  'src/title.ts',
  'src/traveler.ts',
  'src/ui.ts',
  'src/vista.ts',
  'src/window-light.ts',
  'src/world.ts',
  'tests/browser.mjs',
  'tests/companion.test.mjs',
  'tests/contact.test.mjs',
  'tests/continuity.test.mjs',
  'tests/guidance.test.mjs',
  'tests/handoff.test.mjs',
  'tests/lifecycle.mjs',
  'tests/notes.test.mjs',
  'tests/progress.test.mjs',
  'tests/reliability.mjs',
  'tests/rescue.test.mjs',
  'tests/server.test.mjs',
  'tests/site.mjs',
  'tests/sound.mjs',
  'tests/step.test.mjs',
  'tests/window-link.mjs',
  'tests/world.test.mjs',
  ...assets.map((name) => 'public/' + name),
].sort()

// Only bundles named in the built HTML and four fonts referenced by its
// stylesheet may sit alongside the static game files. Reject stale output.
export function release(root = process.cwd()) {
  const dist = join(root, 'dist')
  const text = (name) => readFileSync(join(dist, name), 'utf8')
  const html = text('index.html')
  const bundles = [...html.matchAll(/(?:src|href)="\.\/(assets\/index-[\w-]+\.(?:js|css))"/g)].map(
    (m) => m[1],
  )
  const styles = bundles.find((file) => file.endsWith('.css'))
  if (!styles || bundles.length !== 2 || !bundles.some((file) => file.endsWith('.js')))
    throw new Error('Expected one JavaScript bundle and one stylesheet in dist/index.html')
  const fonts = [...text(styles).matchAll(/manrope-latin-([5-8]00)-normal-[\w-]+\.woff2/g)]
  if (fonts.length !== 4 || new Set(fonts.map((m) => m[1])).size !== 4)
    throw new Error('Expected four bundled Manrope weights')
  const site = ['index.html', ...assets, ...bundles, ...fonts.map((m) => 'assets/' + m[0])].sort()
  const built = readdirSync(dist, { recursive: true, withFileTypes: true }).map((entry) => {
    if (!entry.isFile() && !entry.isDirectory()) throw new Error('Unexpected link ' + entry.name)
    return join(entry.parentPath, entry.name)
      .slice(dist.length + 1)
      .replaceAll('\\', '/')
  })
  for (const name of built)
    if (name !== 'assets' && !site.includes(name))
      throw new Error('Unexpected file in dist/' + name)
  const play = [...common, ...site.map((file) => 'dist/' + file)].sort()
  for (const name of new Set([...source, ...play])) {
    const info = lstatSync(join(root, name))
    if (!info.isFile() || !info.size) throw new Error('Missing or empty file ' + name)
  }
  for (const file of assets)
    if (!readFileSync(join(root, 'public', file)).equals(readFileSync(join(dist, file))))
      throw new Error('Stale copy of ' + file + ' in dist')
  return { source, site, play }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(release()))
