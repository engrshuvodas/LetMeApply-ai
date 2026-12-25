import express from 'express'
import { webcrypto } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import {
  origin,
  sign,
  open,
  nonce,
  account,
  findAccount,
  nameTaken,
  rename,
  members,
  block,
  isAdmin,
  removeAccount,
  startReset,
  findReset,
  signupsOpen,
  setSignups,
  adminHistory,
  recordAdmin,
  digest,
  save,
  load,
  newUser,
  Conflict,
} from '../store.js'
import { encode, verify, validUsername } from '../credentials.js'
import { auth, consent, requestInfo } from '../oauth.js'
import { mcp } from '../mcp.js'
import { Invalid } from '../mutate.js'
import { track, trackLogin, trackPages } from '../usage.js'
const app = express()
const active = (t) => !!t && (t.persistent === true || t.until > Date.now())
const importDeviceKey = (encoded) =>
  webcrypto.subtle.importKey(
    'spki',
    Buffer.from(encoded, 'base64'),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  )
// A sign-in must not fail because its usage entry could not be saved.
const saveUsage = (a) =>
  a.commit().catch((e) => console.warn('Usage not saved', e.name))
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
    ![
      'login',
      'register',
      'password',
      'username',
      'reset',
      'trust',
      'pair',
      'challenge',
      'bind',
    ].some((k) => Object.hasOwn(req.query, k)),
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
    if (post && (req.get('X-LetMeApply') !== '1' || !req.is('application/json')))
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
    function issueDevice(id, secret = nonce(), days = 90) {
      const ttl = days * 86400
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
      if (!validUsername(b.username))
        return res.sendStatus(400)
      const id = (await findAccount(b.username))?.id ?? digest(b.username)
      const fingerprint =
        device?.id === id ? digest(device.secret) : issueDevice(id)
      return res.json({ fingerprint })
    }
    if (post && has('challenge')) {
      const owner = await account(b.id)
      const t = owner?.u.trustedBrowser
      if (!t?.persistent || !t.publicKey || digest(t.publicKey) !== b.keyId)
        return res.sendStatus(401)
      return res.json({
        challenge: sign(
          'quick',
          { id: owner.id, revision: t.revision, random: nonce() },
          60,
        ),
      })
    }
    if (post && has('reset')) {
      const a = await findReset(b.token)
      if (!a)
        return res.status(400).json({
          error: 'This link has expired or was already used. Ask for a new one.',
        })
      if (
        typeof b.password !== 'string' ||
        b.password.trim().length < 5 ||
        b.password.length > 128 ||
        (a.u.username === 'admin' && b.password === 'admin')
      )
        throw new Invalid('Choose a different 5–128 character password.')
      a.u.password = await encode(b.password)
      delete a.u.reset
      delete a.u.trustedBrowser
      a.u.session = nonce()
      a.u.grants = []
      track(a.u, 'Reset password')
      await a.commit()
      return res.json({ username: a.u.username })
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
        const challenge = open('quick', b.challenge)
        const owner = challenge
          ? await account(challenge.id)
          : device && (await account(device.id))
        const trusted = owner?.u.trustedBrowser
        const matched =
          active(trusted) &&
          device?.id === owner.id &&
          trusted.fingerprint === digest(device.secret)
        if (
          !matched &&
          challenge &&
          trusted?.persistent &&
          trusted.publicKey &&
          trusted.revision === challenge.revision &&
          typeof b.signature === 'string' &&
          b.signature.length === 88 &&
          (await webcrypto.subtle.verify(
            { name: 'ECDSA', hash: 'SHA-256' },
            await importDeviceKey(trusted.publicKey),
            Buffer.from(b.signature, 'base64'),
            Buffer.from(b.challenge),
          ))
        ) {
          // Rotate the revision atomically so a signed challenge cannot be reused.
          const secret = nonce()
          trusted.revision = nonce()
          trusted.fingerprint = digest(secret)
          trackLogin(owner.u)
          await owner.commit()
          issueDevice(owner.id, secret, 400)
        } else if (!matched)
          return res.status(401).json({
            error:
              'This browser is not approved. Use your full account credentials.',
          })
        if (matched) {
          trackLogin(owner.u)
          await saveUsage(owner)
        }
        if (matched && trusted.persistent)
          issueDevice(owner.id, device.secret, 400)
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
        !validUsername(name) ||
        typeof b.password !== 'string' ||
        b.password.trim().length < 5 ||
        b.password.length > 128
      )
        return res.status(400).json({
          error:
            'Use an email or a 3–40 character username, and a 5–128 character password.',
        })
      const a = has('register') ? undefined : await findAccount(name)
      const id = a?.id ?? digest(name)
      let u = a?.u
      if (has('register')) {
        // admin / admin is reserved for approved browsers, so it could never sign in here.
        if (name === 'admin' && b.password === 'admin')
          return res.status(400).json({ error: 'Choose a different password.' })
        if (!(await signupsOpen()))
          return res
            .status(403)
            .json({ error: 'New accounts are paused. Please try again later.' })
        if (await nameTaken(name))
          return res.status(409).json({ error: 'Choose a different username.' })
        u = newUser(name, await encode(b.password))
        trackLogin(u, 'Created account')
        await save('accounts/' + id + '.json', u)
      } else if (!u || !(await verify(b.password, u.password)))
        return res
          .status(401)
          .json({ error: 'Incorrect username or password.' })
      else if (u.blocked)
        return res.status(403).json({
          error: 'Your access has been removed. Contact the site admin.',
        })
      else {
        trackLogin(u)
        await saveUsage(a)
      }
      cookie(sign('session', { id, key: u.session }, 43200))
      return res.json({})
    }
    const ticket = open(
      'session',
      req.get('cookie')?.match(/(?:^|; *)mh=([^;]+)/)?.[1],
    )
    const a = ticket && (await account(ticket.id))
    if (!a || a.u.blocked || ticket.key !== a.u.session)
      return res.status(401).json({})
    const { u } = a
    const trusted = u.trustedBrowser
    if (
      ticket.device &&
      (!active(trusted) ||
        ticket.device !== trusted.grant ||
        device?.id !== a.id ||
        digest(device.secret) !== trusted.fingerprint)
    )
      return res.status(401).json({})
    const admin = isAdmin(a.id)
    if (admin) res.set('X-Admin', '1')
    if (has('admin')) {
      if (!admin) return res.sendStatus(403)
      if (!post) {
        const [list, signups, history] = await Promise.all([
          members(),
          signupsOpen(),
          adminHistory(),
        ])
        return res.json({ ...list, signups, history })
      }
      // Quick sign-in is a convenience for one browser, not enough to manage other people.
      if (ticket.device)
        return res.status(403).json({
          error: 'Sign in with your full password to manage users.',
        })
      const { action } = b
      const log = (what, target = '') =>
        recordAdmin({ admin: u.username, what, target })
      if (action === 'signups') {
        if (typeof b.open !== 'boolean') return res.sendStatus(400)
        await log(b.open ? 'Opened new accounts' : 'Paused new accounts')
        await setSignups(b.open)
        return res.json({ signups: b.open, history: await adminHistory() })
      }
      if (!['block', 'restore', 'reset', 'delete'].includes(action))
        return res.sendStatus(400)
      if (isAdmin(b.id))
        throw new Invalid('An admin account cannot be changed here.')
      const target = await account(String(b.id))
      if (!target) return res.status(404).json({ error: 'User not found.' })
      const name = target.u.username
      const result = {}
      if (action === 'delete') {
        if (b.confirm !== name)
          throw new Invalid('Type the exact username to delete the account.')
        await log('Deleted account', name)
        await removeAccount(target)
        result.deleted = true
      } else if (action === 'reset') {
        if (target.u.blocked) throw new Invalid('Restore access first.')
        await log('Created a password reset link', name)
        result.link = startReset(target)
        await target.commit()
      } else {
        const blocked = action === 'block'
        await log(blocked ? 'Removed access' : 'Restored access', name)
        block(target.u, blocked)
        await target.commit()
        result.blocked = target.u.blocked || null
      }
      return res.json({ ...result, history: await adminHistory() })
    }
    const here =
      active(trusted) &&
      device?.id === a.id &&
      trusted.fingerprint === digest(device.secret)
    if (!post && has('trust')) {
      if (here && trusted.persistent) issueDevice(a.id, device.secret, 400)
      return res.json({
        until: active(trusted) ? trusted.until : null,
        persistent: trusted?.persistent === true,
        here,
        ...(here && trusted.persistent
          ? {
              id: a.id,
              keyId: trusted.publicKey ? digest(trusted.publicKey) : null,
            }
          : {}),
      })
    }
    if (post) {
      if (has('usage')) {
        const saved = trackPages(u, b.pages)
        if (saved) await a.commit()
        return res.json({ saved })
      }
      if (has('bind')) {
        if (!here || !trusted.persistent || trusted.publicKey)
          return res.sendStatus(403)
        if (typeof b.publicKey !== 'string' || b.publicKey.length > 200)
          return res.sendStatus(400)
        try {
          await importDeviceKey(b.publicKey)
        } catch {
          return res.sendStatus(400)
        }
        trusted.publicKey = b.publicKey
        trusted.revision = nonce()
        await a.commit()
        return res.json({ bound: true })
      }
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
        if (b.keepCurrent === true) {
          if (!active(trusted)) return res.sendStatus(409)
          trusted.persistent = true
          delete trusted.until
          await a.commit()
          return res.json({ persistent: true })
        }
        if (
          b.fingerprint !== undefined &&
          !/^[a-f0-9]{64}$/.test(b.fingerprint)
        )
          return res.sendStatus(400)
        const fingerprint = b.fingerprint ?? issueDevice(a.id)
        u.trustedBrowser = {
          fingerprint,
          grant: nonce(),
          ...(b.persistent === true
            ? { persistent: true }
            : { until: Date.now() + 90 * 86400000 }),
        }
        await a.commit()
        return res.json({ until: u.trustedBrowser.until })
      }
      if (has('username')) {
        const name = String(b.newUsername || '')
          .trim()
          .toLowerCase()
        if (!validUsername(name))
          throw new Invalid('Use an email or a 3–40 character username.')
        if (name === u.username)
          throw new Invalid('Choose a different username.')
        if (!(await verify(b.password, u.password)))
          return res.status(403).json({ error: 'Incorrect current password.' })
        if (name === 'admin' && b.password === 'admin')
          throw new Invalid('Choose a different username.')
        if (await nameTaken(name, a.id))
          return res
            .status(409)
            .json({ error: 'That username is already taken.' })
        track(u, 'Changed username')
        await rename(a, name)
        return res.json({ username: name })
      }
      if (has('password')) {
        if (!(await verify(b.password, u.password)))
          return res.status(403).json({ error: 'Incorrect current password.' })
        if (
          typeof b.newPassword !== 'string' ||
          b.newPassword.trim().length < 5 ||
          b.newPassword.length > 128 ||
          b.newPassword !== b.confirmPassword ||
          b.newPassword === b.password
        )
          throw new Invalid('Choose a different 5–128 character password.')
        track(u, 'Changed password')
        u.password = await encode(b.newPassword)
        delete u.trustedBrowser
        delete u.reset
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
