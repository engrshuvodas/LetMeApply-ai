import { get, put, head, BlobPreconditionFailedError } from '@vercel/blob'
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { data } from './data.js'
import { mutate, Invalid } from './mutate.js'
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
export async function load(path) {
  if (!process.env.VERCEL) return structuredClone(memory.get(path))
  const o = await get(path, {
    access: 'private',
    useCache: false,
    headers: { 'accept-encoding': 'identity' },
  })
  if (!o) return
  if (o.statusCode !== 200 || !o.blob.etag) throw Error('Storage read failed')
  const value = await new Response(o.stream).json()
  if (!path.startsWith('accounts/')) return { value }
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
  const profile = Object.fromEntries(
    'name email phone city education experience skills roles locations salary expected notice relocate night portfolio linkedin github answers'
      .split(' ')
      .map((k) => [k, '']),
  )
  profile.name = username
  return {
    username,
    password,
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
    const next = current(),
      key = body.id || next.jobs.find((j) => !base.workspace.meta[j.id])?.id
    if (actor) {
      const w = next.workspace
      const action = {
        job: 'Added application',
        status: 'Status updated to ' + body.status,
        comment: 'Added comment',
        log: 'Work logged',
      }[body.kind]
      w.logs.unshift({
        at,
        date: day,
        job: key,
        action: indiaTime(at) + ' · ' + actor + ' · ' + action,
        reason: body.reason || action,
        fields:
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
  if (digest(name) !== a.id && !(await load(alias(name))))
    await save(alias(name), { id: a.id })
  a.u.username = name
  await a.commit()
}
