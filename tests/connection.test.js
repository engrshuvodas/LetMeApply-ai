import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes, createHash } from 'node:crypto'
import app from '../api/index.js'
import { origin } from '../store.js'
const random = () => randomBytes(32).toString('base64url')
test('MCP discovery, consent, PKCE, per-user writes, rotation and disconnect', async (t) => {
  const url = process.env.LIVE_TEST_URL || origin
  if (url === origin) {
    const s = app.listen(4198, '127.0.0.1')
    t.after(() => s.close())
  }
  const api = '/api/dashboard?',
    resource = url + '/mcp'
  const get = (path, cookie = '') =>
    fetch(url + path, { headers: { cookie }, redirect: 'manual' })
  const post = (path, body, cookie = '', headers = {}) =>
    fetch(url + path, {
      method: 'POST',
      headers: {
        cookie,
        'X-LetMeApply': '1',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })
  const json = async (r) => {
    const response = await r
    if (!response.ok)
      throw Error(
        new URL(response.url).pathname +
          ' ' +
          response.status +
          ' ' +
          (await response.text()).slice(0, 125),
      )
    return response.json()
  }
  const user = async () => {
    const username = 'demo-' + random().slice(0, 14).toLowerCase()
    const r = await post(api + 'register', { username, password: random() })
    await json(r)
    return { username, cookie: r.headers.get('set-cookie').split(';')[0] }
  }
  assert.equal((await get('/mcp')).status, 401)
  assert.equal(
    (await json(get('/.well-known/oauth-protected-resource/mcp'))).resource,
    resource,
  )
  assert.equal(
    (await json(get('/.well-known/oauth-authorization-server'))).token_endpoint,
    url + '/token',
  )
  const a = await user(),
    b = await user()
  const { cookie, username } = a
  const { version } = await json(get(api + 'sync', cookie))
  const file = Buffer.from('%PDF-1.7\nsynthetic fixture').toString('base64')
  const uploaded = await json(post(api + 'write', {
    kind: 'document', version, values: {kind:'Resume',name:'Demo',file}
  },cookie))
  const doc = api + 'document=' + uploaded.workspace.documents[0].id
  assert.equal((await get(doc,b.cookie)).status,404)
  assert.equal((await get(doc,cookie)).status,200)
  for (const redirect_uri of [
    'http://127.0.0.1:54123/callback',
    'https://claude.ai/api/mcp/auth_callback',
  ]) {
    const write = redirect_uri.startsWith('http:')
    const { client_id } = await json(
      post('/register', {
        redirect_uris: [redirect_uri],
        client_name: write ? 'Codex demo' : 'Claude demo',
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
      }),
    )
    const code_verifier = random()
    const req = new URLSearchParams({
      client_id,
      redirect_uri,
      response_type: 'code',
      state: 'test',
      resource,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256')
        .update(code_verifier)
        .digest('base64url'),
    })
    const r = await get('/authorize?' + req)
    assert.equal(r.status, 303)
    const ticket = new URL(r.headers.get('location')).hash.slice(11)
    assert.equal(
      (await json(post(api + 'request', { ticket }, cookie))).username,
      username,
    )
    const approve = {
      ticket,
      username,
      approve: true,
      permissions: write ? ['read', 'write', 'resume'] : ['read'],
    }
    assert.equal((await post(api + 'consent', approve, b.cookie)).status, 409)
    const callback = new URL(
      (await json(post(api + 'consent', approve, cookie))).redirect,
    )
    assert.equal(callback.searchParams.get('state'), 'test')
    const token = (body) =>
      fetch(url + '/token', {
        method: 'POST',
        body: new URLSearchParams({ client_id, resource, ...body }),
      })
    const params = {
      grant_type: 'authorization_code',
      code: callback.searchParams.get('code'),
      code_verifier,
      redirect_uri,
    }
    assert.equal(
      (await token({ ...params, code_verifier: random() })).status,
      400,
    )
    const original = await json(token(params))
    assert.equal((await token(params)).status, 400)
    const rotate = {
      grant_type: 'refresh_token',
      refresh_token: original.refresh_token,
    }
    const { access_token } = await json(token(rotate))
    assert.equal((await token(rotate)).status, 400)
    const rpc = (method, params = {}) =>
      post('/mcp', { jsonrpc: '2.0', id: 1, method, params }, '', {
        Authorization: 'Bearer ' + access_token,
        Accept: 'application/json, text/event-stream',
      })
    const tools = (await json(rpc('tools/list'))).result.tools.map(
      (t) => t.name,
    )
    assert.equal(tools.includes('add_application'), write)
    assert.equal(tools.includes('record_form_steps'), write)
    assert.equal(tools.includes('get_resume'), write)
    const call = async (name, args) => {
      const reply = await json(rpc('tools/call', { name, arguments: args }))
      assert.ok(!reply.result.isError, reply.result.content[0].text)
      return JSON.parse(reply.result.content[0].text)
    }
    assert.equal((await call('get_profile', {})).name, username)
    if (write) {
      const resume = await json(rpc('tools/call', {name:'get_resume',arguments:{}}))
      assert.equal(resume.result.content[0].resource.blob,file)
      const { id } = await call('add_application', {
        company: 'Sample',
        role: 'Tester',
        url: 'https://example.org/role',
      })
      const fields = [{ label: 'Preferred location?', value: 'Remote only' }]
      await call('record_form_steps', { id, steps: [{ title: 'Basics', fields }] })
      const details = await call('get_application', { id })
      assert.deepEqual(details.job.formSteps[0].fields, fields)
      await call('add_comment', { id, text: 'Testing' })
      await call('update_status', { id, status: 'On hold' })
      await call('add_work_log', {
        id,
        reason: 'Testing',
        fields: 'No submission',
      })
      const db = await json(get(api + 'sync', cookie))
      assert.equal(db.jobs[0].status, 'On hold')
      assert.equal(db.workspace.logs.length, 5)
      assert.deepEqual(db.jobs[0].formSteps[0].fields, fields)
      const fails = async (name, args) => {
        const reply = await json(rpc('tools/call', { name, arguments: args }))
        assert.ok(reply.result.isError, name)
      }
      // A follow-up needs an active application.
      await fails('set_follow_up', { id, date: '2099-01-05' })
      await call('save_document', {
        id,
        kind: 'Resume',
        name: 'Sample resume',
        text: 'Tailored text',
      })
      // The user's own resume stays the source, not the tailored copy.
      const own = await json(rpc('tools/call', { name: 'get_resume', arguments: {} }))
      assert.equal(own.result.content[0].resource.blob, file)
      await call('save_document', {
        id,
        kind: 'Cover letter',
        name: 'Sample letter',
        text: 'Dear team',
      })
      await call('update_status', { id, status: 'Applied' })
      await call('set_follow_up', { id, date: '2099-01-05' })
      await fails('set_follow_up', { id, date: '2001-01-05' })
      await fails('save_interview', { id, round: 'No time given' })
      await call('save_interview', {
        id,
        round: 'First round',
        when: '2099-01-04T10:30',
        notes: 'Prepare',
      })
      const { interviews } = await call('list_interviews', {})
      await call('save_interview', {
        id,
        interview_id: interviews[0].id,
        state: 'Completed',
      })
      await call('save_document', {
        id,
        kind: 'Cover letter',
        name: 'Later letter',
        text: 'Written after applying',
      })
      const { job, interviews: rounds } = await call('get_application', { id })
      assert.equal(job.follow, '2099-01-05')
      assert.deepEqual(
        rounds.map((x) => [x.round, x.state, x.notes]),
        [['First round', 'Completed', 'Prepare']],
      )
      const { documents } = await call('list_documents', {})
      const letter = documents.find((d) => d.name === 'Sample letter')
      // Documents saved after applying do not replace the versions that were used.
      assert.equal(job.letter, letter.id)
      assert.equal((await call('get_document', { id: letter.id })).text, 'Dear team')
      const after = await json(get(api + 'sync', cookie))
      assert.ok(!JSON.stringify(after.workspace.logs).includes('Dear team'))
      assert.equal((await json(get(api + 'sync', b.cookie))).jobs.length, 0)
    }
    const { links } = await json(get(api + 'connections', cookie))
    await json(post(api + 'disconnect', { id: links[0].id }, cookie))
    assert.equal((await rpc('tools/list')).status, 401)
  }
})
