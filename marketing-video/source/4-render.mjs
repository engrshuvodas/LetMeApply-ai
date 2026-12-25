// Draws the video. "node 4-render.mjs 12.5 30" saves single frames to look at; no numbers draws all of it.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import http from 'node:http'
import fs from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..')
const need = createRequire(path.join(path.resolve(process.env.APP_DIR || path.join(root, '..')), 'package.json'))
const { chromium } = need('@playwright/test')
const types = { '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const web = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'text/plain', 'Cache-Control': 'max-age=999' }).end(d)) }).listen(4197, '127.0.0.1')
const FPS = 30, WORKERS = 4, times = process.argv.slice(2).map(Number)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const open = async () => { const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); await p.goto('http://127.0.0.1:4197/source/video.html'); await p.waitForFunction('window.ready', null, { timeout: 15000 }); return p }
const draw = async (p, t, file) => { await p.evaluate((x) => window.seek(x), t); await p.screenshot({ path: file, type: 'jpeg', quality: 94 }) }
const p = await open()
fs.writeFileSync(path.join(root, 'build/cues.json'), JSON.stringify(await p.evaluate(() => window.cues)))
fs.writeFileSync(path.join(root, 'build/groups.json'), JSON.stringify(await p.evaluate(() => window.groups)))
if (times.length) { fs.mkdirSync(path.join(root, 'build/look'), { recursive: true }); for (const t of times) await draw(p, t, path.join(root, `build/look/${t}.jpg`)) }
else {
  const dir = path.join(root, 'build/frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const count = Math.round(await p.evaluate(() => window.total) * FPS), started = Date.now(); let next = 0
  await Promise.all([p, ...await Promise.all(Array.from({ length: WORKERS - 1 }, open))].map(async (page) => { while (next < count) { const from = next; next += 30; for (let n = from; n < Math.min(from + 30, count); n++) await draw(page, n / FPS, path.join(dir, String(n).padStart(5, '0') + '.jpg')) } }))
  console.log(count, 'frames in', Math.round((Date.now() - started) / 1000), 's')
}
await browser.close(); web.close()
