import { chromium } from '@playwright/test'
import { createHash, randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import app from '../api/index.js'
import express from 'express'
import { addresses } from '../src/routes.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const url = process.env.LIVE_TEST_URL || 'http://127.0.0.1:4198'
const local = !process.env.LIVE_TEST_URL
app.use(express.static('dist'))
app.get(addresses, (req, res) => res.sendFile('index.html', { root: 'dist' }))
const server = local ? app.listen(4198, '127.0.0.1') : null
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 820 } })
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url + '/#settings')
  await p.locator('#switch-account').click()
  await p.fill('#username', 'check-' + randomBytes(10).toString('hex'))
  const fullPassword = randomBytes(30).toString('hex')
  await p.fill('#pass', fullPassword)
  await p.locator('button[type="submit"]').click()
  await p.getByText('Set up Codex').click()
  await p.getByText('No apps connected yet').waitFor()
  assert.match(
    await p.locator('nav').innerText(),
    /insights.*settings.*ai connections.*personal/is,
  )
  await p.setViewportSize({ width: 375, height: 800 })
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    375,
  )
  const redirect_uri = 'http://127.0.0.1:50261/callback'
  const reg = await fetch(url + '/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Browser demo',
      redirect_uris: [redirect_uri],
      token_endpoint_auth_method: 'none',
    }),
  })
  const { client_id } = await reg.json()
  const code_verifier = randomBytes(32).toString('base64url'),
    resource = url + '/mcp'
  const query = new URLSearchParams({
    client_id,
    resource,
    redirect_uri,
    state: 'demo',
    code_challenge_method: 'S256',
    response_type: 'code',
    code_challenge: createHash('sha256')
      .update(code_verifier)
      .digest('base64url'),
  })
  await p.route(redirect_uri + '*', (route) =>
    route.fulfill({ body: 'OK', contentType: 'text/plain' }),
  )
  await p.goto(url + '/authorize?' + query)
  await p.locator('input[value=write]').check()
  await p.locator('#allow').click()
  await p.waitForURL(redirect_uri + '*')
  const code = new URL(p.url()).searchParams.get('code')
  assert.ok(code)
  const exchange = await fetch(url + '/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id,
      resource,
      redirect_uri,
      code_verifier,
      code,
      grant_type: 'authorization_code',
    }),
  })
  const { access_token } = await exchange.json()
  assert.ok(access_token)
  const client = new Client({ name: 'test', version: '1' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(resource), {
      requestInit: { headers: { Authorization: 'Bearer ' + access_token } },
    }),
  )
  const { tools } = await client.listTools()
  assert.ok(tools.some(t => t.name === 'record_form_steps'))
  assert.equal(tools.length, 12)
  const added = await client.callTool({
    name: 'add_application',
    arguments: {
      company: 'Demo Studios',
      role: 'Sample',
      url: 'https://example.org/sample',
    },
  })
  assert.ok(!added.isError)
  await p.goto(url + '/')
  await p.getByText('Demo Studios', { exact: true }).first().waitFor()
  await p.setViewportSize({ width: 1366, height: 820 })
  await p.locator('#entries [data-job]').first().click()
  await p.getByRole('button',{name:'Add steps'}).click()
  await p.getByLabel('Page or section').fill('Contact')
  await p.getByLabel('How you got here').fill('Search → Careers → Apply')
  await p.getByText('+ Add field').click()
  await p.getByLabel('Original question').fill('Why <test>?')
  await p.getByLabel('Exact answer').fill('First line\nSecond line')
  await p.getByText('+ Add step',{exact:true}).click()
  await p.getByLabel('Page or section').last().fill('Review')
  await p.getByLabel('Result').last().fill('Saved draft')
  await p.locator('.editform [type=submit]').click()
  await p.getByText('Form history · 2').waitFor()
  assert.equal(await p.locator('.answer').textContent(),'First line\nSecond line')
  await p.getByText('Why <test>?').waitFor()
  await p.getByText('Saved draft').waitFor()
  await p.locator('dialog [aria-label=Close]').click()
  await p.getByRole('button', { name: 'AI Connections', exact: true }).click()
  await p.getByText('Disconnect', { exact: true }).click()
  await p.getByText('No apps connected yet').waitFor()
  await client.close()
  await p.getByRole('button', { name: 'Security', exact: true }).click()
  await p.getByText('Change password').first().waitFor()
  assert.equal(await p.getByText('Quick sign-in').count(), 0)
  assert.deepEqual(errors, [])
  console.log(
    'Browser signup, mobile layout, OAuth grant, SDK handshake, application visibility and disconnect passed.',
  )
} finally {
  await browser.close()
  server?.close()
}
