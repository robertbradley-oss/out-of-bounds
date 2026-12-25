import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'

const host = '127.0.0.1'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

// Retain one complete build in memory. Rebuilding dist cannot invalidate a
// player's running session or cause the popup to load a different version.
function snapshot(root) {
  const files = new Map()
  const hash = createHash('sha256')
  for (const sub of ['', 'assets/']) {
    const folder = join(root, sub)
    const items = readdirSync(folder, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )
    for (const item of items) {
      const type = types[extname(item.name)]
      if (!item.isFile() || !type) continue
      const path = '/' + sub + item.name
      const body = readFileSync(join(folder, item.name))
      hash.update(path + '\0' + body.length + '\0').update(body)
      const etag = '"' + createHash('sha256').update(body).digest('hex') + '"'
      files.set(path, { type, body, etag })
    }
  }
  if (!files.has('/index.html')) throw new Error('The game is missing dist/index.html.')
  // Check the local entry points before launching an empty tab when
  // someone has extracted only part of the playable archive.
  const html = files.get('/index.html').body.toString()
  for (const [, path] of html.matchAll(/(?:src|href)="\.?(\/assets\/[^"]+\.(?:css|js))"/g)) {
    if (!files.has(path))
      throw new Error(
        'Missing dist' + path + '. Extract the complete game or rebuild it from source.',
      )
  }
  files.set('/', files.get('/index.html'))
  const tag = hash.digest('hex')
  return { files, marker: 'Out-of-Bounds/' + tag }
}
async function matches(url, marker) {
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(950),
    })
    return response.ok && response.headers.get('x-game') === marker
  } catch {
    return false
  }
}

export async function serve(root, ports, prefix = '') {
  // Tests mount the same snapshot under a project path with no root fallback.
  if (prefix && !/^\/[a-zA-Z0-9_-]+$/.test(prefix)) throw new Error('Invalid site prefix')
  const { files, marker } = snapshot(root)
  for (const port of ports) {
    const server = createServer((req, res) => {
      const path = req.url.split('?')[0]
      const resource = path.startsWith(prefix + '/') && files.get(path.slice(prefix.length))
      if (
        !resource ||
        !['GET', 'HEAD'].includes(req.method) ||
        req.headers.host !== host + ':' + server.address().port
      ) {
        res.writeHead(404).end()
        return
      }
      const { etag } = resource
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('X-Game', marker)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('ETag', etag)
      if (req.headers['if-none-match'] === etag) {
        res.writeHead(304).end()
        return
      }
      res.writeHead(200, { 'Content-Type': resource.type, 'Content-Length': resource.body.length })
      res.end(req.method === 'HEAD' ? null : resource.body)
    })
    try {
      server.listen(port, host)
      await once(server, 'listening')
      return { server, url: 'http://' + host + ':' + server.address().port + prefix + '/' }
    } catch (error) {
      if (error.code !== 'EADDRINUSE') throw error
      const url = 'http://' + host + ':' + port + prefix + '/'
      if (await matches(url, marker)) return { server: null, url }
    }
  }
  throw new Error(
    'The local game ports are busy. Close an older preview or choose a port with --port 4205.',
  )
}
