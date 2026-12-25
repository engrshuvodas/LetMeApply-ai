import test from 'node:test'
import assert from 'node:assert/strict'
import app from '../api/index.js'
test('renaming keeps the workspace and retires the old username', async (t) => {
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
  const cookie = (r) => r.headers.get('set-cookie').split(';')[0]
  const read = async (cookie) =>
    (await fetch(api + 'sync', { headers: { cookie } })).json()
  const password = 'first-pass',
    next = 'new.name@example.com'
  const owner = cookie(await post('register', { username: 'old-name', password }))
  await post('register', { username: 'someone', password })
  const before = await read(owner)
  const move = (newUsername, password) =>
    post('username', { newUsername, password }, owner)
  assert.equal((await move(next, 'wrong')).status, 403)
  assert.equal((await move('someone', password)).status, 409)
  assert.equal((await move(' New.Name@Example.com ', password)).status, 200)
  // The open session keeps working and the data is unchanged.
  assert.deepEqual(await read(owner), before)
  assert.equal(
    (await post('login', { username: 'old-name', password })).status,
    401,
  )
  // Neither name can be claimed by someone else.
  for (const username of ['old-name', next])
    assert.equal((await post('register', { username, password })).status, 409)
  const changed = {
    password,
    newPassword: 'second-pass',
    confirmPassword: 'second-pass',
  }
  assert.equal((await post('password', changed, owner)).status, 200)
  const signedIn = await post('login', { username: next, password: 'second-pass' })
  assert.equal(signedIn.status, 200)
  assert.deepEqual(await read(cookie(signedIn)), before)
  // The owner can return to the original name.
  const back = { newUsername: 'old-name', password: 'second-pass' }
  assert.equal((await post('username', back, cookie(signedIn))).status, 200)
  assert.equal(
    (await post('login', { username: 'old-name', password: 'second-pass' }))
      .status,
    200,
  )
})
