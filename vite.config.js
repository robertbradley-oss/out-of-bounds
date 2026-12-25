import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { assets } from './scripts/files.mjs'
export default defineConfig({
  base: './',
  build: { copyPublicDir: false },
  plugins: [
    {
      name: 'game-assets',
      apply: 'build',
      generateBundle() {
        for (const fileName of assets) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync('public/' + fileName) })
        }
      },
    },
  ],
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
})
