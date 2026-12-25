import test from 'node:test'
import assert from 'node:assert/strict'
import { mutate, Invalid } from '../mutate.js'
import { newUser } from '../store.js'
import { data } from '../data.js'
import { captured } from '../src/capture.js'

const job = {
  company: 'Acme',
  role: 'Tester',
  url: 'https://apply.example.com/42',
  status: 'Shortlisted for review',
}
const from = {
  source: 'LinkedIn',
  sourceUrl: 'https://www.linkedin.com/jobs/view/42/',
}
function workspace() {
  const user = newUser('sample', 'x')
  const read = (p) => user.files[p]
  return {
    jobs: () => data(read).jobs,
    save(values, id) {
      const out = mutate(
        read,
        data(read),
        { kind: 'job', id, values },
        '2026-12-26',
      )
      Object.assign(user.files, out.files)
    },
  }
}

test('a job keeps its apply link and where it was found', () => {
  const w = workspace()
  w.save({ ...job, ...from })
  const [saved] = w.jobs()
  assert.equal(saved.url, job.url)
  assert.equal(saved.source, from.source)
  assert.equal(saved.sourceUrl, from.sourceUrl)

  w.save({ ...job, salary: '10' }, saved.id)
  assert.equal(w.jobs()[0].sourceUrl, from.sourceUrl)
  w.save({ ...job, source: '', sourceUrl: '' }, saved.id)
  assert.equal(w.jobs()[0].source, '')
  assert.throws(
    () => w.save({ ...job, sourceUrl: 'javascript:alert(1)' }, saved.id),
    Invalid,
  )
})

test('the source link also counts as a duplicate', () => {
  const w = workspace()
  w.save({ ...job, ...from })
  assert.throws(
    () => w.save({ ...job, role: 'Other title', url: from.sourceUrl }),
    /Already tracked/,
  )
  w.save({
    ...job,
    company: 'Other',
    url: 'https://apply.example.com/43',
    ...from,
  })
  assert.equal(w.jobs().length, 2)
})

test('a prefilled link can carry the source', () => {
  const hash = (v) => '#add=' + encodeURIComponent(JSON.stringify(v))
  const found = captured(hash({ url: job.url, ...from }))
  assert.equal(found.source, 'LinkedIn')
  assert.equal(found.sourceUrl, from.sourceUrl)
  assert.equal(
    captured(hash({ url: job.url, sourceUrl: 'javascript:alert(1)' })),
    null,
  )
})
