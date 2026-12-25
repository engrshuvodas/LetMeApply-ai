import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addresses } from '../src/routes.js'
test('every page address opens the app on the live site', () => {
  const { rewrites } = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url)),
  )
  const app = rewrites.filter((r) => r.destination === '/index.html')
  assert.deepEqual(
    app.map((r) => r.source),
    addresses,
  )
  assert.equal(new Set(rewrites.map((r) => r.source)).size, rewrites.length)
})
