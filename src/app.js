import { bindBrowser, restoreBrowser } from './browser-key.js'
import { duplicate, match, breakdown, recentJobs } from '../workspace.js'
import { statuses, indiaDay, indiaTime } from '../status.js'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import './glass.css'
import { connections, bindConnections, authorize } from './connections.js'
import { admin, bindAdmin } from './admin.js'
import { bookmarklet, captured } from './capture.js'
import { sky, ribbon } from './sky.js'
import { marked } from 'marked'
import purify from 'dompurify'
import {
  createIcons,
  Compass,
  LayoutDashboard,
  BriefcaseBusiness,
  CalendarClock,
  Files,
  History,
  LogOut,
  ArrowUpRight,
  ArrowRight,
  Search,
  RefreshCw,
  Send,
  ClipboardCheck,
  CheckCheck,
  Eye,
  EyeOff,
  X,
  Download,
  ChevronRight,
  Menu,
  FileText,
  Globe,
  BookOpen,
  Settings,
  LockKeyhole,
  ShieldCheck,
  Plus,
  Pencil,
  Trash2,
  Columns3,
  UserRound,
  CalendarDays,
  ChartColumn,
  Sparkles,
  Bot,
  Bell,
  Moon,
  Sun,
} from 'lucide'
const icons = () =>
  createIcons({
    icons: {
      Compass,
      LayoutDashboard,
      BriefcaseBusiness,
      CalendarClock,
      Files,
      History,
      LogOut,
      ArrowUpRight,
      ArrowRight,
      Search,
      RefreshCw,
      Send,
      ClipboardCheck,
      CheckCheck,
      Eye,
      EyeOff,
      X,
      Download,
      ChevronRight,
      Menu,
      FileText,
      Globe,
      BookOpen,
      Settings,
      LockKeyhole,
      ShieldCheck,
      Plus,
      Pencil,
      Trash2,
      Columns3,
      UserRound,
      CalendarDays,
      ChartColumn,
      Sparkles,
      Bot,
      Bell,
      Moon,
      Sun,
    },
  })
const $ = (s) => document.querySelector(s),
  root = $('#root'),
  modal = $('dialog'),
  api = '/api/dashboard'
root.insertAdjacentHTML('beforebegin', sky)
const i = (name) => '<i data-lucide="' + name + '"></i>'
const brand =
  '<div class="brand">' + i('compass') + '<span>LetMeApply AI</span></div>'
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const pageOrder = [0, 1, 6, 2, 8, 9, 10, 12, 5, 7, 3, 11, 4]
const pages = [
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
  'Admin',
]
const nav = [
  'layout-dashboard',
  'briefcase-business',
  'calendar-clock',
  'files',
  'history',
  'settings',
  'columns-3',
  'user-round',
  'calendar-days',
  'chart-column',
  'sparkles',
  'bot',
  'sparkles',
  'shield-check',
]
const fmt = (d, year = false) =>
  !d || d === '—'
    ? '—'
    : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        ...(year ? { year: 'numeric' } : {}),
      })
const today = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
const types = [
  'All jobs',
  'Applied',
  'Ready for review',
  'In progress',
  'On hold',
  'Closed or skipped',
]
const group = (j) =>
  /^Applied$/i.test(j.status)
    ? 1
    : /^Ready for/i.test(j.status)
      ? 2
      : /^On hold/i.test(j.status)
        ? 4
        : /^Skipped|^Rejected|^Withdrawn|^Hired/i.test(j.status)
          ? 5
          : 3
const pending = () =>
  db.jobs
    .filter((j) => j.follow !== '—' && group(j) < 4)
    .sort((a, b) => a.follow.localeCompare(b.follow))
let db,
  page = 0,
  filter = 0,
  query = '',
  busy = false,
  selected = '',
  epoch = 0,
  isAdmin = false,
  views = {}
function countView() {
  if (page !== 13) views[pages[page]] = (views[pages[page]] || 0) + 1
}
// Feature usage for the admin page. The server accepts it at most once an hour.
async function sendViews() {
  if (!db || saving || savingForm || !Object.keys(views).length) return
  const sent = views
  views = {}
  const saved = await fetch(api + '?usage', {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
    body: JSON.stringify({ pages: sent }),
  })
    .then(async (r) => r.ok && (await r.json()).saved)
    .catch(() => false)
  if (!saved)
    for (const k in sent) views[k] = (views[k] || 0) + sent[k]
}
const post = (action, password) =>
  fetch(api + '?' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
    body: JSON.stringify({ password, username: $('#username')?.value }),
  })
function login(error = '', signup = false) {
  epoch++
  db = null
  isAdmin = false
  views = {}
  modal.close()
  modal.innerHTML = ''
  selected = ''
  page = filter = 0
  document.body.classList.remove('dark')
  syncedAt = ''
  syncState = 'Sync now'
  query = ''
  root.innerHTML = `<div class="login"><form>${brand}<h1>${signup ? 'Create account' : 'Welcome back'}</h1><p>${signup ? 'Choose a unique username and a password of at least 5 characters. Keep them safe.' : 'Sign in to your private job search dashboard.'}</p><label for="username">Username or email</label><div class="pass"><input id="username" required autocomplete="username" minlength="3" maxlength="100" placeholder="Your username or email"></div><label for="pass">Dashboard password</label><div class="pass"><input type="password" id="pass" required minlength="${signup ? 5 : 1}" maxlength="128" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="Enter password"><button type="button" aria-label="Show password" id="eye">${i('eye')}</button></div><button class="primary" type="submit">${signup ? 'Create account' : 'Sign in'} ${i('arrow-right')}</button>${signup ? '<p class="signup-note">The site owner can see your username, sign-in times and which features you use.</p>' : ''}<button id="switch-account" type="button">${signup ? 'Back to sign in' : 'Create an account'}</button><small role="alert">${esc(error)}</small></form></div>`
  icons()
  $('#eye').onclick = () => {
    let p = $('#pass')
    p.type = p.type === 'password' ? 'text' : 'password'
    $('#eye').innerHTML = i(p.type === 'text' ? 'eye-off' : 'eye')
    $('#eye').ariaLabel = p.type === 'text' ? 'Hide password' : 'Show password'
    icons()
  }
  $('#switch-account').onclick = () => login('', !signup)
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    $('.primary').disabled = true
    try {
      let r = await post(signup ? 'register' : 'login', $('#pass').value)
      if (
        !signup &&
        r.status === 401 &&
        $('#username').value.trim().toLowerCase() === 'admin' &&
        $('#pass').value === 'admin'
      ) {
        r = (await restoreBrowser().catch(() => null)) || r
      }
      if (r.ok) {
        await refresh()
        return
      }
      $('small').textContent =
        r.status === 429
          ? 'Too many attempts. Try again in 10 minutes.'
          : (await r.json()).error || 'Sign-in failed.'
    } catch {
      $('small').textContent = 'Connection failed. Please retry.'
    } finally {
      if ($('.primary')) $('.primary').disabled = false
    }
  }
}
function markdown(s) {
  const el = document.createElement('article')
  el.innerHTML = purify.sanitize(marked.parse(s), {
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'ul',
      'ol',
      'li',
      'strong',
      'em',
      'p',
      'a',
      'blockquote',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'code',
      'br',
    ],
    ALLOWED_ATTR: ['href'],
  })
  for (const a of el.querySelectorAll('a')) {
    const u = a.getAttribute('href') || ''
    if (/^https?:\/\//.test(u)) {
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
    } else {
      a.removeAttribute('href')
      if (u.startsWith('outputs/')) {
        const file = db.workspace.documents.find(
          (d) => d.file && 'outputs/' + encodeURIComponent(d.name) === u,
        )
        if (file) {
          a.href = fileUrl(file)
          a.target = '_blank'
          a.rel = 'noopener'
        }
      }
      if (u === 'JOB-APPLICATIONS.md' || u === 'RESUME-REVIEW.md') {
        a.dataset.action = u.startsWith('JOB') ? 'page1' : 'review'
        a.href = '#'
      }
    }
  }
  return el.outerHTML
}
const badge = (j) =>
  '<span class="badge g' +
  group(j) +
  '">' +
  esc(j.status.split(' —')[0]) +
  '</span>'
