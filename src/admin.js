import './admin.css'
const url = '/api/dashboard?admin'
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const zone = 'Asia/Kolkata'
const time = (t) =>
  t
    ? new Date(t).toLocaleString('en-GB', {
        timeZone: zone,
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not recorded'
const dayKey = (n = 0) =>
  new Date(Date.now() - n * 86400000).toLocaleDateString('sv-SE', {
    timeZone: zone,
  })
const recent = (u) => u.lastSeen && Date.now() - Date.parse(u.lastSeen) < 7 * 864e5
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
let view = { query: '', filter: 'all' }
export function admin() {
  return '<div class="admin-ui" id="admin"><section class="pad">Loading users…</section></div>'
}
function counts(title, values) {
  const rows = Object.entries(values).sort((a, b) => b[1] - a[1])
  return `<div><h3>${title}</h3>${rows.length ? '<ul>' + rows.map(([k, n]) => `<li><span>${esc(k)}</span><b>${n}</b></li>`).join('') + '</ul>' : '<p>Nothing recorded yet.</p>'}</div>`
}
function member(u) {
  const state = u.blocked
    ? '<span class="badge blocked">Access removed</span>'
    : recent(u)
      ? '<span class="badge g1">Active</span>'
      : '<span class="badge g5">Quiet</span>'
  return `<details class="member" data-id="${esc(u.id)}"><summary><b class="avatar" style="--h:${(u.username.charCodeAt(0) * 43 + u.username.length * 27) % 360}">${esc(u.username.slice(0, 2).toUpperCase())}</b><span class="name"><strong>${esc(u.username)}</strong><small>${u.admin ? 'Admin · ' : ''}${plural(u.applications, 'application')} · ${plural(u.documents, 'document')} · ${plural(u.aiApps, 'AI app')}</small></span><span class="seen"><small>Last used</small>${time(u.lastSeen)}</span><span class="seen logins"><small>Sign-ins</small>${u.logins}</span>${state}</summary>
 <div class="more"><dl><div><dt>Joined</dt><dd>${time(u.created)}</dd></div><div><dt>Last sign-in</dt><dd>${time(u.lastLogin)}</dd></div><div><dt>Last used</dt><dd>${time(u.lastSeen)}</dd></div>${u.blocked ? `<div><dt>Access removed</dt><dd>${time(u.blocked)}</dd></div>` : ''}</dl>
 <div class="used">${counts('Actions', u.features)}${counts('Pages opened', u.pages)}<div><h3>Recent activity</h3>${u.events.length ? '<ol>' + u.events.map((e) => `<li><span>${esc(e.what)}</span><time>${time(e.at)}</time></li>`).join('') + '</ol>' : '<p>Nothing recorded yet.</p>'}</div></div>
 ${u.admin ? '<p>Admin access cannot be removed here.</p>' : `<button type="button" class="${u.blocked ? 'primary' : 'remove'}" data-block="${u.blocked ? '' : '1'}">${u.blocked ? 'Restore access' : 'Remove access'}</button>`}</div></details>`
}
function paint(box, { users, total }) {
  const today = dayKey()
  const cards = [
    ['Total users', total],
    ['Signed in today', users.filter((u) => u.days[today]).length],
    ['Active in 7 days', users.filter((u) => !u.blocked && recent(u)).length],
    ['Access removed', users.filter((u) => u.blocked).length],
  ]
  const days = Array.from({ length: 14 }, (_, n) => dayKey(13 - n)).map(
    (day) => [day, users.reduce((sum, u) => sum + (u.days[day] || 0), 0)],
  )
  const top = Math.max(1, ...days.map((d) => d[1]))
  const all = days.reduce((sum, d) => sum + d[1], 0)
  box.innerHTML = `<div class="admin-stats">${cards.map(([k, n]) => `<section class="pad"><span>${k}</span><strong>${n}</strong></section>`).join('')}</div>
 <section class="pad"><h2>Sign-ins, last 14 days <sup>${all}</sup></h2><div class="bars" role="img" aria-label="${plural(all, 'sign-in')} in the last 14 days">${days.map(([day, n]) => `<div title="${day}: ${plural(n, 'sign-in')}"><b>${n || ''}</b><i style="height:${Math.round((n / top) * 100)}%"></i><small>${Number(day.slice(8))}</small></div>`).join('')}</div></section>
 <section class="pad"><div class="admin-tools"><h2>Users <sup id="member-count"></sup></h2><input id="member-search" aria-label="Search users" placeholder="Search users" value="${esc(view.query)}"><select id="member-filter" aria-label="Filter users">${[
   ['all', 'All users'],
   ['active', 'Active in 7 days'],
   ['blocked', 'Access removed'],
 ]
   .map(
     ([k, t]) =>
       `<option value="${k}"${k === view.filter ? ' selected' : ''}>${t}</option>`,
   )
   .join(
     '',
   )}</select><button type="button" id="member-refresh">Refresh</button></div><div id="admin-notice" role="status"></div><div id="members"></div>${total > users.length ? `<p>Showing the ${users.length} most recently changed of ${total} users.</p>` : ''}</section>`
  const list = box.querySelector('#members')
  const show = () => {
    const found = users
      .filter(
        (u) =>
          u.username.includes(view.query.trim().toLowerCase()) &&
          (view.filter === 'all' ||
            (view.filter === 'blocked' ? u.blocked : !u.blocked && recent(u))),
      )
      .sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''))
    box.querySelector('#member-count').textContent = found.length
    list.innerHTML = found.map(member).join('') || '<p>No matching users.</p>'
  }
  box.querySelector('#member-search').oninput = (e) => {
    view.query = e.target.value
    show()
  }
  box.querySelector('#member-filter').onchange = (e) => {
    view.filter = e.target.value
    show()
  }
  box.querySelector('#member-refresh').onclick = () => bindAdmin()
  list.onclick = async (e) => {
    const button = e.target.closest('[data-block]')
    if (!button) return
    const id = button.closest('.member').dataset.id
    const user = users.find((u) => u.id === id)
    const blocked = !!button.dataset.block
    if (
      blocked &&
      !confirm(
        'Remove access for ' +
          user.username +
          '? They are signed out everywhere and their AI apps are disconnected. Their data is kept.',
      )
    )
      return
    button.disabled = true
    const notice = box.querySelector('#admin-notice')
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
        body: JSON.stringify({ id, blocked }),
      })
      const result = await r.json().catch(() => ({}))
      if (!r.ok) throw Error(result.error || 'Could not change access.')
      user.blocked = result.blocked
      if (blocked) user.aiApps = 0
      paint(box, { users, total })
      box.querySelector('#admin-notice').textContent =
        (blocked ? 'Access removed for ' : 'Access restored for ') +
        user.username +
        '.'
    } catch (err) {
      notice.textContent = err.message
      button.disabled = false
    }
  }
  show()
}
export async function bindAdmin() {
  const box = document.querySelector('#admin')
  if (!box) return
  try {
    const r = await fetch(url, { cache: 'no-store' })
    if (!r.ok) throw Error('Could not load users. Sign in again and retry.')
    const result = await r.json()
    if (box.isConnected) paint(box, result)
  } catch (e) {
    box.innerHTML = '<section class="pad"></section>'
    box.firstChild.textContent = e.message
  }
}
