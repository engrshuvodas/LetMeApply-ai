import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../api/index.js'
import { digest } from '../store.js'
test('only the admin sees usage and can remove or restore access', async (t) => {
  const s = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => s.once('listening', resolve))
  t.after(() => s.close())
  const api = 'http://127.0.0.1:' + s.address().port + '/api/dashboard?'
  const post = (action, body, cookie = '') =>
    fetch(api + action, {
      method: 'POST',
      headers: {
        'X-LetMeApply': '1',
        'Content-Type': 'application/json',
        cookie,
      },
      body: JSON.stringify(body),
    })
  const get = (action, cookie = '') =>
    fetch(api + action, { headers: { cookie } })
  const cookie = (r) => r.headers.get('set-cookie').split(';')[0]
  const password = 'sample-pass'
  // Sign-up opens a working session straight away, with no approval step.
  const owner = cookie(
    await post('register', { username: 'engrshuvodas', password }),
  )
  const user = cookie(await post('register', { username: 'member', password }))
  const id = digest('member')
  // Accounts made by automated checks are neither listed nor counted.
  for (const username of [
    'demo-kzs-oo7vqvsrrm',
    'check-5e7cb556c367d5051a0b',
    'cli-8f9dfde39e6a934bf5a1a970f0344254',
  ])
    assert.equal((await post('register', { username, password })).status, 200)
  // A person may still have a name that starts the same way.
  await post('register', { username: 'demo-rahim', password })
  const synced = await get('sync', user)
  assert.equal(synced.status, 200)
  assert.equal(synced.headers.get('x-admin'), null)
  assert.equal((await get('sync', owner)).headers.get('x-admin'), '1')
  // Nobody else can read the list or change access.
  assert.equal((await get('admin')).status, 401)
  assert.equal((await get('admin', user)).status, 403)
  const own = digest('engrshuvodas')
  assert.equal(
    (await post('admin', { id: own, action: 'block' }, user)).status,
    403,
  )
  assert.equal(
    (await post('admin', { id: own, action: 'block' }, owner)).status,
    400,
  )
  const { version } = await synced.json()
  const values = {
    company: 'Private Company',
    role: 'Developer',
    url: 'https://example.com/job',
    status: 'Applied',
  }
  assert.equal(
    (await post('write', { kind: 'job', version, values }, user)).status,
    200,
  )
  const pages = { Kanban: 3, 'Not a page': 9, Overview: -1 }
  assert.deepEqual(await (await post('usage', { pages }, user)).json(), {
    saved: true,
  })
  assert.deepEqual(await (await post('usage', { pages }, user)).json(), {
    saved: false,
  })
  await post('login', { username: 'member', password })
  const body = await (await get('admin', owner)).text()
  // The list carries usage only: no job details, hashes, sessions or tokens.
  for (const secret of ['Private Company', 'password', 'salt', 'session'])
    assert.ok(!body.includes(secret), secret)
  const { total, users } = JSON.parse(body)
  assert.equal(total, 3)
  assert.deepEqual(users.map((u) => u.username).sort(), [
    'demo-rahim',
    'engrshuvodas',
    'member',
  ])
  const seen = users.find((u) => u.id === id)
  assert.equal(seen.logins, 2)
  assert.equal(seen.applications, 1)
  assert.deepEqual(seen.pages, { Kanban: 3 })
  assert.deepEqual(
    seen.events.map((e) => e.what),
    ['Signed in', 'Added an application', 'Created account'],
  )
  assert.equal((await post('admin', { id, action: 'block' }, owner)).status, 200)
  assert.equal((await get('sync', user)).status, 401)
  assert.equal(
    (await post('login', { username: 'member', password })).status,
    403,
  )
  assert.equal(
    (await post('login', { username: 'member', password: 'wrong-pass' }))
      .status,
    401,
  )
  assert.equal((await post('admin', { id, action: 'restore' }, owner)).status, 200)
  const again = await post('login', { username: 'member', password })
  assert.equal(again.status, 200)
  assert.equal(
    (await (await get('sync', cookie(again))).json()).jobs.length,
    1,
  )
})