const avatar = (j) =>
  '<b class="avatar" style="--h:' +
  ((j.company.charCodeAt(0) * 43 + j.company.length * 27) % 360) +
  '">' +
  esc(
    j.company
      .split(/[ -]/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase(),
  ) +
  '</b>'
let saving = false,
  dirty = false
function applicationDate(j) {
  if (j.date === '—') return '—'
  const marked = (db.workspace.timeline || []).find(
    (x) =>
      x.job === j.id &&
      x.date === j.date &&
      x.to === 'Applied' &&
      x.from !== x.to,
  )
  const name = marked?.source === 'git' ? 'Git commit' : 'Marked'
  const time = j.appliedTime
    ? esc(j.appliedTime) + ' IST'
    : marked && indiaDay(marked.at) === j.date
      ? name + ' · ' + indiaTime(marked.at)
      : 'Time unknown'
  return fmt(j.date, true) + `<small class="applied-clock">${time}</small>`
}
function statusTimeline(job) {
  const events = (db.workspace.timeline || []).filter((x) =>
    job ? x.job === job.id : findJob(x.job),
  )
  if (!events.length) return ''
  const items = events
    .map((x) => {
      const title =
        x.from === x.to
          ? 'Application date or time updated'
          : x.from
            ? x.from + ' → ' + x.to
            : 'Added · ' + x.to
      const source = x.source === 'git' ? 'Git commit ' + x.commit : 'Dashboard'
      return `<li>${job ? '' : cmd('log:' + x.job, findJob(x.job).company)}<strong>${esc(title)}</strong><time datetime="${esc(x.at)}">${stamp(x.at)}</time><small>${esc(source)}${x.date !== '—' ? ' · Applied ' + fmt(x.date, true) + (x.appliedTime ? ' ' + esc(x.appliedTime) + ' IST' : '') : ''}</small></li>`
    })
    .join('')
  return `<details class="status-history" ${job ? 'open' : ''}><summary>Status history · ${events.length}</summary><p>Times show when updates were recorded. Enter the employer’s submission time in Edit job if known.</p><ol>${items}</ol></details>`
}
function editor(j) {
  const choices = [
    ...new Set([
      j.status,
      ...statuses.filter((x) => !x.startsWith('Skipped —')),
    ]),
  ]
  return (
    '<section class="editor"><label for="stage">Application status</label><div><select id="stage">' +
    choices.map((x) => '<option>' + esc(x) + '</option>').join('') +
    '</select><button id="save" data-action="save" class="primary" disabled>Save to workspace</button></div>' +
    (j.date === '—' && group(j) !== 5
      ? '<button data-action="apply" id="mark">' +
        i('check-check') +
        ' Mark as applied</button>'
      : '') +
    '<small id="feedback" role="status">Only updates your tracker. No application will be sent.</small></section>'
  )
}
async function saveStatus(value) {
  if (saving || savingForm || !db) return
  const id = selected,
    turn = epoch
  saving = true
  const message = (text) => {
    if (modal.open && selected === id && $('#feedback'))
      $('#feedback').textContent = text
  }
  for (const el of document.querySelectorAll('.editor button,.editor select'))
    el.disabled = true
  syncText('Saving…')
  message('Saving to workspace…')
  try {
    const r = await fetch(api + '?status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
      body: JSON.stringify({
        id,
        status: value,
        version: modal.open ? detailVersion : db.version,
      }),
    })
    if (epoch !== turn) return
    if (r.status === 401) return login('Session expired. Please sign in again.')
    const result = await r.json()
    if (!r.ok && !result.latest) throw Error(result.error || 'Unable to save.')
    db = result.latest || result
    syncText('Synced', r.headers.get('X-Sync-Time') || Date.now())
    if (!modal.open)
      notify(r.ok ? 'Saved to workspace · ' + value : result.error)
    dirty = false
    render()
    if (modal.open && selected === id) detail(id)
    message(r.ok ? 'Saved to workspace. ' + value + '.' : result.error)
  } catch (err) {
    syncText('Retry sync')
    if (!modal.open) notify(err.message)
    message(err.message + ' Check the tracker before retrying.')
  } finally {
    saving = false
    if (modal.open && selected === id) {
      for (const el of document.querySelectorAll(
        '.editor button,.editor select',
      ))
        el.disabled = false
      if ($('#save'))
        $('#save').disabled =
          $('#stage').value === db?.jobs.find((j) => j.id === id)?.status
    }
  }
}
function foundOn(j) {
  if (!j.source && !j.sourceUrl) return ''
  const name = esc(j.source || new URL(j.sourceUrl).hostname)
  return `<div class="dates">Found on <b>${j.sourceUrl ? `<a href="${esc(j.sourceUrl)}" target="_blank" rel="noopener">${name}</a>` : name}</b></div>`
}
let detailVersion
function detail(id) {
  detailVersion = db.version
  selected = id
  const j = db.jobs.find((j) => j.id === id)
  const doc = {
    review: db.review,
    report: db.report,
    activity: db.activity,
    journey: db.journey,
  }[id]
  if (!j && !doc) {
    modal.close()
    return
  }
  modal.innerHTML = `<div class="bar"><strong>${j ? 'Application details' : 'Document'}</strong><button aria-label="Close" data-action="close">${i('x')}</button></div><div class="inside">${j ? `<div class="who">${avatar(j)}<div><h2>${esc(j.company)}</h2>${esc(j.role)}</div></div><div class="meta">${badge(j)}<a class="primary" href="${esc(j.url)}" target="_blank" rel="noopener">Job post ${i('arrow-up-right')}</a></div>${foundOn(j)}<div class="dates">Applied <b>${applicationDate(j)}</b> Follow-up <b>${fmt(j.follow, true)}</b></div>${commentsPanel(j)}${editor(j)}${statusTimeline(j)}${related(j)}${markdown(j.body)}` : markdown(doc)}</div>`
  dirty = false
  if (j)
    $('#stage').onchange = () => {
      const target = $('#stage').value
      dirty = target !== j.status
      $('#save').disabled = !dirty
      $('#feedback').textContent = [
        'Ready for your review',
        'Shortlisted for review',
        'Skipped',
      ].includes(target)
        ? 'Saving this status clears the applied and follow-up dates.'
        : target === 'Applied'
          ? 'First application uses today’s date in India and schedules follow-up in seven days.'
          : 'Only updates your tracker. No application will be sent.'
    }
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  icons()
}
function cards() {
  const stats = [
    ['Tracked jobs', db.jobs.length, 'briefcase-business', 0],
    ['Applied', db.jobs.filter((j) => group(j) === 1).length, 'send', 1],
    [
      'Ready for review',
      db.jobs.filter((j) => group(j) === 2).length,
      'clipboard-check',
      2,
    ],
    ['Follow-ups', pending().length, 'calendar-clock', -1],
  ]
  return (
    '<div class="stats">' +
    stats
      .map(
        ([label, n, icon, k], a) =>
          `<button data-action="filter${k}" class="card c${a}"><span class="ico">${i(icon)}</span><span>${label}<strong>${n}</strong></span>${i('arrow-up-right')}${ribbon}</button>`,
      )
      .join('') +
    '</div>'
  )
}
function pipeline() {
  const total = db.jobs.length
  let off = 0
  const slices = types.slice(1).map((name, n) => {
    let count = db.jobs.filter((j) => group(j) === n + 1).length
    let start = off
    off += (count * 100) / (total || 1)
    return {
      name,
      count,
      start,
      end: off,
      color: ['#6558f5', '#fe5ea9', '#ff992b', '#2fd4cc', '#96abcb'][n],
    }
  })
  return `<section class="pipeline"><h2>Pipeline</h2><div class="ring" style="--segments:conic-gradient(${slices.map((s) => s.color + ' ' + s.start + '% ' + s.end + '%').join(',')})"><div><strong>${total}</strong>jobs</div></div>${slices.map((s, n) => `<button class="legend" data-action="filter${n + 1}"><em style="background:${s.color}"></em>${s.name}<b>${s.count}</b></button>`).join('')}</section>`
}
function progressChart() {
  const seen = new Set(),
    submitted = new Set()
  const points = [[0, 0]]
  for (const event of [...(db.workspace.timeline || [])].reverse()) {
    if (!findJob(event.job)) continue
    const count = seen.size + submitted.size
    seen.add(event.job)
    if (event.date && event.date !== '—') submitted.add(event.job)
    if (count !== seen.size + submitted.size)
      points.push([seen.size, submitted.size])
  }
  const scale = Math.max(1, seen.size)
  const trace = (k) =>
    points
      .map(
        (pair, n) =>
          (n ? 'L' : 'M') +
          (4 + (n * 292) / Math.max(1, points.length - 1)) +
          ',' +
          (81 - (74 * pair[k]) / scale),
      )
      .join(' ')
  return `<button class="trend" data-action="page9"><span class="row"><strong>Application progress</strong>${i('arrow-up-right')}</span>
 <svg aria-hidden="true" viewBox="0 0 300 88" preserveAspectRatio="none"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".32"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
 <path d="M4 8H296M4 32H296M4 56H296M4 81H296" stroke="currentColor" opacity=".17" fill="none" stroke-dasharray="3 4"/>
 <path d="${trace(0)} L296 82H4Z" fill="url(#area)"/>
 ${[0, 1].map((k) => `<path class="trace t${k}" pathLength="1" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round" d="${trace(k)}"/><circle class="t${k}" cx="296" cy="${81 - (74 * points.at(-1)[k]) / scale}" r="3.2" fill="currentColor"/>`).join('')}</svg>
 <span class="keys"><span>Tracked · ${seen.size}</span><span>Ever applied · ${submitted.size}</span></span></button>`
}
function overview() {
  const todo = pending()
  const shortcuts = `<section class="agenda"><button data-action="page2">${i('calendar-days')}Follow-ups</button>${
    todo
      .slice(0, 5)
      .map(
        (j) =>
          `<button data-job="${esc(j.id)}"><b>${fmt(j.follow)}</b>${esc(j.company)}</button>`,
      )
      .join('') || '<span>Nothing scheduled</span>'
  }<button class="all-dates" data-action="page2" aria-label="All follow-ups">${i('arrow-up-right')}</button></section>`
  return `<div class="spotlight">${cards()}<section class="trendbox">${progressChart()}</section>${pipeline()}</div>${shortcuts}${notices()}`
}

function list() {
  const results = (page === 2 ? pending() : recentJobs(db)).filter(
    (j) =>
      (!filter || group(j) === filter) &&
      [
        j.company,
        j.role,
        j.status,
        j.body,
        ...commentsFor(j).map((c) => c.reference + ' ' + c.text),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  $('#entries').innerHTML =
    `<div class="thead"><span>Company & role</span><span>Status</span><span>${page === 2 ? 'Follow-up' : 'Applied'}</span></div>` +
    results
      .map(
        (j) =>
          `<button class="job" data-job="${esc(j.id)}"><span class="who">${avatar(j)}<span><strong>${esc(j.company)}</strong><small>${esc(j.role)}</small></span></span>${badge(j)}<span class="${page === 2 && j.follow <= today() ? 'due' : ''}">${page === 2 ? fmt(j.follow, true) : applicationDate(j)}</span>${i('chevron-right')}</button>`,
      )
      .join('') +
    (results.length ? '' : '<p class="empty">No matching applications.</p>')
  $('#count').textContent = results.length
  icons()
}
function passwordForm() {
  const field = (key, title, auto) =>
    '<label for="' +
    key +
    '">' +
    title +
    '</label><div class="pass"><input id="' +
    key +
    '" name="' +
    key +
    '" autocomplete="' +
    auto +
    '" required type="password" ' +
    (auto === 'new-password'
      ? 'minlength="5" maxlength="128"'
      : 'maxlength="256"') +
    '><button type="button" data-toggle="' +
    key +
    '" aria-label="Show ' +
    title.toLowerCase() +
    '">' +
    i('eye') +
    '</button></div>'
  return (
    '<section class="security" style="margin-bottom:18px"><div class="who"><span class="ico">' +
    i('user-round') +
    '</span><h2>Change username</h2></div><p>Your applications, documents and AI connections stay the same. The old username stops working.</p><form id="change-username"><label for="new-username">New username or email</label><div class="pass"><input id="new-username" name="newUsername" required autocomplete="off" minlength="3" maxlength="100"></div><label for="username-password">Current password</label><div class="pass"><input id="username-password" name="password" type="password" required autocomplete="current-password" maxlength="256"></div><div role="alert" id="username-notice" style="font-size:13px;margin-bottom:16px"></div><button class="primary" type="submit">Change username</button></form></section>' +
    '<section class="security"><div class="who"><span class="ico">' +
    i('lock-keyhole') +
    '</span><h2>Change password</h2></div><p>Use 5–128 characters. Changing your password signs you out on every device and disconnects all AI clients.</p><form id="change-password">' +
    field('password', 'Current password', 'current-password') +
    field('newPassword', 'New password', 'new-password') +
    field('confirmPassword', 'Confirm new password', 'new-password') +
    '<div role="alert" id="notice"></div><button class="primary" type="submit">Change password</button></form></section>' +
    '<section class="security" style="margin-top:18px"><h2>Quick sign-in</h2><p>Approve one private browser for 90 days or choose no time limit. Clearing site data removes its saved key. Anyone using that browser profile can sign in with admin / admin, even after sign out. Approving a new browser or changing the main password cancels the previous approval.</p><div id="browser-trust">Checking approval…</div></section>'
  )
}
function bindUsername() {
  const form = $('#change-username')
  const notice = $('#username-notice')
  const button = form.querySelector('[type=submit]')
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (button.disabled) return
    button.disabled = true
    notice.style.color = '#ac3929'
    notice.textContent = ''
    try {
      const r = await fetch(api + '?username', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      })
      if (r.status === 401) return login('Session expired. Sign in again.')
      if (r.status === 429) {
        notice.textContent = 'Too many attempts. Try again in 10 minutes.'
        return
      }
      const result = await r.json()
      if (r.ok) {
        form.reset()
        notice.style.color = 'var(--green)'
      }
      notice.textContent = r.ok
        ? 'Username changed. Next time sign in as ' + result.username + '.'
        : result.error || 'Could not change the username.'
    } catch {
      notice.textContent = 'Connection interrupted. Please retry.'
    } finally {
      button.disabled = false
    }
  }
}
let changingPassword = false
function bindSettings() {
  showTrust()
  bindUsername()
  const form = $('#change-password')
  const notice = $('#notice')
  const button = form.querySelector('[type=submit]')
  for (const toggle of form.querySelectorAll('[data-toggle]'))
    toggle.onclick = () => {
      const field = form.elements[toggle.dataset.toggle]
      const show = field.type === 'password'
      field.type = show ? 'text' : 'password'
      toggle.setAttribute(
        'aria-label',
        (show ? 'Hide ' : 'Show ') + field.labels[0].textContent.toLowerCase(),
      )
      toggle.innerHTML = i(show ? 'eye-off' : 'eye')
      icons()
    }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (changingPassword) return
    const values = Object.fromEntries(new FormData(form))
    if (values.newPassword.trim().length < 5) {
      notice.textContent = 'Use at least 5 characters.'
      return
    }
    if (values.newPassword !== values.confirmPassword) {
      notice.textContent = 'New passwords do not match.'
      return
    }
    if (values.newPassword === values.password) {
      notice.textContent = 'Choose a different password.'
      return
    }
    changingPassword = true
    button.disabled = true
    button.textContent = 'Saving…'
    notice.textContent = ''
    try {
      const r = await fetch(api + '?password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
        body: JSON.stringify(values),
      })
      const result = await r.json()
      if (r.ok && result.changed) {
        form.reset()
        login('Password changed. Sign in with your new password.')
        $('.login small').style.color = 'var(--green)'
        return
      }
      if (r.status === 401 || r.status === 409)
        return login('Session expired. Sign in again.')
      notice.textContent =
        r.status === 429
          ? 'Too many attempts. Try again in 10 minutes.'
          : result.error || 'Could not change the password.'
    } catch {
      notice.textContent =
        'Connection interrupted. Please check your sign-in before retrying.'
    } finally {
      button.disabled = false
      button.textContent = 'Change password'
      changingPassword = false
    }
  }
}

const zone = 'Asia/Kolkata'
const labels = {
  name: 'Full name',
  email: 'Email',
  phone: 'Phone / WhatsApp',
  city: 'Current city',
  gender: 'Gender',
  nationality: 'Nationality',
  visa: 'Visa type',
  authorized: 'Authorised to work where you live?',
  sponsorship: 'Need visa sponsorship?',
  education: 'Education',
  experience: 'Experience',
  skills: 'Skills · comma-separated',
  roles: 'Target roles',
  locations: 'Location preferences',
  salary: 'Current compensation',
  expected: 'Expected salary',
  notice: 'Notice period',
  relocate: 'Open to relocation',
  night: 'Night shifts',
  portfolio: 'Portfolio',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  x: 'X (Twitter)',
  answers: 'Reusable application answers',
}
const opts = (values, value) =>
  values
    .map((x) => {
      const [id, name] = Array.isArray(x) ? x : [x, x]
      return `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(name)}</option>`
    })
    .join('')
function input(obj, k, label, type = 'text', required = false, wide = false) {
  const value = obj[k] === '—' ? '' : obj[k] || ''
  const attrs = `name="${k}" ${required ? 'required' : ''}`
  const field = Array.isArray(type)
    ? `<select ${attrs}>${opts(type, value)}</select>`
    : type === 'area'
      ? `<textarea ${attrs} rows="4" maxlength="20000">${esc(value)}</textarea>`
      : `<input ${attrs} type="${type}" ${type === 'file' ? 'accept="application/pdf"' : `value="${esc(value)}"`}>`
  return `<label class="${wide || type === 'area' ? 'wide' : ''}">${label}${required ? ' *' : ''}${field}</label>`
}
const cmd = (action, text, icon = '', style = 'minor') =>
  `<button type="button" class="${style}" data-op="${esc(action)}">${icon ? i(icon) : ''}${esc(text)}</button>`
const jobName = (j) => j.company + ' · ' + j.role
const findJob = (id) => db.jobs.find((j) => j.id === id)
const score = (j) => match(db.workspace.profile, j)
const matchLabel = (j) =>
  score(j).score === null
    ? 'Skills not listed'
    : score(j).score + '% skill match'
const fileUrl = (d) => api + '?document=' + d.id
let syncedAt = '',
  syncState = 'Sync now',
  savingForm = false
const stamp = (t) =>
  new Date(t).toLocaleString('en-GB', {
    timeZone: zone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }) + ' IST'
function syncText(state, time) {
  syncState = state
  if (time) syncedAt = stamp(time)
  if ($('#sync span')) $('#sync span').textContent = state
  if ($('#last-sync'))
    $('#last-sync').textContent = syncedAt
      ? 'Last sync · ' + syncedAt + ' · Every 10 min'
      : 'Every 10 min'
}
let toastTimer
function notify(text) {
  let el = $('#toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'toast'
    el.setAttribute('role', 'status')
    document.body.append(el)
  }
  el.textContent = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.remove(), 4600)
}
function drawer(title, html) {
  selected = ''
  dirty = true
  modal.innerHTML = `<div class="bar"><strong>${esc(title)}</strong><button data-action="close" aria-label="Close">${i('x')}</button></div><div class="inside">${html}</div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
  icons()
}
async function write(kind, id, values, version = db.version) {
  if (savingForm || saving) throw Error('Wait for the current save to finish.')
  savingForm = true
  const turn = epoch
  syncText('Saving…')
  try {
    const r = await fetch(api + '?write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
      body: JSON.stringify({ kind, id, values, version }),
    })
    if (turn !== epoch) return
    if (r.status === 401) {
      login('Session expired. Sign in again.')
      return
    }
    const result = await r.json()
    if (!r.ok) {
      if (result.latest) {
        db = result.latest
        render()
      }
      throw Error(result.error || 'Workspace save failed.')
    }
    db = result
    dirty = false
    modal.close()
    syncText('Synced', r.headers.get('X-Sync-Time') || Date.now())
    if (kind === 'theme' && page !== 4) {
      const dark = db.workspace.theme === 'dark'
      document.body.classList.toggle('dark', dark)
      const control = $('[data-op="theme"]')
      control.innerHTML = i(dark ? 'sun' : 'moon') + (dark ? 'Light' : 'Dark')
      icons()
    } else render()
    if (kind === 'comment') detail(id)
    notify('Saved to workspace')
  } catch (err) {
    syncText('Retry sync')
    throw err
  } finally {
    savingForm = false
  }
}
function form(title, kind, id, html, submit = 'Save to workspace') {
  const version = db.version
  drawer(
    title,
    `<form class="editform">${html}<div class="wide problem" role="alert"></div><button type="submit" class="wide ${kind === 'delete' ? 'danger' : 'primary'}">${submit}</button></form>`,
  )
  const f = $('.editform'),
    problem = f.querySelector('.problem'),
    save = f.querySelector('[type=submit]')
  if (kind === 'job') {
    const validate = () => {
      const existing = duplicate(db.jobs, {
        ...Object.fromEntries(new FormData(f)),
        id,
      })
      problem.textContent = existing
        ? 'Already tracked · ' + jobName(existing)
        : ''
      save.disabled = !!existing
    }
    f.oninput = validate
    if (!id) validate()
  }
  f.onsubmit = async (e) => {
    e.preventDefault()
    const v = Object.fromEntries(new FormData(f))
    save.disabled = true
    save.textContent = 'Saving…'
    problem.textContent = ''
    try {
      if (v.file?.size) {
        if (v.file.size > 2097152) throw Error('PDF must be 2 MB or smaller.')
        v.file = await new Promise((ok, no) => {
          const reader = new FileReader()
          reader.onload = () => ok(reader.result.split(',')[1])
          reader.onerror = () => no(Error('Cannot read PDF.'))
          reader.readAsDataURL(v.file)
        })
      } else delete v.file
      await write(kind, id, v, version)
    } catch (err) {
      problem.textContent = err.message
    } finally {
      save.disabled = false
      save.textContent = submit
    }
  }
}
const profileFields = (p) =>
  Object.keys(labels)
    .map((k) =>
      input(
        p,
        k,
        labels[k],
        [
          'answers',
          'skills',
          'experience',
          'education',
          'locations',
          'roles',
        ].includes(k)
          ? 'area'
          : ['night', 'relocate'].includes(k)
            ? ['Yes', 'No', 'Discuss']
            : ['authorized', 'sponsorship'].includes(k)
              ? [['', 'Not set'], 'Yes', 'No']
              : k === 'gender'
                ? [
                    ['', 'Not set'],
                    'Male',
                    'Female',
                    'Non-binary',
                    'Prefer not to say',
                  ]
                : k === 'email'
                  ? 'email'
                  : ['portfolio', 'linkedin', 'github', 'x'].includes(k)
                    ? 'url'
                    : 'text',
        k === 'name',
      ),
    )
    .join('')
