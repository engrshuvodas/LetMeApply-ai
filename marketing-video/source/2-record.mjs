// Runs the real app on this computer with made-up data and photographs each step.
// APP_DIR is a copy of the project with node_modules and a finished build.
import { createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createHash, randomBytes } from 'node:crypto'
import path from 'node:path'
import fs from 'node:fs'
const here = path.dirname(fileURLToPath(import.meta.url))
const dir = path.resolve(process.env.APP_DIR || path.join(here, '../..'))
process.chdir(dir)
const need = createRequire(path.join(dir, 'package.json'))
const { chromium } = need('@playwright/test')
const express = need('express')
const app = (await import(pathToFileURL(path.join(dir, 'api/index.js')))).default
app.use(express.static('dist'))
const { addresses } = await import(pathToFileURL(path.join(dir, 'src/routes.js')))
app.get(addresses, (req, res) => res.sendFile('index.html', { root: 'dist' }))
const out = path.join(here, '../build/shots')
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const server = app.listen(4198, '127.0.0.1'), url = 'http://127.0.0.1:4198'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const p = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 })
p.setDefaultTimeout(12000)
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
const rects = {}
const snap = (name, o = {}) => p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 93, ...o })
const mark = async (name, loc) => { rects[name] = await loc.first().boundingBox() }
const settle = (ms = 700) => p.waitForTimeout(ms)
const nav = async (name) => { await p.locator('nav button', { hasText: new RegExp('^\\s*' + name) }).first().click(); await p.mouse.move(700, 5); await settle() }

await p.goto(url + '/#settings')
await p.locator('#switch-account').click()
await p.fill('#username', 'alex-demo')
await p.fill('#pass', randomBytes(9).toString('hex'))
await p.locator('button[type=submit]').click()
await p.locator('nav').waitFor()
const day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
const jobs = [
  ['Maple Cloud', 'Junior Developer', 'Rejected', -15, null, 'Mumbai', 'HTML, CSS'],
  ['Lumen Works', 'Software Engineer', 'Offer', -20, 4, 'Hyderabad', 'JavaScript, SQL'],
  ['Orbit Analytics', 'Web Developer', 'Applied', -7, 0, 'Remote', 'Vue, Node.js'],
  ['Silverline Tech', 'Product Engineer', 'Ready for your review', null, null, 'Remote', 'Next.js'],
  ['Quartz Studio', 'Frontend Engineer', 'Ready for your review', null, null, 'Kolkata', 'React, Figma'],
  ['Harbor Digital', 'UI Engineer', 'Assessment pending', -6, 1, 'Bengaluru', 'CSS, React'],
  ['Cedar Systems', 'React Developer', 'Applied', -4, 3, 'Pune', 'React, Redux'],
  ['Pinegrove Apps', 'JavaScript Developer', 'Applied', -1, 6, 'Chennai', 'JavaScript'],
  ['Bluepeak Software', 'Full Stack Developer', 'Interview', -9, 2, 'Remote', 'Node.js, React'],
]
await p.evaluate(async (list) => {
  const u = '/api/dashboard?', send = (kind, version, values) => fetch(u + 'write', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' }, body: JSON.stringify({ kind, version, values }) }).then(async (r) => { const j = await r.json(); if (!r.ok) throw Error(kind + ' ' + j.error); return j })
  let db = await (await fetch(u + 'sync')).json()
  db = await send('theme', db.version, { theme: 'dark' })
  db = await send('profile', db.version, { ...db.workspace.profile, name: 'Alex Carter', skills: 'React, JavaScript, Node.js, CSS, HTML, SQL', roles: 'Full Stack Developer' })
  for (const v of list) db = await send('job', db.version, v)
}, jobs.map(([company, role, status, d, f, location, skills], n) => ({ company, role, status, url: 'https://example.com/jobs/' + (n + 1), date: d === null ? '' : day(d), follow: f === null ? '' : day(f), location, skills, source: n % 2 ? 'LinkedIn' : 'Company careers page' })))
await p.reload(); await p.locator('nav').waitFor(); await p.mouse.move(700, 5); await settle(1200)

// 1. Add a job
await snap('home')
const add = p.getByRole('button', { name: 'Add job' }).first()
await mark('add', add)
await add.click(); await settle()
await snap('form-0')
const field = (n) => p.locator(`.editform [name=${n}]`)
const type = async (name, text, steps) => {
  await mark(name, field(name)); await field(name).click()
  for (let k = 1; k <= steps; k++) { await field(name).fill(text.slice(0, Math.ceil(text.length * k / steps))); await p.waitForTimeout(60); await snap(`form-${name}-${k}`) }
}
const fresh = { company: 'Northwind Labs', role: 'Frontend Developer', url: 'https://northwind.example/careers/frontend', source: 'LinkedIn' }
await type('company', fresh.company, 7); await type('role', fresh.role, 7); await type('url', fresh.url, 7); await type('source', fresh.source, 5)
await p.locator('.editform [name=status]').selectOption('Applied')
await field('location').fill('Remote'); await field('skills').fill('React, TypeScript, CSS')
await p.locator('.editform [type=submit]').click(); await p.getByText('Saved to workspace').waitFor(); await settle(350)
await snap('saved')
await settle(3500)

// 2. The same job again
await p.keyboard.press('Escape'); await nav('Overview')
await p.getByRole('button', { name: 'Add job' }).first().click(); await settle(400)
for (const k of ['company', 'role', 'url', 'source']) await field(k).fill(fresh[k])
const problem = p.locator('.editform .problem'); await problem.scrollIntoViewIfNeeded(); await settle(400)
await p.locator('.editform [type=submit]').scrollIntoViewIfNeeded(); await settle(400)
await mark('problem', problem); await snap('duplicate'); console.log('duplicate:', await problem.innerText())
await p.keyboard.press('Escape'); await settle(400)

// 3. Dashboard
await nav('Overview'); await snap('dash-top')
await p.evaluate(() => scrollTo(0, 520)); await settle(500); await snap('dash-mid'); await p.evaluate(() => scrollTo(0, 0))
await nav('Analytics'); await snap('analytics')
await nav('Skill match'); await snap('skills')

// 4. Board: the moving card is photographed on its own
await nav('Kanban')
// Bring Applied and Interview into view together.
const slide = () => p.locator('.board').evaluate((e) => (e.scrollLeft = 508))
await slide(); await settle(300)
const card = p.locator('.lane [data-job]', { hasText: 'Cedar Systems' }).first()
await mark('card', card); await mark('lane', p.locator('.lane[data-stage="Interview"]')); await snap('board-0')
await card.screenshot({ path: path.join(out, 'card.jpg'), type: 'jpeg', quality: 95 })
await card.evaluate((e) => (e.style.visibility = 'hidden')); await snap('board-1')
await card.evaluate((e) => (e.style.visibility = ''))
await p.evaluate(() => {
  const from = [...document.querySelectorAll('.lane [data-job]')].find((e) => e.textContent.includes('Cedar Systems')), dataTransfer = new DataTransfer()
  from.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }))
  document.querySelector('.lane[data-stage="Interview"]').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }))
})
await p.locator('.lane[data-stage="Interview"] [data-job]', { hasText: 'Cedar Systems' }).waitFor(); await slide(); await settle(500)
await mark('cardAfter', p.locator('.lane[data-stage="Interview"] [data-job]', { hasText: 'Cedar Systems' })); await snap('board-2')
await settle(4500)

