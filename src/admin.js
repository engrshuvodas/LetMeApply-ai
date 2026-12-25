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
 ${u.admin ? '<p>Admin accounts cannot be changed here.</p>' : `<div class="manage">${u.blocked ? '<button type="button" class="primary" data-act="restore">Restore access</button>' : '<button type="button" class="plain" data-act="reset">Password reset link</button><button type="button" class="remove" data-act="block">Remove access</button>'}<button type="button" class="remove" data-act="ask-delete">Delete account</button></div><div class="manage-panel" role="status"></div>`}</div></details>`
}
function paint(box, state) {
  const { users, total } = state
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
   )}</select><button type="button" id="member-refresh">Refresh</button></div><div id="admin-notice" role="status"></div><div id="members"></div>${total > users.length ? `<p>Showing the ${users.length} most recently changed of ${total} users.</p>` : ''}</section>
 <section class="pad signups" id="signups"><div><h2>New accounts <span class="signup-badge" id="signup-badge"></span></h2><p id="signup-state" role="status"></p></div><button type="button" id="signup-toggle"><span class="slide-text" aria-hidden="true"><span>Pause</span><span>Start</span></span><span class="knob"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="play" d="M8 4.8v14.4L19.5 12z"/></svg></span></button></section>
 <section class="pad"><h2>Admin history</h2><ol id="admin-history"></ol></section>`
  const showHistory = () => {
    box.querySelector('#admin-history').innerHTML =
      state.history
        .map(
          (e) =>
            `<li><span>${esc(e.what)}${e.target ? ' · <b>' + esc(e.target) + '</b>' : ''}<small>by ${esc(e.admin)}</small></span><time>${time(e.at)}</time></li>`,
        )
        .join('') || '<li>No admin actions yet.</li>'
  }
  const send = async (body) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
      body: JSON.stringify(body),
    })
    const result = await r.json().catch(() => ({}))
    if (!r.ok) throw Error(result.error || 'Could not complete this action.')
    state.history = result.history
    return result
  }
  const toggle = box.querySelector('#signup-toggle')
  const showSignups = () => {
    box.querySelector('#signup-state').textContent = state.signups
      ? 'Anyone can create an account and start right away.'
      : 'No new accounts for now. Existing users can still sign in.'
    box.querySelector('#signups').classList.toggle('paused', !state.signups)
    box.querySelector('#signup-badge').textContent = state.signups
      ? 'Open'
      : 'Paused'
    toggle.ariaLabel = toggle.title = state.signups
      ? 'Pause new accounts'
      : 'Start new accounts'
  }
  toggle.onclick = async () => {
    toggle.disabled = true
    // Slide at once; the server's answer settles where the knob stays.
    box.querySelector('#signups').classList.toggle('paused', state.signups)
    try {
      state.signups = (
        await send({ action: 'signups', open: !state.signups })
      ).signups
      showSignups()
      showHistory()
    } catch (err) {
      showSignups()
      box.querySelector('#signup-state').textContent = err.message
    } finally {
      toggle.disabled = false
    }
  }
  showSignups()
  showHistory()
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
  const done = (text) => {
    paint(box, state)
    box.querySelector('#admin-notice').textContent = text
  }
  list.onclick = async (e) => {
    const button = e.target.closest('[data-act]')
    if (!button) return
    const act = button.dataset.act
    const row = button.closest('.member')
    const panel = row.querySelector('.manage-panel')
    const user = users.find((u) => u.id === row.dataset.id)
    const id = user.id
    if (act === 'copy') {
      const field = panel.querySelector('input')
      try {
        await navigator.clipboard.writeText(field.value)
        button.textContent = 'Copied'
      } catch {
        field.select()
        button.textContent = 'Press Ctrl+C'
      }
      return
    }
    if (act === 'ask-delete') {
      panel.innerHTML = `<p>This permanently deletes the account, its applications and documents. It cannot be undone. Type <strong>${esc(user.username)}</strong> to confirm.</p><div class="manage"><input aria-label="Username to delete" autocomplete="off"><button type="button" class="remove" data-act="delete">Delete permanently</button></div>`
      panel.querySelector('input').focus()
      return
    }
    if (
      act === 'block' &&
      !confirm(
        'Remove access for ' +
          user.username +
          '? They are signed out everywhere and their AI apps are disconnected. Their data is kept.',
      )
    )
      return
    const confirmName = act === 'delete' ? panel.querySelector('input').value.trim() : undefined
    button.disabled = true
    try {
      if (act === 'delete' && confirmName !== user.username)
        throw Error('The username does not match.')
      const result = await send({ action: act, id, confirm: confirmName })
      if (act === 'reset') {
        panel.innerHTML = `<p>Send this link to ${esc(user.username)} privately. It works once and expires in 24 hours. Anyone with the link can set the password. A newer link replaces it.</p><div class="manage"><input readonly aria-label="Password reset link" value="${esc(result.link)}"><button type="button" class="primary" data-act="copy">Copy link</button></div>`
        button.disabled = false
        showHistory()
        return
      }
      if (act === 'delete') {
        users.splice(users.indexOf(user), 1)
        state.total--
        return done('Deleted ' + user.username + '.')
      }
      user.blocked = result.blocked
      if (act === 'block') user.aiApps = 0
      done(
        (act === 'block' ? 'Access removed for ' : 'Access restored for ') +
          user.username +
          '.',
      )
    } catch (err) {
      button.disabled = false
      const old = panel.querySelector('.problem')
      if (old) old.remove()
      const p = document.createElement('p')
      p.className = 'problem'
      p.textContent = err.message
      panel.append(p)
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