function jobForm(id, found) {
  const j = findJob(id) || { status: 'Shortlisted for review', ...found }
  const f = (...args) => input(j, ...args)
  const docs = (kind) => [
    ['', 'None'],
    ...db.workspace.documents
      .filter((d) => d.kind === kind)
      .map((d) => [d.id, d.name]),
  ]
  form(
    id ? 'Edit job' : 'Add job',
    'job',
    id,
    (id
      ? ''
      : found
        ? '<small class="wide">Details came from the page you were viewing. Check them, then save.</small>'
        : `<details class="wide saver"><summary>Save jobs in one click</summary><p>Drag this button to your bookmarks bar. On a job page, click it and this form opens already filled in. Press Ctrl+Shift+B if the bar is hidden.</p><a class="minor" data-op="saver" href="${esc(bookmarklet(location.origin))}">Save to LetMeApply</a><p role="status"></p></details>`) +
      f('company', 'Company', 'text', true) +
      f('role', 'Position', 'text', true) +
      f('url', 'Job link · where you apply', 'url', true, true) +
      f('source', 'Found on · for example LinkedIn') +
      f('sourceUrl', 'Source link', 'url') +
      f('status', 'Status', statuses, true) +
      f('location', 'Location / work mode') +
      f('date', 'Applied on', 'date') +
      input(
        j,
        'appliedTime',
        'Submission time (IST, if known)',
        'time',
      ).replace('type="time"', 'type="time" step="1"') +
      f('follow', 'Follow-up', 'date') +
      f('deadline', 'Apply by', 'date') +
      f('salary', 'Salary / stipend') +
      f('replied', 'Employer replied?', [['', 'Unconfirmed'], 'Yes', 'No']) +
      f('skills', 'Required skills · separate with commas') +
      f('resume', 'Resume used', docs('Resume')) +
      f('letter', 'Cover letter used', docs('Cover letter')) +
      f('description', 'Job description', 'area') +
      f('notes', 'Notes and answers', 'area') +
      '<small class="wide">Choosing Applied with a blank date uses today in India and sets a seven-day follow-up. Review and skipped stages clear those dates.</small>',
  )
}
function interviewForm(id, job) {
  if (!db.jobs.length) return notify('Add a job first.')
  const o = db.workspace.interviews.find((v) => v.id === id) || {
    job,
    state: 'Scheduled',
  }
  const f = (...args) => input(o, ...args)
  form(
    id ? 'Edit interview' : 'Schedule interview',
    'interview',
    id,
    f(
      'job',
      'Application',
      db.jobs.map((j) => [j.id, jobName(j)]),
      true,
      true,
    ) +
      f('round', 'Round / title', 'text', true) +
      f('state', 'State', ['Scheduled', 'Completed', 'Cancelled']) +
      f('when', 'Date & time (IST)', 'datetime-local', true, true) +
      f('contact', 'Interviewer') +
      f('link', 'Meeting URL', 'url') +
      f('notes', 'Preparation and questions', 'area') +
      f('feedback', 'Feedback and negotiation notes', 'area') +
      '<small class="wide">Scheduling an interview leaves the application stage unchanged.</small>',
  )
}
function documentForm(source) {
  const d = db.workspace.documents.find((x) => x.id === source) || {}
  const b = {
    kind: d.kind,
    name: d.name ? d.name + ' · revised' : '',
    text: d.text,
  }
  form(
    'New document version',
    'document',
    '',
    input(b, 'kind', 'Type', ['Resume', 'Cover letter'], true) +
      input(b, 'name', 'Version name', 'text', true) +
      input(b, 'file', 'Attach PDF · maximum 2 MB', 'file', false, true) +
      input(b, 'text', 'Document text', 'area') +
      '<small class="wide">Add a PDF or text. Each version is stored separately in your private workspace. Select the version in Edit job.</small>',
  )
}
function viewDoc(id) {
  const d = db.workspace.documents.find((d) => d.id === id)
  const uses = db.jobs.filter((j) => j.resume === id || j.letter === id)
  drawer(
    d.name,
    `<div class="actions">${d.file ? `<a href="${fileUrl(d)}" target="_blank" class="primary">${i('download')} Open PDF</a>` : ''}${cmd('newdoc:' + d.id, 'New version', 'plus')}</div><p class="pre">${esc(d.text || '')}</p><h2>Linked applications</h2>${uses.map((j) => `<button class="legend" data-job="${j.id}">${esc(jobName(j))}</button>`).join('') || '<p>No applications linked.</p>'}`,
  )
}
const commentsFor = (j) =>
  (db.workspace.comments || []).filter((c) => c.job === j.id)