// 5. Follow-ups
await nav('Follow-ups'); await mark('due', p.locator('.reminder')); await snap('follow')

// 6. Connect an assistant through the real sign-in flow, then let it add a job
const redirect_uri = 'https://claude.ai/api/mcp/auth_callback', resource = url + '/mcp'
const { client_id } = await (await fetch(url + '/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Claude', redirect_uris: [redirect_uri], token_endpoint_auth_method: 'none' }) })).json()
const code_verifier = randomBytes(32).toString('base64url')
await p.route(redirect_uri + '*', (r) => r.fulfill({ body: 'OK' }))
await p.goto(url + '/authorize?' + new URLSearchParams({ client_id, resource, redirect_uri, state: 'demo', response_type: 'code', code_challenge_method: 'S256', code_challenge: createHash('sha256').update(code_verifier).digest('base64url') }))
await p.locator('input[value=write]').waitFor(); await settle(900); await snap('consent-0')
await mark('write', p.locator('input[value=write]')); await p.locator('input[value=write]').check(); await settle(300); await snap('consent-1')
await mark('allow', p.locator('#allow')); await mark('consent', p.locator('.consent-ui section'))
await p.locator('#allow').click(); await p.waitForURL(redirect_uri + '*')
const code = new URL(p.url()).searchParams.get('code')
const { access_token } = await (await fetch(url + '/token', { method: 'POST', body: new URLSearchParams({ client_id, resource, redirect_uri, code_verifier, code, grant_type: 'authorization_code' }) })).json()
await p.goto(url); await p.locator('nav').waitFor(); await nav('Applications'); await snap('apps-0')
const tool = async (name, args) => {
  const r = await (await fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: 'Bearer ' + access_token }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })).json()
  if (r.result?.isError !== undefined && r.result.isError) throw Error(r.result.content[0].text)
  return JSON.parse(r.result.content[0].text)
}
const made = await tool('add_application', { company: 'Brightside AI', role: 'AI Engineer Intern', url: 'https://brightside.example/jobs/ai-intern', source: 'Company careers page' })
console.log('assistant:', await tool('update_status', { id: made.id, status: 'Applied' }))
await p.reload(); await p.locator('nav').waitFor(); await nav('Applications')
await mark('newJob', p.locator('[data-job]', { hasText: 'Brightside AI' })); await snap('apps-1')
await nav('AI Connections'); await p.getByText('Disconnect', { exact: true }).waitFor()
// Show the public address instead of this computer's test address.
await p.evaluate((from) => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) w.currentNode.data = w.currentNode.data.replace(from, 'https://letmeapply-ai.vercel.app') ; for (const e of document.querySelectorAll('input')) e.value = e.value.replace(from, 'https://letmeapply-ai.vercel.app') }, url)
await mark('codex', p.getByText('Use your tracker from Codex')); await mark('claude', p.getByText('Bring your applications into')); await mark('off', p.locator('[data-link]'))
await mark('link', p.locator('.linkrow')); await snap('connections')
fs.writeFileSync(path.join(out, 'rects.json'), JSON.stringify(rects, null, 1))
console.log(rects)
await browser.close(); server.close()
