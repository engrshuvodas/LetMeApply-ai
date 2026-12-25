import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import app from '../api/index.js'
import { validUsername } from '../credentials.js'
test('quick sign-in requires an approved browser and is revocable', async (t) => {
  const s = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => s.once('listening', resolve))
  t.after(() => s.close())
  const api = 'http://127.0.0.1:' + s.address().port + '/api/dashboard?'
  const post = (action, body, cookie = '') =>
    fetch(api + action, {
      method: 'POST',
      headers: { 'X-LetMeApply': '1', 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    })
  const cookie = (r) => r.headers.get('set-cookie').split(';')[0]
  const username = 'sample',
    password = randomUUID(),
    short = { username: 'admin', password: 'admin' }
  const owner = cookie(await post('register', { username, password }))
  const pair = await post('pair', { username }),
    device = cookie(pair)
  const { fingerprint } = await pair.json()
  assert.equal((await post('login', short, device)).status, 401)
  assert.equal(
    (await post('trust', { fingerprint, password: 'admin' }, owner)).status,
    403,
  )
  assert.equal(
    (await post('trust', { fingerprint, password }, owner)).status,
    200,
  )
  assert.equal((await post('login', short)).status, 401)
  const another = cookie(await post('pair', { username }))
  assert.equal((await post('login', short, another)).status, 401)
  const session = cookie(await post('login', short, device))
  const read = (cookie) => fetch(api + 'sync', { headers: { cookie } })
  assert.equal((await read(session)).status, 401)
  const both = session + '; ' + device
  assert.equal(
    (await (await read(both)).json()).workspace.profile.name,
    username,
  )
  assert.equal((await post('trust', { revoke: true }, owner)).status, 200)
  assert.equal((await read(both)).status, 401)
  assert.equal((await post('login', short, device)).status, 401)
  assert.equal((await read(owner)).status, 200)
})
test('an email address works as a username from any browser', async (t) => {
  const s = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => s.once('listening', resolve))
  t.after(() => s.close())
  const post = (action, username, password) =>
    fetch(
      'http://127.0.0.1:' + s.address().port + '/api/dashboard?' + action,
      {
        method: 'POST',
        headers: { 'X-LetMeApply': '1', 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      },
    )
  const password = 'ab3de'
  const email = 'sample.user@example.com'
  assert.equal((await post('register', email, password)).status, 200)
  assert.equal(
    (await post('login', ' Sample.User@Example.com ', password)).status,
    200,
  )
  assert.equal((await post('login', email, randomUUID())).status, 401)
  assert.equal((await post('register', 'four', 'abcd')).status, 400)
  assert.ok(validUsername('sample'))
  for (const bad of ['a@b', '@example.com', 'a b@example.com', '../x@example.com'])
    assert.equal(validUsername(bad), false)
})
