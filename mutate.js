import { stepsSchema } from './form-steps.js'
import { randomUUID } from 'node:crypto'
import { statuses, recordChange, indiaTime } from './status.js'
import { duplicate, plus, profileKeys } from './workspace.js'

export class Invalid extends Error {}
const check = (value, msg = 'Invalid input.') => {
  if (!value) throw new Invalid(msg)
}
const pick = (values, fields) =>
  Object.fromEntries(
    fields.map((k) => {
      const v = values[k] ?? ''
      check(typeof v === 'string' && v.length <= 20000, 'Field too long.')
      return [k, v.trim()]
    }),
  )
const validDate = (s) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !isNaN(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s
function address(s) {
  try {
    const u = new URL(s)
    return (
      ['http:', 'https:'].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      !/[\s|<>()]/.test(s)
    )
  } catch {
    return false
  }
}
const safeTitle = (s) => s.length && s.length < 200 && !/[|\r\n\[\]<>]/.test(s)
const label = (s) => s.replace(/[\r\n]/g, ' ').slice(0, 180)
export function mutate(
  read,
  base,
  request,
  day,
  at = new Date().toISOString(),
) {
  const { kind, id = '', values: v = {} } = request
  const w = structuredClone(base.workspace)
  const files = {}
  const tracker = 'JOB-APPLICATIONS.md',
    report = 'APPLICATION-REPORT.md',
    activity = 'ACTIVITY.md'
  const job = base.jobs.find((j) => j.id === id)
  const uid = () => randomUUID()
  let note
  check(v && typeof v === 'object' && typeof id === 'string')
  function appendSteps(meta) {
    const parsed = stepsSchema.safeParse(v.steps)
    check(parsed.success, 'Check the step titles, field labels and answer lengths.')
    const history = [...(meta.formSteps || [])]
    for (const step of parsed.data) {
      if (step.url) {
        check(address(step.url), 'Use a public HTTP or HTTPS page link.')
        const url = new URL(step.url)
        const keys = [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()]
        check(!keys.some(key => /^(?:access_token|refresh_token|id_token|token|api_key|password|sessionid|signature|x-amz-signature)$/i.test(key)), 'Remove private tokens from the page link.')
      }
      check(step.fields.length || step.action?.trim() || step.result?.trim(), 'Record a field, action or result for each step.')
      for (const field of step.fields) {
        check(!field.value || !/\b(password|passcode|otp|one.time (code|password)|cvv|cvc|access token|api key|security code)\b/i.test(field.label + ' ' + (field.type || '')), 'Leave passwords, security codes and credentials blank.')
      }
      history.push({ ...step, recordedAt: at })
    }
    check(JSON.stringify(history).length <= 250000, 'Form history is too large.')
    meta.formSteps = history
  }
  if (kind === 'formSteps') {
    check(job, 'Job not found.')
    const meta = w.meta[id] ??= {}
    appendSteps(meta)
    meta.updatedAt = at
    note = 'Recorded form steps · ' + job.company
  } else if (kind === 'comment') {
    check(job, 'Job not found.')
    const { reference, text } = pick(v, ['reference', 'text'])
    check(reference || text, 'Enter a reference or a comment.')
    check(
      reference.length <= 160 && !/[\r\n]/.test(reference),
      'Use a single reference of up to 160 characters.',
    )
    w.comments ??= []
    w.comments.unshift({
      id: uid(),
      job: id,
      date: day,
      createdAt: at,
      reference,
      text,
    })
    note = 'Added application comment · ' + job.company
  } else if (kind === 'theme') {
    check(['light', 'dark'].includes(v.theme))
    w.theme = v.theme
    note = 'Changed dashboard theme to ' + v.theme
  } else if (kind === 'profile') {
    // A tab opened before a field existed does not send it, so keep what is saved.
    const p = pick({ ...w.profile, ...v }, profileKeys)
    check(safeTitle(p.name), 'Enter a name.')
    for (const k of ['github', 'linkedin', 'portfolio', 'x'])
      check(!p[k] || address(p[k]), 'Check your profile URLs.')
    w.profile = p
    note = 'Updated application profile'
  } else if (kind === 'interview' || kind === 'removeInterview') {
    const index = w.interviews.findIndex((x) => x.id === id)
    check(!id || index >= 0)
    if (kind === 'removeInterview') {
      check(index >= 0)
      const linked = w.interviews[index].job
      if (w.meta[linked]) w.meta[linked].updatedAt = at
      w.interviews.splice(index, 1)
      note = 'Removed interview'
    } else {
      const item = pick(v, [
        'job',
        'when',
        'round',
        'link',
        'contact',
        'notes',
        'feedback',
        'state',
      ])
      const target = base.jobs.find((j) => j.id === item.job)
      check(
        target &&
          safeTitle(item.round) &&
          validDate(item.when.slice(0, 10)) &&
          /T([01]\d|2[0-3]):[0-5]\d$/.test(item.when) &&
          item.when.length === 16,
        'Check the interview details.',
      )
      check(['Scheduled', 'Completed', 'Cancelled'].includes(item.state))
      check(
        !item.link || address(item.link),
        'Use an HTTP or HTTPS meeting link.',
      )
      item.id = id || uid()
      w.meta[item.job] ??= {}
      w.meta[item.job].updatedAt = at
      if (id) w.interviews[index] = item
      else w.interviews.push(item)
      note =
        'Updated interview for ' + target.company + ' · ' + item.when + ' IST'
    }
  } else if (kind === 'document') {
    const doc = pick(v, ['name', 'kind', 'text'])
    check(
      safeTitle(doc.name) && ['Resume', 'Cover letter'].includes(doc.kind),
      'Check document details.',
    )
    doc.date = day
    doc.id = uid()
    if (v.file) {
      check(
        typeof v.file === 'string' && v.file.length <= 2800000,
        'Select a PDF up to 2 MB.',
      )
      const bytes = Buffer.from(v.file, 'base64')
      check(
        bytes.length <= 2097152 && bytes.subarray(0, 5).toString() === '%PDF-',
        'Select a PDF up to 2 MB.',
      )
      files['outputs/' + doc.id + '.pdf'] = bytes
      doc.file = true
    }
    check(doc.text || doc.file, 'Provide text or a PDF.')
    if (v.ai === true) doc.ai = true
    if (v.job) {
      const target = base.jobs.find((j) => j.id === v.job)
      check(target, 'Job not found.')
      doc.job = target.id
      // Link it as the version to use, unless the application was already sent.
      if (target.date === '—') {
        w.meta[target.id] ??= {}
        w.meta[target.id][doc.kind === 'Resume' ? 'resume' : 'letter'] = doc.id
        w.meta[target.id].updatedAt = at
      }
    }
    w.documents.push(doc)
    note = 'Added ' + doc.kind.toLowerCase() + ' version · ' + doc.name
  } else if (kind === 'followup') {
    check(job, 'Job not found.')
    const { date } = pick(v, ['date'])
    if (date) {
      check(
        !job.status.startsWith('Skipped') &&
          ![
            'Ready for your review',
            'Shortlisted for review',
            'Rejected',
            'Hired',
            'Withdrawn',
            'On hold',
          ].includes(job.status),
        'Only an active application can have a follow-up date.',
      )
      check(
        validDate(date) && (job.date === '—' || date >= job.date),
        'Check the follow-up date.',
      )
    }
    let hits = 0
    files[tracker] = read(tracker)
      .split('\n')
      .map((row) => {
        if (!row.includes('(APPLICATION-REPORT.md#' + id + ')')) return row
        const fields = row.split('|')
        check(fields.length === 8, 'Check the tracker entry.')
        hits++
        fields[6] = ' ' + (date || '—') + ' '
        return fields.join('|')
      })
      .join('\n')
    check(hits === 1, 'Check the tracker entry.')
    w.meta[id] ??= {}
    w.meta[id].updatedAt = at
    note = (date ? 'Follow-up ' + date : 'Cleared follow-up') + ' · ' + job.company
  } else if (kind === 'delete' || kind === 'job') {
    check(!id || job, 'The selected job no longer exists.')
    const r = read(report).split(/^## /m)
    const idx = job
      ? r.findIndex(
          (s, n) => n > 0 && s.slice(s.indexOf('\n') + 1).trim() === job.body,
        )
      : -1
    const rows = read(tracker).split('\n')
    const row = job
      ? rows.findIndex((s) => s.includes('(APPLICATION-REPORT.md#' + id + ')'))
      : -1
    if (job) check(idx > 0 && row >= 0, 'Job and report do not match.')
    if (kind === 'delete') {
      check(
        job && v.confirm === job.company,
        'Confirm the company before deleting.',
      )
      rows.splice(row, 1)
      r.splice(idx, 1)
      delete w.meta[id]
      if (w.comments) w.comments = w.comments.filter((c) => c.job !== id)
      w.interviews = w.interviews.filter((x) => x.job !== id)
      w.logs = w.logs.filter((x) => x.job !== id)
      note = 'Deleted ' + job.company + ' · ' + job.role
    } else {
      const j = pick(v, ['company', 'role', 'url', 'date', 'follow', 'status'])
      check(
        safeTitle(j.company) && safeTitle(j.role) && address(j.url),
        'Check company, role and URL. Encode any parentheses or spaces in the URL.',
      )
      check(statuses.includes(j.status))
      const conflict = duplicate(base.jobs, {
        ...j,
        id,
        sourceUrl: v.sourceUrl ?? job?.sourceUrl,
      })
      check(
        !conflict,
        'Already tracked: ' + conflict?.company + ' · ' + conflict?.role,
      )
      if (j.status === 'Applied' && !j.date) {
        j.date = day
        if (!j.follow) j.follow = plus(day, 7)
      }
      check(
        !j.date || (validDate(j.date) && j.date <= day),
        'Apply date must be today or earlier.',
      )
      check(
        !j.follow || (validDate(j.follow) && j.follow >= j.date),
        'Check the follow-up date.',
      )
      if (['Rejected', 'Hired', 'Withdrawn', 'On hold'].includes(j.status))
        j.follow = ''
      if (
        j.status.startsWith('Skipped') ||
        ['Ready for your review', 'Shortlisted for review'].includes(j.status)
      )
        j.date = j.follow = ''
      const key = id || 'job-' + uid()
      const m = pick(v, [
        'location',
        'salary',
        'skills',
        'notes',
        'description',
        'resume',
        'letter',
        'replied',
        'deadline',
      ])
      if (job?.formSteps) m.formSteps = job.formSteps
      if (v.steps !== undefined) appendSteps(m)
      // Older tabs and assistants may not send these, so keep what is saved.
      Object.assign(
        m,
        pick(
          {
            source: v.source ?? job?.source,
            sourceUrl: v.sourceUrl ?? job?.sourceUrl,
          },
          ['source', 'sourceUrl'],
        ),
      )
      check(m.source.length <= 100, 'Use a source name of up to 100 characters.')
      check(!m.sourceUrl || address(m.sourceUrl), 'Check the source link.')
      if(job?.previousResume)m.previousResume=job.previousResume
      check(!m.deadline || validDate(m.deadline))
      for (const [k, type] of [
        ['resume', 'Resume'],
        ['letter', 'Cover letter'],
      ])
        check(
          !m[k] || w.documents.some((d) => d.id === m[k] && d.kind === type),
          'Check linked documents.',
        )
      let appliedTime =
        v.appliedTime ?? (job?.date === j.date ? job?.appliedTime : '') ?? ''
      if (!j.date) appliedTime = ''
      check(
        typeof appliedTime === 'string' &&
          (!appliedTime ||
            /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(appliedTime)),
        'Check the application time.',
      )
      if (appliedTime)
        check(
          Date.parse(j.date + 'T' + appliedTime + '+05:30') <= Date.parse(at),
          'The application time cannot be in the future.',
        )
      recordChange(w, job, { ...j, id: key, appliedTime }, at)
      m.updatedAt = at
      w.meta[key] = appliedTime ? { ...m, appliedTime } : m
      const line = `| ${j.company} | ${j.role} | [Posting](${j.url}) | ${j.date || '—'} | [${j.status}](APPLICATION-REPORT.md#${key}) | ${j.follow || '—'} |`
      note =
        (job ? 'Updated ' : 'Added ') +
        j.company +
        ' · ' +
        j.role +
        ' · ' +
        j.status
      if (job) {
        rows[row] = line
        const title = r[idx].split('\n')[0]
        const body = job.body.replace(
          /\[.*?\]\(https?:\/\/[^\n]+?\)/,
          () => `[${j.role}](${j.url})`,
        )
        r[idx] =
          title +
          '\n\n' +
          body +
          '\n\n- ' +
          day +
          ' ' +
          indiaTime(at) +
          ' · ' +
          note +
          '\n\n'
      } else {
        const last = rows.findLastIndex((l) => l.startsWith('|'))
        rows.splice(last + 1, 0, line)
        r.push(
          key +
            '\n\n[' +
            j.role +
            '](' +
            j.url +
            ') · ' +
            j.company +
            '\n\n' +
            day +
            ' ' +
            indiaTime(at) +
            ' · ' +
            j.status +
            '\n\n',
        )
      }
      const block = r[job ? idx : r.length - 1]
      const details = [
        ['Description', m.description],
        ['Notes', m.notes],
      ]
        .filter(([, s]) => s)
        .map(([k, s]) => '**' + k + '**\n\n> ' + s.replaceAll('\n', '\n> '))
        .join('\n\n')
      r[job ? idx : r.length - 1] =
        block
          .replace(/<!-- details -->[\s\S]*?<!-- end details -->/g, '')
          .trimEnd() +
        (details
          ? '\n\n<!-- details -->\n' +
            details.replaceAll('<!--', '&lt;!--') +
            '\n<!-- end details -->'
          : '') +
        '\n\n'
    }
    files[tracker] = rows.join('\n')
    files[report] = r.join('## ').trimEnd() + '\n'
  } else throw new Invalid('Unsupported action.')
  const title = '## ' + day
  const log = read(activity)
  const entry = '- ' + indiaTime(at) + ' · ' + label(note)
  files[activity] = log.includes(title)
    ? log.replace(title, () => title + '\n' + entry)
    : log.replace('# Activity', () => '# Activity\n\n' + title + '\n' + entry)
  files['workspace.json'] = JSON.stringify(w, null, 2) + '\n'
  return { files, note: label(note) }
}
