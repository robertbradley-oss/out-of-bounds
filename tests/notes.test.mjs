import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { source } from '../scripts/files.mjs'

const read = (file) => readFileSync(file, 'utf8')

// Keep the reading path usable when the tree or a function moves.
// Named function links should land on the declaration. For prose links
// check the specific line that illustrates the point.
const landmarks = {
  'turn-back rule': 'if (g.travel > 0)',
  station: 'const pos = crossingPosition(f)',
  cabin: 'const at = crossingPosition(f)',
  'station loop': 'while (acc >= 1 / 60)',
  'the same pose': 'function acting(',
  'The suit': 'function traveler(',
  'regression test': 'the stationary corner',
}

test('reader links and illustrations travel with the source archive', () => {
  for (const document of source.filter((file) => file.endsWith('.md'))) {
    const text = read(document)
    if (document !== 'CREDITS.md') {
      assert.ok(
        text.includes(
          '[Play Out of Bounds here!](https://robertbradley-oss.github.io/out-of-bounds/)',
        ),
        document,
      )
    }
    const links = [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)]
    for (const [, label, path] of links) {
      if (path.startsWith('https://')) continue
      const [file, anchor] = path.split('#')
      assert.ok(source.includes(file), document + ' links to ' + path)
      if (!anchor) continue
      if (anchor.startsWith('L')) {
        const line = read(file).split(/\r?\n/)[Number(anchor.slice(1)) - 1]
        const expected = landmarks[label] ?? 'function ' + label.replaceAll('`', '') + '('
        assert.ok(line?.includes(expected), 'Check ' + label + ' at ' + path)
      } else {
        const headings = read(file).match(/^#+ .+$/gm) ?? []
        assert.ok(
          headings.some((h) => h.replace(/^#+ /, '').toLowerCase().replaceAll(' ', '-') === anchor),
          path,
        )
      }
    }
    for (const [, file] of text.matchAll(/(?:src|srcset)="([^"]+)"/g))
      assert.ok(source.includes(file), file)
  }
})
