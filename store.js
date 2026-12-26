import { get, put, head, list, del, BlobPreconditionFailedError } from '@vercel/blob'
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { data } from './data.js'
import { track, actionName, summary } from './usage.js'
import { mutate, Invalid } from './mutate.js'
import { profileKeys } from './workspace.js'
import { indiaDay, changeStatus, statuses, indiaTime } from './status.js'

export const origin = process.env.VERCEL
  ? 'https://letmeapply-ai.vercel.app'
  : 'http://127.0.0.1:4198'
export const resource = origin + '/mcp'
export const digest = (s) => createHash('sha256').update(s).digest('hex')
export const nonce = () => randomBytes(32).toString('base64url')
const secret = process.env.VERCEL ? process.env.SESSION_SECRET?.trim() : nonce()
if (!secret || secret.length < 32) throw Error('Missing server key')
function mac(text) {
  return createHmac('sha256', secret).update(text).digest()
}
export function sign(kind, values, seconds) {
  const body = Buffer.from(
    JSON.stringify({ ...values, kind, expires: Date.now() + seconds * 1000 }),
  ).toString('base64url')
  return body + '.' + mac(body).toString('base64url')
}
export function open(kind, value) {
  try {
    const [body, sig] = value.split('.')
    if (!timingSafeEqual(mac(body), Buffer.from(sig, 'base64url'))) return
    const v = JSON.parse(Buffer.from(body, 'base64url'))
    if (v.kind === kind && v.expires > Date.now()) return v
  } catch {}
}
const memory = new Map()
export class Conflict extends Error {}
export async function load(path, forWrite = path.startsWith('accounts/')) {
  if (!process.env.VERCEL) return structuredClone(memory.get(path))
  const o = await get(path, {
    access: 'private',
    useCache: false,
    headers: { 'accept-encoding': 'identity' },
  })
  if (!o) return
  if (o.statusCode !== 200 || !o.blob.etag) throw Error('Storage read failed')
  const value = await new Response(o.stream).json()
  if (!forWrite) return { value }
  const meta = await head(path)
  // Private GET responses can wrap ETags. Match the same revision, then use the exact storage API value for conditional writes.
  const norm = (x) =>
    x.replace('W/', '').replaceAll(String.fromCharCode(34), '')
  if (norm(meta.etag) !== norm(o.blob.etag)) {
    console.warn('Blob ETag formats', meta.etag.length, o.blob.etag.length)
    throw new Conflict()
  }
  return { etag: meta.etag, value }
}
export async function save(path, value, etag) {
  if (!process.env.VERCEL) {
    if (memory.get(path)?.etag !== etag) throw new Conflict()
    memory.set(path, { value: structuredClone(value), etag: nonce() })
    return
  }
  try {
    await put(path, JSON.stringify(value), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      ...(etag
        ? { ifMatch: etag, allowOverwrite: true }
        : { allowOverwrite: false }),
    })
  } catch (e) {
    if (
      e instanceof BlobPreconditionFailedError ||
      /PreconditionFailed|AlreadyExists/.test(e.name)
    )
      throw new Conflict()
    throw e
  }
}
export function newUser(username, password) {
  const profile = Object.fromEntries(profileKeys.map((k) => [k, '']))
  profile.name = username
  return {
    username,
    password,
    usage: {
      created: new Date().toISOString(),
      logins: 0,
      days: {},
      features: {},
      pages: {},
      events: [],
    },
    session: nonce(),
    grants: [],
    files: {
      'workspace.json': JSON.stringify({
        profile,
        meta: {},
        logs: [],
        documents: [],
        interviews: [],
        theme: 'light',
        comments: [],
        timeline: [],
      }),
      'APPLICATION-REPORT.md': '# Application report\n',
      'RESUME-REVIEW.md': '# Resume review\n\nAdd a resume under Documents.',
      'JOB-APPLICATIONS.md':
        '| Company | Role | Posting | Applied | Status | Follow-up |\n| --- | --- | --- | --- | --- | --- |\n',
      'ACTIVITY.md': '# Activity\n',
    },
  }
}
export async function account(id) {
  if (!/^[a-f0-9]{64}$/.test(id)) return
  const path = 'accounts/' + id + '.json',
    record = await load(path)
  if (!record) return
  const u = record.value
  const read = (p) => u.files[p]
  const current = () => data(read)
  async function apply(body, actor) {
    const at = new Date().toISOString(),
      day = indiaDay(at),
      base = current()
    const job = base.jobs.find((j) => j.id === body.id)
    let changed
    if (body.kind === 'status') {
      if (!job || !statuses.includes(body.status))
        throw new Invalid('Invalid job or status')
      if (job.status === body.status) return job.id
      changed = changeStatus(read, job, body.status, day, at)
    } else if (body.kind === 'log') {
      if (!actor || !job) throw new Invalid('Choose an existing job')
      changed = {
        'ACTIVITY.md': read('ACTIVITY.md').replace(
          '# Activity',
          () =>
            '# Activity\n\n## ' +
            day +
            '\n- ' +
            indiaTime(at) +
            ' · ' +
            actor +
            ' recorded work on ' +
            job.company,
        ),
      }
    } else changed = mutate(read, base, body, day, at).files
    for (const [file, value] of Object.entries(changed)) {
      if (Buffer.isBuffer(value))
        await save(
          'documents/' + id + '/' + file.split('/').pop(),
          value.toString('base64'),
        )
      else u.files[file] = value
    }
    const done = actionName(body)
    if (done) track(u, actor ? done + ' with ' + actor : done, at)
    const next = current(),
      key = ['interview', 'document'].includes(body.kind)
        ? body.values.job
        : body.id || next.jobs.find((j) => !base.workspace.meta[j.id])?.id
    if (actor) {
      const w = next.workspace
      const action = {
        job: 'Added application',
        status: 'Status updated to ' + body.status,
        comment: 'Added comment',
        log: 'Work logged',
        formSteps: 'Recorded form steps',
        interview: 'Interview saved',
        document: 'Document saved',
        followup: 'Follow-up updated',
      }[body.kind]
      w.logs.unshift({
        at,
        date: day,
        job: key,
        action: indiaTime(at) + ' · ' + actor + ' · ' + action,
        reason: body.reason || action,
        fields:
          {
            interview: () =>
              body.values.round + ' · ' + body.values.when.replace('T', ' '),
            document: () => body.values.kind + ' · ' + body.values.name,
            formSteps: () => body.values.steps.map(s => s.title).join(' → '),
            followup: () => body.values.date || 'Cleared',
          }[body.kind]?.() ||
          body.fields || body.values?.text || body.values?.description || '',
      })
      u.files['workspace.json'] = JSON.stringify(w)
    }
    return key
  }
  return { id, u, current, apply, commit: () => save(path, u, record.etag) }
}
// An account keeps its original id when renamed, so its documents and connections stay valid.
// The new name is a small pointer to that id. Old names stay reserved but stop signing in.
const alias = (name) => 'aliases/' + digest(name) + '.json'
export async function findAccount(name) {
  const direct = await account(digest(name))
  if (direct?.u.username === name) return direct
  const link = await load(alias(name))
  const a = link && (await account(link.value.id))
  if (a?.u.username === name) return a
}
export async function nameTaken(name, id) {
  if (digest(name) === id) return false
  const link = await load(alias(name))
  return (!!link && link.value.id !== id) || !!(await account(digest(name)))
}
export async function rename(a, name) {
  if (digest(name) !== a.id) {
    if (!(await load(alias(name)))) await save(alias(name), { id: a.id })
    a.u.aliases = [...new Set([...(a.u.aliases || []), name])]
  }
  a.u.username = name
  await a.commit()
}
// The owner's account id survives a username change. Set ADMIN_ACCOUNT_IDS to choose other admins.
const admins = (process.env.ADMIN_ACCOUNT_IDS || digest('engrshuvodas'))
  .split(',')
  .map((x) => x.trim())
