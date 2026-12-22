import express from 'express'
import { rateLimit } from 'express-rate-limit'
import {
  origin,
  sign,
  open,
  nonce,
  account,
  digest,
  save,
  load,
  newUser,
  Conflict,
} from '../store.js'
import { encode, verify } from '../credentials.js'
import { auth, consent, requestInfo } from '../oauth.js'
import { mcp } from '../mcp.js'
import { Invalid } from '../mutate.js'
const app = express()
export default app
app.disable('x-powered-by')
if (process.env.VERCEL) app.set('trust proxy', 1)
app.use((req, res, next) => {
  res.set({
    'Cache-Control': 'private, no-store',
    'X-Sync-Time': new Date().toISOString(),
    'X-Content-Type-Options': 'nosniff',
  })
  if (
    req.get('Origin') &&
    req.get('Origin') !== origin &&
    ['/mcp', '/api/dashboard'].includes(req.path)
  )
    return res.sendStatus(403)
  next()
})
app.use(auth)
app.all('/mcp', express.json({ limit: '128kb' }), mcp)
const limit = rateLimit({
  windowMs: 600000,
  limit: 15,
  skip: (req) =>
    !['login', 'register', 'password', 'trust', 'pair'].some((k) =>
      Object.hasOwn(req.query, k),
    ),
})
app.all(
  '/api/dashboard',
  limit,
  express.json({ limit: '3mb' }),
  async (req, res) => {
    const post = req.method === 'POST',
      q = req.query,
      has = (k) => Object.hasOwn(q, k),
      b = req.body || {}
    if (!post && req.method !== 'GET') return res.sendStatus(405)
    if (post && (req.get('X-Mission') !== '1' || !req.is('application/json')))
      return res.sendStatus(403)
    const cookie = (v, age = 43200000) =>
      res.cookie('mh', v, {
        httpOnly: true,
        secure: !!process.env.VERCEL,
        sameSite: 'lax',
        path: '/api',
        maxAge: age,
      })
    if (post && has('logout')) {
      cookie('', 0)
      return res.json({})
    }
    // The browser holds the random secret. The displayed fingerprint cannot sign in.
    const device = open(
      'browser',
      req.get('cookie')?.match(/(?:^|; *)mh_device=([^;]+)/)?.[1],
    )
    function issueDevice(id) {
      const secret = nonce()
      const ttl = 90 * 86400
      res.cookie('mh_device', sign('browser', { id, secret }, ttl), {
        httpOnly: true,
        secure: !!process.env.VERCEL,
        sameSite: 'strict',
        path: '/api',
        maxAge: ttl * 1000,
      })
      return digest(secret)
    }
    if (post && has('pair')) {
      if (!/^[a-z0-9][a-z0-9_-]{2,39}$/.test(b.username))
        return res.sendStatus(400)
      const id = digest(b.username)
      const fingerprint =
        device?.id === id ? digest(device.secret) : issueDevice(id)
      return res.json({ fingerprint })
    }
    if (post && (has('login') || has('register'))) {
      const name = String(b.username || '')
        .trim()
        .toLowerCase()
      if (
        has('login') &&
        !has('register') &&
        name === 'admin' &&
        b.password === 'admin'
      ) {
        const owner = device && (await account(device.id))
        const trusted = owner?.u.trustedBrowser
        if (
          !trusted ||
          trusted.until <= Date.now() ||
          trusted.fingerprint !== digest(device.secret)
        )
          return res
            .status(401)
            .json({
              error:
                'This browser is not approved. Use your full account credentials.',
            })
        cookie(
          sign(
            'session',
            { id: owner.id, key: owner.u.session, device: trusted.grant },
            43200,
          ),
        )
        return res.json({})
      }
      if (
        !/^[a-z0-9][a-z0-9_-]{2,39}$/.test(name) ||
        typeof b.password !== 'string' ||
        b.password.trim().length < 12 ||
        b.password.length > 128
      )
        return res.status(400).json({
          error:
            'Use a 3–40 character username and a 12–128 character password.',
        })
      const id = digest(name),
        a = await account(id)
      let u = a?.u
      if (has('register')) {
        if (a)
          return res.status(409).json({ error: 'Choose a different username.' })
        u = newUser(name, await encode(b.password))
        await save('accounts/' + id + '.json', u)
      } else if (!u || !(await verify(b.password, u.password)))
        return res
          .status(401)
          .json({ error: 'Incorrect username or password.' })
      cookie(sign('session', { id, key: u.session }, 43200))
      return res.json({})
    }
    const ticket = open(
      'session',
      req.get('cookie')?.match(/(?:^|; *)mh=([^;]+)/)?.[1],
    )
    const a = ticket && (await account(ticket.id))
    if (!a || ticket.key !== a.u.session) return res.status(401).json({})
    const { u } = a
    const trusted = u.trustedBrowser
    if (
      ticket.device &&
      (!trusted ||
        ticket.device !== trusted.grant ||
        trusted.until <= Date.now() ||
        device?.id !== a.id ||
        digest(device.secret) !== trusted.fingerprint)
    )
      return res.status(401).json({})
    if (!post && has('trust')) {
      return res.json({
        until: trusted?.until > Date.now() ? trusted.until : null,
        here:
          !!trusted &&
          device?.id === a.id &&
          trusted.fingerprint === digest(device.secret),
      })
    }
    if (post) {
      if (has('trust')) {
        if (b.revoke === true) {
          delete u.trustedBrowser
          await a.commit()
          if (ticket.device) cookie('', 0)
          return res.json({ signedOut: !!ticket.device })
        }
        if (!(await verify(b.password, u.password)))
          return res
            .status(403)
            .json({ error: 'Enter your full account password.' })
        if (
          b.fingerprint !== undefined &&
          !/^[a-f0-9]{64}$/.test(b.fingerprint)
        )
          return res.sendStatus(400)
        const fingerprint = b.fingerprint ?? issueDevice(a.id)
        u.trustedBrowser = {
          fingerprint,
          grant: nonce(),
          until: Date.now() + 90 * 86400000,
        }
        await a.commit()
        return res.json({ until: u.trustedBrowser.until })
      }
      if (has('password')) {
        if (!(await verify(b.password, u.password)))
          return res.status(403).json({ error: 'Incorrect current password.' })
        if (
          typeof b.newPassword !== 'string' ||
          b.newPassword.trim().length < 12 ||
          b.newPassword.length > 128 ||
          b.newPassword !== b.confirmPassword ||
          b.newPassword === b.password
        )
          throw new Invalid('Choose a different 12–128 character password.')
        u.password = await encode(b.newPassword)
        delete u.trustedBrowser
        u.session = nonce()
        u.grants = []
        await a.commit()
        cookie('', 0)
        return res.json({ changed: true })
      }
      if (has('request')) {
        const { name, provider, redirect, scopes } = requestInfo(b.ticket)
        return res.json({
          name,
          provider,
          redirect,
          scopes,
          username: u.username,
        })
      }
      if (has('consent') && b.username !== u.username)
        return res
          .status(409)
          .json({ error: 'Account changed. Restart the connection.' })
      if (has('consent')) return res.json({ redirect: await consent(a, b) })
      if (has('disconnect')) {
        u.grants = u.grants.filter((g) => g.id !== b.id)
        await a.commit()
        return res.json({})
      }
      if (!has('write') && !has('status')) return res.sendStatus(400)
      const db = a.current()
      if (b.version !== db.version)
        return res
          .status(409)
          .json({ latest: db, error: 'Workspace changed. Reopen this form.' })
      if (!has('status') && ['status', 'log'].includes(b.kind))
        return res.sendStatus(400)
      await a.apply(has('status') ? { ...b, kind: 'status' } : b)
      const next = a.current()
      await a.commit()
      return res.json(next)
    }
    if (has('connections'))
      return res.json({
        username: u.username,
        links: u.grants
          .filter((g) => g.refreshEnd > Date.now())
          .map(({ id, provider, name, createdAt, scopes, lastWrite }) => ({
            id,
            provider,
            name,
            createdAt,
            scopes,
            lastWrite,
          })),
      })
    const db = a.current()
    if (has('document')) {
      const doc = db.workspace.documents.find(
        (d) => d.id === q.document && d.file,
      )
      if (!doc) return res.sendStatus(404)
      const file = await load('documents/' + a.id + '/' + doc.id + '.pdf')
      return res
        .type('application/pdf')
        .attachment('resume.pdf')
        .send(Buffer.from(file.value, 'base64'))
    }
    res.json(db.version === q.version ? { unchanged: true } : db)
  },
)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err instanceof Invalid)
    return res.status(400).json({ error: err.message })
  if (err instanceof Conflict)
    return res.status(409).json({ error: 'Please sync before retrying.' })
  if (err.name === 'InvalidRequestError' || err.name === 'InvalidScopeError')
    return res.status(400).json({
      error: 'Request expired or invalid. Start again from the AI client.',
    })
  console.error('Request failed', err.name, err.code)
  res.status(500).json({ error: 'Unable to complete this request.' })
})
