import { createHash } from 'node:crypto'
const hash = (x) => createHash('sha256').update(x).digest()
export function data(text) {
  const workspace = JSON.parse(text('workspace.json'))
  const report = text('APPLICATION-REPORT.md'),
    review = text('RESUME-REVIEW.md'),
    activity = text('ACTIVITY.md')
  const sections = Object.fromEntries(
    report
      .split(/^## /m)
      .slice(1)
      .map((block) => {
        const [name, ...body] = block.split('\n')
        return [
          name
            .trim()
            .toLowerCase()
            .replace(/[^\p{L}\p{N} -]/gu, '')
            .replace(/ +/g, '-'),
          body.join('\n').trim(),
        ]
      }),
  )
  const jobs = text('JOB-APPLICATIONS.md')
    .split('\n')
    .filter((x) => x.startsWith('|') && x.includes(']('))
    .map((row) => {
      const [company, role, link, date, state, follow] = row
        .split('|')
        .slice(1, -1)
        .map((x) => x.trim())
      const url = link.match(/\((https?:\/\/[^ ]+)\)/)?.[1]
      const [, status, id] =
        state.match(/^\[(.+?)\]\(APPLICATION-REPORT.md#(.+)\)$/) || []
      if (!url || !id || !sections[id])
        throw Error('Check tracker link for ' + company)
      return {
        ...workspace.meta[id],
        company,
        role,
        url,
        date,
        status,
        id,
        follow,
        body: sections[id],
      }
    })
  const payload = { jobs, report, review, activity, workspace }
  const journey = text('outputs/README.md')
  if (journey) payload.journey = journey
  return { ...payload, version: hash(JSON.stringify(payload)).toString('hex') }
}
