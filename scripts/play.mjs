import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve } from './server.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
// Keep this edition on a separate browser origin even after the earlier
// previews have stopped. Their checkpoints and launcher preference remain intact.
const preference = join(root, '.rescue-port.local')
const defaults = [4199, 4200, 4201, 4202]
function portList() {
  if (process.argv.includes('--port')) {
    const port = Number(process.argv[process.argv.indexOf('--port') + 1])
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
      throw new Error('Choose a port from 1024 to 65535.')
    return [port]
  }
  try {
    const saved = Number(readFileSync(preference, 'utf8'))
    if (defaults.includes(saved)) return [saved, ...defaults.filter((p) => p !== saved)]
  } catch {
    /* First run, or a read-only folder. */
  }
  return defaults
}

function openBrowser(url) {
  // A dedicated window gives the player the whole desktop for the crossing.
  const folders = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    process.env.LOCALAPPDATA,
  ].filter(Boolean)
  const browser = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap((name) => folders.map((folder) => join(folder, name)))
    .find((path) => existsSync(path))
  const command = browser || 'rundll32.exe'
  const args = browser
    ? ['--new-window', '--start-maximized', url]
    : ['url.dll,FileProtocolHandler', url]
  const child = spawn(command, args, { detached: true, stdio: 'ignore' })
  child.on('error', () => console.log('Open the link above in Chrome or Edge.'))
  child.unref()
}

try {
  const ports = portList()
  const { server, url } = await serve(join(root, 'dist'), ports)
  const port = Number(new URL(url).port)
  if (ports.length > 1 && port !== ports[0]) {
    console.log('Port ' + ports[0] + ' is in use. Saves stay with each local address.')
    try {
      writeFileSync(preference, String(port))
    } catch {
      console.log('Keep the address below to return to this save.')
    }
  }
  console.log('Play Out of Bounds here! ' + url)
  console.log(
    server
      ? 'Keep this window open while playing. Ctrl+C stops the game server.'
      : 'This build is already running.',
  )
  if (process.argv.includes('--open') && process.platform === 'win32') openBrowser(url)
} catch (error) {
  console.error(
    error.code === 'ENOENT'
      ? 'Missing game files. Extract the full playable archive, or run npm ci and npm run build from source.'
      : error.message,
  )
  process.exitCode = 1
}