function commentsPanel(j) {
  const entries = commentsFor(j)
  return `<section class="job-comments"><div class="comment-line"><strong>Comments & references (${entries.length})</strong>${cmd('comment:' + j.id, 'Add comment', 'plus')}</div>${entries.map((c) => `<article><small>${esc(c.createdAt ? stamp(c.createdAt) : fmt(c.date, true))}</small>${c.reference ? `<div class="comment-line"><code>${esc(c.reference)}</code>${cmd('copyref:' + c.id, 'Copy')}</div>` : ''}${c.text ? `<p>${esc(c.text)}</p>` : ''}</article>`).join('')}</section>`
}
function related(j) {
  const m = score(j)
  const docs = db.workspace.documents.filter(
    (d) => d.id === j.resume || d.id === j.letter,
  )
  return `<div class="actions">${cmd('edit:' + j.id, 'Edit job', 'pencil')}${cmd('schedule:' + j.id, 'Interview', 'calendar-days')}${cmd('delete:' + j.id, 'Delete', 'trash-2', 'minor remove')}</div>
 <details class="match"><summary>${matchLabel(j)} · ${esc(j.location || 'Location open')}</summary><p>Matches · ${esc(m.found.join(', ') || 'None listed')}<br>Not in profile · ${esc(m.missing.join(', ') || 'None listed')}</p><small>Exact skill overlap with your profile, not a hiring prediction. Edit the job to update its requirements.</small></details>
 ${j.salary || j.deadline ? `<p>${esc(j.salary || '')}${j.deadline ? ' · Apply by ' + fmt(j.deadline, true) : ''}</p>` : ''}
 ${j.previousResume && !j.resume ? `<p>Previous attachment · ${esc(j.previousResume)}</p>` : ''}
 <div class="actions">${docs.map((d) => cmd('doc:' + d.id, d.name, 'file-text')).join('')}${db.workspace.interviews
   .filter((x) => x.job === j.id)
   .map((v) =>
     cmd(
       'interview:' + v.id,
       v.round + ' · ' + v.when.replace('T', ' '),
       'calendar-days',
     ),
   )
   .join('')}</div>`
}
function calendar(id) {
  const v = db.workspace.interviews.find((x) => x.id === id)
  const j = findJob(v ? v.job : id)
  const date = (x) => x.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const start = new Date((v ? v.when : j.follow + 'T10:00') + ':00+05:30')
  const clean = (s) =>
    s.replace(/\\/g, '\\\\').replace(/[;\,]/g, '\\$&').replace(/\r?\n/g, '\\n')
  const text = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LetMeApply AI//EN',
    'BEGIN:VEVENT',
    'UID:' + id + '@letmeapply-ai',
    'DTSTAMP:' + date(new Date()),
    'DTSTART:' + date(start),
    'DTEND:' + date(new Date(+start + (v ? 60 : 15) * 60000)),
    'SUMMARY:' + clean((v ? v.round : 'Follow up') + ' · ' + jobName(j)),
    'URL:' + clean(v?.link || j.url),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder',
    'TRIGGER:-PT15M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const a = document.createElement('a')
  a.download = 'letmeapply-ai-' + id + '.ics'
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

const empty = (text) => `<p class="empty">${esc(text)}</p>`
const sub = (title, info, buttons = '') =>
  `<div class="sub"><div><h2>${esc(title)}</h2><p>${esc(info)}</p></div><div class="actions">${buttons}</div></div>`
function profileView() {
  const p = db.workspace.profile
  return `<section class="pad">${sub(p.name, p.city, cmd('profile', 'Edit profile', 'pencil', 'primary'))}<div class="kv">${Object.entries(
    labels,
  )
    .map(
      ([k, label]) =>
        `<div><small>${label}</small><div class="pre">${esc(p[k] || '—')}</div></div>`,
    )
    .join('')}</div></section>`
}
function board() {
  const lanes = [
    ['Shortlisted for review', 'Shortlist'],
    ['Ready for your review', 'Ready'],
    ['Applied', 'Applied'],
    ['Assessment pending', 'Assessment'],
    ['Interview', 'Interview'],
    ['Offer', 'Offer'],
    ['Hired', 'Hired'],
    ['On hold', 'On hold'],
    ['Rejected', 'Rejected'],
    ['Withdrawn', 'Withdrawn'],
    ['Skipped', 'Skipped'],
  ]
  return (
    sub(
      'Application stages',
      'Drag a card to move it. On mobile, tap a card and choose its status.',
      cmd('add', 'Add job', 'plus', 'primary'),
    ) +
    `<div class="board">${lanes
      .map(([value, label]) => {
        const list = db.jobs.filter(
          (j) =>
            j.status === value ||
            (value === 'Skipped' && j.status.startsWith('Skipped ')),
        )
        return `<div class="lane" data-stage="${value}"><h3>${label} <sup>${list.length}</sup></h3>${list.map((j) => `<button draggable="true" data-job="${j.id}">${avatar(j)}<strong>${esc(j.company)}</strong><span>${esc(j.role)}</span><small>${matchLabel(j)}</small></button>`).join('') || '<div class="drop">Drop here</div>'}</div>`
      })
      .join('')}</div>`
  )
}
function bindBoard() {
  for (const col of document.querySelectorAll('.lane')) {
    col.ondragstart = (e) => {
      const card = e.target.closest('[data-job]')
      if (card) e.dataTransfer.setData('application/x-job', card.dataset.job)
    }
    col.ondragover = (e) => {
      e.preventDefault()
      col.classList.add('over')
    }
    col.ondragleave = () => col.classList.remove('over')
    col.ondrop = async (e) => {
      e.preventDefault()
      col.classList.remove('over')
      const id = e.dataTransfer.getData('application/x-job'),
        job = findJob(id)
      if (!job || saving || savingForm) return
      const target = col.dataset.stage
      if (target === job.status) return
      if (
        job.date !== '—' &&
        ['Ready for your review', 'Shortlisted for review', 'Skipped'].includes(
          target,
        ) &&
        !confirm(
          'Moving back clears the application and follow-up dates. Continue?',
        )
      )
        return
      selected = id
      await saveStatus(target)
    }
  }
}
function interviews() {
  const rows = [...db.workspace.interviews].sort((a, b) =>
    a.when.localeCompare(b.when),
  )
  return (
    sub(
      'Interview planner',
      'All times are in India Standard Time.',
      cmd('schedule', 'Schedule interview', 'plus', 'primary'),
    ) +
    `<div class="stack">${
      rows
        .map((x) => {
          const j = findJob(x.job)
          return `<section class="pad">${sub(j?.company || 'Archived', x.round + ' · ' + x.when.replace('T', ' ') + ' IST · ' + x.state, cmd('interview:' + x.id, 'Edit', 'pencil') + cmd('removeInterview:' + x.id, 'Remove', 'trash-2'))}<p>${esc(x.contact)}</p><p class="pre">${esc(x.notes)}</p><p class="pre">${esc(x.feedback)}</p><div class="actions">${x.link && /^https?:\/\//i.test(x.link) ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">Join meeting ↗</a>` : ''}${x.state !== 'Cancelled' ? cmd('calendar:' + x.id, 'Calendar event', 'calendar-days') : ''}</div></section>`
        })
        .join('') ||
      `<section class="pad"><h2>No interviews scheduled</h2><p>Choose a job, add a round, then record your meeting link, questions and feedback here.</p></section>`
    }</div>`
  )
}
function notices() {
  const due = pending().filter((j) => j.follow <= today())
  const soon = db.workspace.interviews.filter(
    (x) => x.state === 'Scheduled' && x.when.slice(0, 10) === today(),
  )
  const deadline = db.jobs.filter(
    (j) => j.date === '—' && group(j) < 4 && j.deadline === today(),
  )
  if (!due.length && !soon.length && !deadline.length) return ''
  return `<div class="actions notice">${due.length ? cmd('follow', due.length + ' follow-ups due', 'bell') : ''}${soon.length ? cmd('today', soon.length + ' interviews today', 'calendar-days') : ''}${deadline.map((j) => `<button data-job="${j.id}">Due today · ${esc(j.company)}</button>`).join('')}</div>`
}
function reminders() {
  return (
    sub(
      'Upcoming reminders',
      'Add an event to your calendar for an alert 15 minutes before 10:00 AM IST.',
    ) +
    `<div class="stack">${
      pending()
        .map((j) => {
          const due =
            j.follow < today()
              ? 'Overdue'
              : j.follow === today()
                ? 'Due today'
                : fmt(j.follow, true)
          return `<section class="pad reminder"><button data-job="${j.id}" class="who">${avatar(j)}<span><strong>${esc(j.company)}</strong><small>${esc(j.role)}</small></span></button><div><b class="${j.follow <= today() ? 'due' : ''}">${due}</b>${j.follow <= today() ? '<p>' + fmt(j.follow, true) + '</p>' : ''}</div><div class="actions">${cmd('calendar:' + j.id, 'Calendar', 'calendar-days')}${cmd('edit:' + j.id, 'Reschedule', 'pencil')}${cmd('done:' + j.id, 'Done', 'check-check')}</div></section>`
        })
        .join('') || empty('No follow-ups scheduled.')
    }</div>`
  )
}
function analytics() {
  const a = breakdown(db.jobs, db.workspace.interviews, today())
  const pct = (n) => (a.total ? Math.round((100 * n) / a.total) + '%' : '—')
  const peak = Math.max(1, ...a.days.map((v) => v.n))
  const counts = new Map()
  for (const j of db.jobs.filter((j) => j.date !== '—'))
    counts.set(j.role, (counts.get(j.role) || 0) + 1)
  return `<div class="stats">${[
    ['Today', a.days[6].n],
    ['Last 7 days', a.days.reduce((s, x) => s + x.n, 0)],
    ['This month', a.month],
    ['All submitted', a.total],
  ]
    .map(
      ([title, n]) =>
        `<div class="card"><span>${title}<strong>${n}</strong></span></div>`,
    )
    .join('')}</div>
 <div class="panels"><section class="pad"><h2>Applications · last 7 days</h2><div class="chart">${a.days.map((x) => `<div><b>${x.n}</b><em style="height:${Math.max(2, (x.n * 125) / peak)}px"></em><small>${fmt(x.date)}</small></div>`).join('')}</div></section>
 <section class="pad"><h2>Outcomes</h2>${[
   ['Recorded replies', a.replies],
   ['Interview stage', a.interviews],
   ['Offer or hired', a.offers],
 ]
   .map(
     ([title, n]) =>
       `<div class="legend">${title}<b>${n} of ${a.total} · ${pct(n)}</b></div><progress value="${n}" max="${a.total || 1}"></progress>`,
   )
   .join(
     '',
   )}<p>Counts use recorded replies, interviews and current stages. Mark a reply in Edit job.</p></section></div>
 <section class="pad"><h2>Applications by role</h2>${
   [...counts.entries()]
     .sort((a, b) => b[1] - a[1])
     .map(([label, n]) => `<div class="legend">${esc(label)}<b>${n}</b></div>`)
     .join('') || empty('No applications yet.')
 }</section>`
}
function matches() {
  return `<section class="pad">${sub('Skill overlap', 'Matched requirements ÷ listed skills. Select a role to review missing skills.', cmd('profile', 'Edit skills', 'pencil'))}${[
    ...db.jobs,
  ]
    .sort((a, b) => (score(b).score ?? -1) - (score(a).score ?? -1))
    .map((j) => {
      const m = score(j)
      return `<button class="rank" data-job="${j.id}">${avatar(j)}<span><b>${esc(jobName(j))}</b><small>Missing · ${esc(m.missing.join(', ') || (m.score === null ? 'Add role requirements' : 'None listed'))}</small></span><progress max="100" value="${m.score || 0}"></progress><strong>${m.score === null ? '—' : m.score + '%'}</strong></button>`
    })
    .join('')}</section>`
}
function library() {
  const journey = db.journey
    ? '<button class="legend" data-action="journey">My job search journey' +
      i('chevron-right') +
      '</button>'
    : ''
  return `<section class="pad library">${sub('Document versions', 'Save a new version, then link it to a job in Edit job.', cmd('newdoc', 'New version', 'plus', 'primary'))}${[
    'Resume',
    'Cover letter',
  ]
    .map(
      (kind) =>
        `<h3>${kind}s</h3>${db.workspace.documents
          .filter((d) => d.kind === kind)
          .reverse()
          .map(
            (d) =>
              `<button class="legend" data-op="doc:${d.id}">${i('file-text')}${esc(d.name)}<b>${fmt(d.date, true)}</b>${i('chevron-right')}</button>`,
          )
          .join('')}`,
    )
    .join('')}${journey}</section>`
}
function worklog() {
  const logs = db.workspace.logs
  return (
    sub(
      'AI Work Log',
      'Recorded research, selection reasons and form details. Submission stays with you.',
    ) +
    `<div class="stack">${
      logs
        .map((x) => {
          const j = findJob(x.job)
          return j
            ? `<section class="pad">${sub(j.company, x.action + ' · ' + fmt(x.date, true), cmd('log:' + j.id, 'View report', 'arrow-up-right'))}<b>${esc(j.role)}</b><p>${esc(x.reason)}</p><small>${esc(x.fields)}</small></section>`
            : ''
        })
        .join('') || empty('No recorded work yet.')
    }</div>`
  )
}
function extraView() {
  return (
    {
      6: board,
      7: profileView,
      8: interviews,
      9: analytics,
      10: matches,
      11: worklog,
      12: connections,
      13: admin,
      2: reminders,
    }[page] || (() => '')
  )()
}
async function operate(t) {
  const [act, id = ''] = t.dataset.op.split(':')
  const j = findJob(id)
  try {
    switch (act) {
      case 'comment':
        return form(
          'Add comment · ' + j.company,
          'comment',
          id,
          input(
            {},
            'reference',
            'Application reference / ID',
            'text',
            false,
            true,
          ) +
            input({}, 'text', 'Comment', 'area') +
            '<small class="wide">Enter either field or both. Saved privately with this application in this workspace.</small>',
        )
      case 'copyref': {
        const c = db.workspace.comments.find((x) => x.id === id)
        try {
          await navigator.clipboard.writeText(c.reference)
          t.textContent = 'Copied'
        } catch {
          t.textContent = 'Select code to copy'
        }
        return
      }
      case 'today':
        return $('[data-action=page8]').click()
      case 'follow':
        return $('[data-action=page2]').click()
      case 'theme':
        return await write('theme', '', {
          theme: db.workspace.theme === 'dark' ? 'light' : 'dark',
        })
      case 'saver':
        t.nextElementSibling.textContent =
          'Drag it to the bookmarks bar instead of clicking it here.'
        return
      case 'add':
        return jobForm('')
      case 'edit':
        return jobForm(id)
      case 'log':
        return detail(id)
      case 'profile':
        return form(
          'My profile',
          'profile',
          '',
          profileFields(db.workspace.profile),
        )
      case 'newdoc':
        return documentForm(id)
      case 'doc':
        return viewDoc(id)
      case 'schedule':
        return interviewForm('', id)
      case 'interview':
        return interviewForm(id)
      case 'removeInterview':
        if (confirm('Remove this interview from the planner?'))
          await write(act, id, {})
        return
      case 'done':
        return await write('job', id, {
          ...j,
          follow: '',
          date: j.date === '—' ? '' : j.date,
        })
      case 'delete':
        return form(
          'Delete job',
          'delete',
          id,
          `<p class="wide">This removes the active tracker entry, report, interviews and work log for ${esc(jobName(j))}. Activity and status history remain. Type <strong>${esc(j.company)}</strong> to confirm.</p>` +
            input({}, 'confirm', 'Company name', 'text', true, true),
          'Delete job',
        )
    }
  } catch (err) {
    notify(err.message)
  }
}

function render() {
  document.body.classList.toggle('dark', db.workspace.theme === 'dark')
  root.innerHTML = `<aside>${brand}<nav>${[...pageOrder, ...(isAdmin ? [13] : [])].map((k) => `${{ 0: '<span class="group-label">Workspace</span>', 9: '<span class="group-label">Insights</span>', 12: '<span class="group-label">Settings</span>', 7: '<span class="group-label">Personal</span>', 13: '<span class="group-label">Owner</span>' }[k] || ''}<button class="${page === k ? 'active' : ''}" aria-label="${pages[k]}" data-action="page${k}">${i(nav[k])}<span>${pages[k]}</span></button>`).join('')}</nav><footer><div class="who"><b class="avatar">${esc(
    db.workspace.profile.name
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join(''),
  )}</b><span>${esc(db.workspace.profile.name)}<small>Personal workspace</small></span></div><button data-action="logout">${i('log-out')}<span>Sign out</span></button></footer></aside><button class="nav-dismiss" data-action="menu" aria-label="Close navigation"></button><main><header><button id="menu" aria-label="Menu" data-action="menu">${i('menu')}</button><div><h1>${page === 0 ? 'Welcome back, ' + esc(db.workspace.profile.name.split(' ')[0]) : pages[page]}</h1><p>${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}</p></div><div class="header-tools"><div class="actions">${cmd('add', 'Add job', 'plus', 'primary')}${cmd('theme', db.workspace.theme === 'dark' ? 'Light' : 'Dark', db.workspace.theme === 'dark' ? 'sun' : 'moon')}<button id="sync" data-action="sync">${i('refresh-cw')}<span>${syncState}</span></button></div><small id="last-sync"></small></div></header>
 ${page === 0 ? overview() : ''}
 ${page === 2 || page >= 6 ? extraView() : page <= 1 ? `<div class="${page === 0 ? 'grid' : ''}"><section class="table"><div class="tools"><h2>${page === 2 ? 'Scheduled follow-ups' : 'Applications'} <sup id="count"></sup></h2><label>${i('search')}<input aria-label="Search jobs" id="search" placeholder="Search jobs or references" value="${esc(query)}"></label>${page !== 2 ? '<select aria-label="Filter status">' + types.map((t, k) => '<option ' + (k === filter ? 'selected' : '') + '>' + t + '</option>').join('') + '</select>' : ''}</div><div id="entries"></div></section></div>` : page === 3 ? `${library()}<section class="docs"><button data-action="report">${i('book-open')}Application report${i('chevron-right')}</button><button data-action="review">${i('file-text')}Resume review${i('chevron-right')}</button></section>` : page === 5 ? passwordForm() : `<section class="activity">${statusTimeline()}${markdown(db.activity)}</section>`}</main>`
  if (page === 5) bindSettings()
  if (page === 12) bindConnections()
  if (page === 13) bindAdmin()
  syncText(syncState)
  if (page === 6) bindBoard()
  if (page <= 1) {
    list()
    $('#search').oninput = (e) => {
      query = e.target.value
      list()
    }
    if ($('.tools select'))
      $('.tools select').onchange = (e) => {
        filter = e.target.selectedIndex
        list()
      }
  }
  icons()
}
function openCaptured() {
  if (!db || modal.open || !location.hash.startsWith('#add=')) return
  const found = captured(location.hash)
  history.replaceState(null, '', location.pathname)
  if (found) jobForm('', found)
  else notify('Could not read that page. Add the job by hand.')
}
async function refresh() {
  if (changingPassword || busy || saving || savingForm) return
  busy = true
  const turn = epoch
  try {
    const r = await fetch(api + '?sync&version=' + (db?.version || ''), {
      cache: 'no-store',
    })
    if (turn !== epoch || saving || savingForm) return
    if (r.status === 401) return login()
    if (!r.ok) throw Error('Sync failed')
    isAdmin = r.headers.get('X-Admin') === '1'
    if (page === 13 && !isAdmin) page = 0
    const next = await r.json()
    if (turn !== epoch || saving || savingForm) return
    syncText('Synced', r.headers.get('X-Sync-Time') || Date.now())
    if (next.unchanged && page === 12) bindConnections()
    if (!next.unchanged) {
      if (!db && location.hash === '#settings') page = 12
      if (!db && location.hash === '#security') page = 5
      if (!db && location.hash === '#admin' && isAdmin) page = 13
      if (!db) countView()
      db = next
      if (location.hash.startsWith('#authorize=')) {
        await authorize()
        return
      }
      if (page !== 5 || !$('#change-password')) render()
      if (modal.open && !dirty) detail(selected)
      else if (modal.open && dirty && $('#feedback'))
        $('#feedback').textContent = 'Workspace changed. Reopen before saving.'
      openCaptured()
    } else if (page === 0 || page === 2 || page === 9) {
      if (!query && !modal.open) render()
    }
  } catch {
    if (!db) login('Dashboard unavailable. Check the server configuration.')
    else syncText('Retry sync')
  } finally {
    busy = false
  }
}
document.onclick = async (e) => {
  if (saving || savingForm || changingPassword) return
  const op = e.target.closest('[data-op]')
  if (op) {
    e.preventDefault()
    return operate(op)
  }
  const t = e.target.closest('[data-action],[data-job]')
  if (!t) return
  e.preventDefault()
  if (t.dataset.job) return detail(t.dataset.job)
  if (changingPassword) return
  const a = t.dataset.action
  if (a === 'apply') return saveStatus('Applied')
  if (a === 'save') return saveStatus($('#stage').value)
  if (a === 'logout') {
    const r = await post('logout')
    if (r.ok) login()
    return
  }
  if (a === 'menu') return $('aside').classList.toggle('open')
  if (a === 'sync') {
    syncText('Checking…')
    return refresh()
  }
  if (a === 'close') return modal.close()
  if (['review', 'report', 'journey'].includes(a)) return detail(a)
  modal.close()
  query = ''
  filter = 0
  if (a.startsWith('page')) page = Number(a.slice(4))
  else {
    let f = Number(a.slice(6))
    page = f < 0 ? 2 : 1
    filter = Math.max(0, f)
  }
  countView()
  render()
  history.replaceState(
    null,
    '',
    { 12: '#settings', 5: '#security', 13: '#admin' }[page] ||
      location.pathname,
  )
  window.scrollTo(0, 0)
}
modal.oncancel = (e) => {
  if (saving || savingForm) e.preventDefault()
}
modal.onclose = () => {
  dirty = false
}
modal.onclick = (e) => {
  if (saving || savingForm) return
  if (e.target === modal) modal.close()
}
async function showTrust() {
  const box = $('#browser-trust')
  if (!box) return
  try {
    const r = await fetch(api + '?trust')
    if (!r.ok) throw Error('Sign in again.')
    const info = await r.json()
    const { until, here, persistent } = info
    const approved = until || persistent
    const bound =
      persistent && here && (await bindBrowser(info).catch(() => false))
    box.innerHTML =
      (approved
        ? '<p>' +
          (here ? 'This browser' : 'Another browser') +
          (persistent
            ? ' approved without a time limit.'
            : ' approved until ' + esc(stamp(until))) +
          (persistent && here
            ? bound
              ? ' Browser key saved.'
              : ' Browser key unavailable. Reapprove with local storage enabled.'
            : '') +
          '</p><button id="revoke-browser" type="button">Revoke approval</button>'
        : '<p>No browser approved.</p>') +
      (here && approved && (!persistent || bound)
        ? ''
        : '<form><label for="verify-browser">Full account password</label><div class="pass"><input id="verify-browser" type="password" required autocomplete="current-password"></div><label><input type="checkbox" id="keep-browser"> Keep approval without a time limit</label><button class="primary">Approve this browser</button></form>') +
      '<p role="alert"></p>'
    const save = async (body) => {
      try {
        const response = await fetch(api + '?trust', {
          method: 'POST',
          headers: { 'X-LetMeApply': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const result = await response.json()
        if (!response.ok)
          throw Error(result.error || 'Could not update approval.')
        if (result.signedOut)
          return login('Approval revoked. Sign in with your full account.')
        await showTrust()
      } catch (e) {
        box.querySelector('[role=alert]').textContent = e.message
      }
    }
    const form = box.querySelector('form')
    if (form)
      form.onsubmit = (e) => {
        e.preventDefault()
        save({
          password: form.querySelector('input').value,
          persistent: $('#keep-browser').checked,
        })
      }
    const revoke = box.querySelector('#revoke-browser')
    if (revoke) revoke.onclick = () => save({ revoke: true })
  } catch (e) {
    box.textContent = e.message
  }
}
async function pairBrowser(username) {
  root.innerHTML = `<div class="login"><form>${brand}<h1>Quick sign-in</h1><p>Identify this browser for ${esc(username)}. Approval requires your full account credentials.</p><button class="primary">Identify this browser</button><div id="fingerprint" style="overflow-wrap:anywhere;margin:16px 0"></div><a href="/">Return to sign in</a></form></div>`
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    const r = await fetch(api + '?pair', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
      body: JSON.stringify({ username }),
    })
    $('#fingerprint').textContent = r.ok
      ? (await r.json()).fingerprint
      : 'Unable to identify browser.'
  }
}
function resetPassword(token) {
  root.innerHTML = `<div class="login"><form>${brand}<h1>Set a new password</h1><p>Use at least 5 characters. You will be signed out on every device.</p><label for="pass">New password</label><div class="pass"><input type="password" id="pass" required minlength="5" maxlength="128" autocomplete="new-password" placeholder="Enter new password"></div><label for="pass-again">Confirm new password</label><div class="pass"><input type="password" id="pass-again" required maxlength="128" autocomplete="new-password" placeholder="Enter it again"></div><button class="primary" type="submit">Save password ${i('arrow-right')}</button><a href="/">Return to sign in</a><small role="alert"></small></form></div>`
  icons()
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    const password = $('#pass').value
    if (password !== $('#pass-again').value) {
      $('small').textContent = 'The passwords do not match.'
      return
    }
    $('.primary').disabled = true
    try {
      const r = await fetch(api + '?reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-LetMeApply': '1' },
        body: JSON.stringify({ token, password }),
      })
      if (r.ok) {
        const { username } = await r.json()
        history.replaceState(null, '', location.pathname)
        login('Password changed. Sign in with your new password.')
        $('.login small').style.color = 'var(--green)'
        $('#username').value = username
        return
      }
      $('small').textContent =
        r.status === 429
          ? 'Too many attempts. Try again in 10 minutes.'
          : (await r.json()).error || 'Could not change the password.'
    } catch {
      $('small').textContent = 'Connection failed. Please retry.'
    }
    if ($('.primary')) $('.primary').disabled = false
  }
}
addEventListener('hashchange', () => {
  if (location.hash.startsWith('#reset=')) location.reload()
  openCaptured()
})
const resetting = location.hash.match(/^#reset=([a-f0-9]{64}\.[\w-]{43})$/)
const pairing = location.hash.match(/^#pair=([a-z0-9@._%+-]{3,100})$/)
if (resetting) resetPassword(resetting[1])
else if (pairing) pairBrowser(pairing[1])
else refresh()
setInterval(() => {
  if (db && !document.hidden && !location.hash.startsWith('#authorize='))
    refresh()
}, 600000)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sendViews()
  if (!document.hidden && db && !location.hash.startsWith('#authorize=')) {
    refresh()
    if (page === 12) bindConnections()
  }
})
