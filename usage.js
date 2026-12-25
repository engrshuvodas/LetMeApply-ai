import { indiaDay } from './status.js'
// Usage lives inside the account record, so most tracking rides on a write that happens anyway.
// It holds feature names and times only, never job details, documents or passwords.
export const pageNames = [
  'Overview',
  'Applications',
  'Follow-ups',
  'Documents',
  'Activity',
  'Security',
  'Kanban',
  'My profile',
  'Interviews',
  'Analytics',
  'Skill match',
  'AI Work Log',
  'AI Connections',
]
const names = {
  status: 'Updated a status',
  comment: 'Added a comment',
  followup: 'Set a follow-up',
  interview: 'Saved an interview',
  removeInterview: 'Removed an interview',
  document: 'Added a document',
  profile: 'Updated profile',
  delete: 'Deleted an application',
  log: 'Logged work',
}
export const actionName = (body) =>
  body.kind === 'job'
    ? body.id
      ? 'Edited an application'
      : 'Added an application'
    : names[body.kind]
const usageOf = (u) =>
  (u.usage ??= { logins: 0, days: {}, features: {}, pages: {}, events: [] })
export function track(u, what, at = new Date().toISOString()) {
  const g = usageOf(u)
  g.lastSeen = at
  if (!what) return
  g.features[what] = (g.features[what] || 0) + 1
  g.events.unshift({ at, what })
  g.events.length = Math.min(g.events.length, 40)
}
export function trackLogin(u, what = 'Signed in') {
  const at = new Date().toISOString(),
    g = usageOf(u),
    day = indiaDay(at)
  track(u, what, at)
  g.logins++
  g.lastLogin = at
  g.days[day] = (g.days[day] || 0) + 1
  for (const old of Object.keys(g.days).sort().slice(0, -30)) delete g.days[old]
}
// Page views are saved at most once an hour per account to stay inside the storage quota.
export function trackPages(u, views) {
  const g = usageOf(u)
  if (g.pagesAt > Date.now() - 3600000) return false
  const valid = pageNames.filter(
    (p) => Number.isInteger(views?.[p]) && views[p] > 0,
  )
  if (!valid.length) return false
  for (const p of valid) g.pages[p] = (g.pages[p] || 0) + Math.min(views[p], 500)
  g.pagesAt = Date.now()
  track(u)
  return true
}
export function summary(id, u, admin, changedAt) {
  const g = u.usage || {}
  let documents = 0
  try {
    documents = JSON.parse(u.files['workspace.json']).documents.length
  } catch {}
  return {
    id,
    username: u.username,
    admin,
    blocked: u.blocked || null,
    created: g.created || null,
    lastLogin: g.lastLogin || null,
    lastSeen: g.lastSeen || changedAt || null,
    logins: g.logins || 0,
    days: g.days || {},
    features: g.features || {},
    pages: g.pages || {},
    events: g.events || [],
    applications: (u.files['JOB-APPLICATIONS.md'] || '')
      .split('\n')
      .filter((x) => x.startsWith('|') && x.includes('](')).length,
    documents,
    aiApps: u.grants.filter((x) => x.refreshEnd > Date.now()).length,
  }
}
