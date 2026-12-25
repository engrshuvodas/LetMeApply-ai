// Keep tracker order intact. Newest-first histories break ties within a batch.
export function recentJobs({ jobs, workspace: w }) {
  const latest = new Map()
  const touch = (id, at) => {
    const time = Date.parse(at)
    if (Number.isFinite(time) && time > (latest.get(id) ?? 0)) latest.set(id, time)
  }
  const dayTime = (date, clock = '00:00:00') => date + 'T' + clock + '+05:30'
  for (const x of w.timeline || []) touch(x.job, x.at)
  for (const x of w.comments || []) touch(x.job, x.createdAt || dayTime(x.date))
  for (const x of w.logs || []) {
    const clock = x.action?.match(/^(\d{2}:\d{2}:\d{2}) IST/)?.[1]
    touch(x.job, x.at || dayTime(x.date, clock))
  }
  for (const j of jobs) touch(j.id, j.updatedAt)
  const order = new Map([...latest.keys()].map((id, index) => [id, index]))
  return [...jobs].sort((a, b) =>
    (latest.get(b.id) || 0) - (latest.get(a.id) || 0) ||
    (order.get(a.id) ?? latest.size) - (order.get(b.id) ?? latest.size))
}

export function normalized(s) {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]/gu, '')
}
export function duplicate(jobs, entry) {
  const canonical = (s) => {
    try {
      const u = new URL(s)
      for (const k of [...u.searchParams.keys()])
        if (/^(utm_|ref$|source$|fbclid)/i.test(k)) u.searchParams.delete(k)
      u.searchParams.sort()
      return (
        u.hostname.replace(/^www\./, '') +
        u.pathname.replace(/\/+$/, '') +
        u.search +
        u.hash
      )
    } catch {
      return ''
    }
  }
  // A job found on one site and applied to on another has two links. Two equal
  // source links are not enough: people may paste the same search page.
  const same = (a, b) => canonical(a) && canonical(a) === canonical(b)
  return jobs.find(
    (j) =>
      j.id !== entry.id &&
      ((normalized(j.company) === normalized(entry.company) &&
        normalized(j.role) === normalized(entry.role)) ||
        same(entry.url, j.url) ||
        same(entry.url, j.sourceUrl) ||
        same(entry.sourceUrl, j.url)),
  )
}
export const profileKeys =
  'name email phone city gender nationality visa authorized sponsorship education experience skills roles locations salary expected notice relocate night portfolio linkedin github x answers'.split(
    ' ',
  )
export function match(profile, job) {
  const tags = (s) => [
    ...new Set(
      (s || '')
        .split(/[,;\n]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ]
  const skills = new Set(tags(profile.skills).map(normalized))
  const needed = tags(job.skills)
  const found = needed.filter((x) => skills.has(normalized(x)))
  return {
    score: needed.length
      ? Math.round((100 * found.length) / needed.length)
      : null,
    found,
    missing: needed.filter((x) => !found.includes(x)),
  }
}
export function plus(date, n) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export function breakdown(jobs, interviews, day) {
  const applied = jobs.filter((j) => j.date !== '—')
  const met = (j) =>
    ['Interview', 'Offer', 'Hired'].includes(j.status) ||
    interviews.some((it) => it.job === j.id && it.state !== 'Cancelled')
  const days = Array.from({ length: 7 }, (_, k) => plus(day, k - 6))
  return {
    total: applied.length,
    interviews: applied.filter(met).length,
    offers: applied.filter((j) => ['Offer', 'Hired'].includes(j.status)).length,
    replies: applied.filter((j) => j.replied === 'Yes' || met(j)).length,
    days: days.map((date) => ({
      date,
      n: applied.filter((j) => j.date === date).length,
    })),
    month: applied.filter((j) => j.date.startsWith(day.slice(0, 7))).length,
  }
}
