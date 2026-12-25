import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import app from '../api/index.js'
import { validUsername } from '../credentials.js'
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
  // The old admin / admin shortcut is gone.
  assert.equal((await post('login', 'admin', 'admin')).status, 401)
  assert.equal((await post('trust')).status, 401)
  assert.ok(validUsername('sample'))
  for (const bad of ['a@b', '@example.com', 'a b@example.com', '../x@example.com'])
    assert.equal(validUsername(bad), false)
})
