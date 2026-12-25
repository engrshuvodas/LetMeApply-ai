import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../api/index.js'
import { digest, load, save, account, newUser, rename } from '../store.js'
import { encode } from '../credentials.js'
test('reset links, sign-up switch, deletion and admin history', async (t) => {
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
  const sync = (cookie) => fetch(api + 'sync', { headers: { cookie } })
  const cookie = (r) => r.headers.get('set-cookie').split(';')[0]
  // Seed directly: the server limits sign-in attempts.
  const password = 'sample-pass'
  for (const name of ['engrshuvodas', 'member'])
    await save(
      'accounts/' + digest(name) + '.json',
      newUser(name, await encode(password)),
    )
  const id = digest('member')
  const owner = cookie(
    await post('login', { username: 'engrshuvodas', password }),
  )
  const user = cookie(await post('login', { username: 'member', password }))
  const manage = (body, who = owner) => post('admin', body, who)

  assert.equal((await manage({ action: 'reset', id }, user)).status, 403)
  assert.equal(
    (await manage({ action: 'reset', id: digest('engrshuvodas') })).status,
    400,
  )
  const old = (await (await manage({ action: 'reset', id })).json()).link
  const { link } = await (await manage({ action: 'reset', id })).json()
  const token = (x) => x.split('#reset=')[1]
  assert.ok(!JSON.stringify(await load('accounts/' + id + '.json')).includes(token(link).split('.')[1]))
  // Asking for a link leaves the user signed in; a newer link replaces the older one.
  assert.equal((await sync(user)).status, 200)
  const next = 'brand-new-pass'
  assert.equal((await post('reset', { token: token(old), password: next })).status, 400)
  assert.equal((await post('reset', { token: token(link), password: 'abc' })).status, 400)
  assert.equal((await post('reset', { token: token(link), password: next })).status, 200)
  assert.equal((await post('reset', { token: token(link), password: next })).status, 400)
  assert.equal((await sync(user)).status, 401)
  assert.equal((await post('login', { username: 'member', password })).status, 401)
  const again = cookie(await post('login', { username: 'member', password: next }))

  assert.equal((await manage({ action: 'signups', open: false })).status, 200)
  assert.equal((await post('register', { username: 'late', password })).status, 403)
  assert.equal((await sync(again)).status, 200)
  assert.equal((await manage({ action: 'signups', open: true })).status, 200)

  await rename(await account(id), 'renamed@example.com')
  await save('documents/' + id + '/resume.pdf', 'demo')
  await save('documents/' + digest('other') + '/resume.pdf', 'keep')
  assert.equal((await manage({ action: 'delete', id, confirm: 'member' })).status, 400)
  assert.equal(
    (await manage({ action: 'delete', id, confirm: 'renamed@example.com' })).status,
    200,
  )
  assert.equal(await account(id), undefined)
  assert.equal(await load('documents/' + id + '/resume.pdf'), undefined)
  assert.equal(await load('aliases/' + digest('renamed@example.com') + '.json'), undefined)
  assert.ok(await load('documents/' + digest('other') + '/resume.pdf'))
  assert.equal((await sync(again)).status, 401)

  const view = await (await fetch(api + 'admin', { headers: { cookie: owner } })).json()
  assert.equal(view.signups, true)
  assert.deepEqual(
    view.history.map((e) => e.what),
    [
      'Deleted account',
      'Opened new accounts',
      'Paused new accounts',
      'Created a password reset link',
      'Created a password reset link',
    ],
  )
  assert.ok(!JSON.stringify(view).includes('#reset='))

  // The admin / admin shortcut can view the page but cannot manage anyone.
  const device = cookie(await post('trust', { password }, owner))
  const quick =
    cookie(await post('login', { username: 'admin', password: 'admin' }, device)) +
    '; ' +
    device
  assert.equal((await sync(quick)).status, 200)
  assert.equal((await manage({ action: 'signups', open: false }, quick)).status, 403)
})
