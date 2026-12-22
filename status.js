export const statuses = [
  'Ready for your review',
  'Applied',
  'Assessment pending',
  'Interview',
  'Offer',
  'Hired',
  'Rejected',
  'Withdrawn',
  'On hold',
  'Shortlisted for review',
  'Skipped',
  'Skipped — conflicting title',
]
export const indiaDay = (at) =>
  new Date(at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })
export const indiaTime = (at) =>
  new Date(at).toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
  }) + ' IST'
export function recordChange(w, job, next, at) {
  const date = next.date || '—'
  const oldTime = w.meta[next.id]?.appliedTime || ''
  const appliedTime =
    date === '—'
      ? ''
      : (next.appliedTime ?? (job?.date === date ? oldTime : ''))
  if (
    job &&
    job.status === next.status &&
    job.date === date &&
    oldTime === appliedTime
  )
    return
  w.timeline ??= []
  w.timeline.unshift({
    job: next.id,
    at,
    from: job?.status || '',
    to: next.status,
    date,
    appliedTime,
    source: 'dashboard',
  })
  w.meta[next.id] ??= {}
  if (appliedTime) w.meta[next.id].appliedTime = appliedTime
  else delete w.meta[next.id].appliedTime
}
export function changeStatus(
  read,
  job,
  status,
  day,
  at = new Date().toISOString(),
) {
  if (!statuses.includes(status)) throw Error('Invalid status')
  const before = job.status
  let date = job.date,
    follow = job.follow
  if (status === 'Applied') {
    if (date === '—') date = day
    if (follow === '—') {
      const due = new Date(date + 'T00:00:00Z')
      due.setUTCDate(due.getUTCDate() + 7)
      follow = due.toISOString().slice(0, 10)
    }
  }
  if (
    ['Shortlisted for review', 'Ready for your review'].includes(status) ||
    status.startsWith('Skipped')
  )
    date = follow = '—'
  if (['Hired', 'Rejected', 'Withdrawn', 'On hold'].includes(status))
    follow = '—'
  const tracker = 'JOB-APPLICATIONS.md',
    report = 'APPLICATION-REPORT.md',
    activity = 'ACTIVITY.md'
  const anchor = '(APPLICATION-REPORT.md#' + job.id + ')'
  const label = '[' + before + ']' + anchor
  let hits = 0
  const rows = read(tracker)
    .split('\n')
    .map((row) => {
      if (!row.startsWith('|') || !row.includes(label)) return row
      hits++
      const fields = row.split('|')
      if (fields.length !== 8) throw Error('Invalid row')
      fields[4] = ' ' + date + ' '
      fields[5] = ' [' + status + ']' + anchor + ' '
      fields[6] = ' ' + follow + ' '
      return fields.join('|')
    })
  if (hits !== 1) throw Error('Ambiguous tracker entry')
  const title = '## ' + day
  const note = job.company + ' · ' + job.role + ' — ' + before + ' → ' + status
  const history = '- ' + indiaTime(at) + ' · ' + note
  const log = read(activity)
  const section = log.split('\n').indexOf(title)
  const updated =
    section === -1
      ? log.replace('# Activity', '# Activity\n\n' + title + '\n' + history)
      : log.replace(title, title + '\n' + history)
  const reports = read(report).split(/^## /m)
  let found = false
  const next = reports
    .map((block, n) => {
      if (!n || block.slice(block.indexOf('\n') + 1).trim() !== job.body)
        return block
      found = true
      const body = block.trimEnd()
      return (
        body +
        (body.includes('### Dashboard history')
          ? '\n'
          : '\n\n### Dashboard history\n\n') +
        '- ' +
        day +
        ' ' +
        indiaTime(at) +
        ' · ' +
        before +
        ' → ' +
        status +
        ' · Applied date ' +
        date +
        ' · Follow-up ' +
        follow +
        '\n\n'
      )
    })
    .join('## ')
  if (!found) throw Error('Missing report')
  const w = JSON.parse(read('workspace.json'))
  recordChange(w, job, { id: job.id, status, date }, at)
  return {
    'workspace.json': JSON.stringify(w, null, 2) + '\n',
    [tracker]: rows.join('\n'),
    [report]: next.trimEnd() + '\n',
    [activity]: updated,
  }
}