export const isAdmin = (id) => admins.includes(id)
async function accountPaths() {
  if (!process.env.VERCEL)
    return [...memory.keys()]
      .filter((p) => p.startsWith('accounts/'))
      .map((path) => ({ path }))
  const found = []
  let cursor
  do {
    const page = await list({ prefix: 'accounts/', limit: 1000, cursor })
    for (const b of page.blobs)
      found.push({ path: b.pathname, at: new Date(b.uploadedAt).toISOString() })
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)
  return found
}
// Accounts made by the automated checks have these exact random names.
const isDemo = (name) =>
  /^(demo-[a-z0-9_-]{14}|check-[a-f0-9]{20}|cli-[a-f0-9]{32})$/.test(name)
export async function members(limit = 300) {
  const paths = (await accountPaths()).sort((a, b) =>
    (b.at || '').localeCompare(a.at || ''),
  )
  const users = []
  let hidden = 0
  for (let n = 0; n < Math.min(paths.length, limit); n += 15)
    users.push(
      ...(await Promise.all(
        paths.slice(n, Math.min(n + 15, limit)).map(async ({ path, at }) => {
          const id = path.slice(9, -5)
          const u = (await load(path, false))?.value
          if (u && isDemo(u.username)) return void hidden++
          return u && summary(id, u, isAdmin(id), at)
        }),
      )),
    )
  return { total: paths.length - hidden, users: users.filter(Boolean) }
}
export function block(u, blocked) {
  if (!blocked) return delete u.blocked
  u.blocked = new Date().toISOString()
  // End every open session and AI connection.
  u.session = nonce()
  u.grants = []
  delete u.reset
}
async function removeFiles(paths) {
  if (!process.env.VERCEL) for (const p of paths) memory.delete(p)
  else if (paths.length) await del(paths)
}
export async function removeAccount(a) {
  // Close the account first so nothing is written while its files go away.
  // The record goes last: if a step fails, the deletion can be repeated.
  block(a.u, true)
  await a.commit()
  const prefix = 'documents/' + a.id + '/'
  if (!process.env.VERCEL)
    await removeFiles([...memory.keys()].filter((p) => p.startsWith(prefix)))
  else
    for (;;) {
      const { blobs } = await list({ prefix, limit: 500 })
      if (!blobs.length) break
      await removeFiles(blobs.map((b) => b.pathname))
    }
  const names = new Set([...(a.u.aliases || []), a.u.username])
  await removeFiles(
    [...names].filter((n) => digest(n) !== a.id).map((n) => alias(n)),
  )
  await removeFiles(['accounts/' + a.id + '.json'])
}
// A reset link works once, for a day. Only a digest of its secret is stored.
export function startReset(a) {
  const secret = nonce()
  a.u.reset = { key: digest(secret), end: Date.now() + 86400000 }
  return origin + '/#reset=' + a.id + '.' + secret
}
export async function findReset(token) {
  const [id, secret] = String(token).split('.')
  if (!secret) return
  const a = await account(id)
  const r = a?.u.reset
  if (r && !a.u.blocked && r.end > Date.now() && r.key === digest(secret))
    return a
}
const settingsPath = 'admin/settings.json',
  historyPath = 'admin/history.json'
export const signupsOpen = async () =>
  (await load(settingsPath))?.value.signups !== false
export async function setSignups(signups) {
  const old = await load(settingsPath, true)
  await save(settingsPath, { ...old?.value, signups }, old?.etag)
}
export const adminHistory = async () => (await load(historyPath))?.value || []
export async function recordAdmin(entry) {
  for (let n = 0; ; n++) {
    const old = await load(historyPath, true)
    const next = [
      { at: new Date().toISOString(), ...entry },
      ...(old?.value || []),
    ].slice(0, 200)
    try {
      return await save(historyPath, next, old?.etag)
    } catch (e) {
      if (!(e instanceof Conflict) || n === 3) throw e
    }
  }
}
