import test from 'node:test'
import assert from 'node:assert/strict'
import { mutate, Invalid } from '../mutate.js'
import { newUser } from '../store.js'
import { data } from '../data.js'

const job = {
  company: 'Sample',
  role: 'Tester',
  url: 'https://example.org/job',
  notes: 'Legacy note',
  status: 'Ready for your review',
}
const start = {
  title: 'Discovery',
  action: 'Search remote QA → Careers → Apply',
  url: job.url,
  fields: [],
}
function setup() {
  const { files } = newUser('tester', 'x')
  const read = (key) => files[key]
  const current = () => data(read)
  function save(kind, values, id) {
    Object.assign(
      files,
      mutate(
        read,
        current(),
        { kind, id, values },
        '2026-12-26',
        '2026-12-26T10:11:12.000Z',
      ).files,
    )
    return current().jobs[0]
  }
  return { save, id: save('job', { ...job, steps: [start] }).id }
}
test('preserves repeated questions, exact answers, blanks and page order across edits', () => {
  const { save, id } = setup()
  const fields = [
    { label: 'Why?', value: '  A\n## <tag>  ' },
    { label: 'Why?', value: '' },
    { label: 'CV', type: 'File', value: 'cv.pdf' },
  ]
  const saved = save(
    'formSteps',
    {
      steps: [
        { title: 'Screening', fields },
        { title: 'Review', fields: [], result: 'Waiting for approval' },
      ],
    },
    id,
  )
  assert.equal(saved.status, job.status)
  assert.equal(saved.notes, job.notes)
  assert.deepEqual(
    saved.formSteps.map((x) => x.title),
    ['Discovery', 'Screening', 'Review'],
  )
  assert.deepEqual(saved.formSteps[1].fields, fields)
  assert.equal(saved.formSteps[0].recordedAt, '2026-12-26T10:11:12.000Z')
  assert.deepEqual(
    save('job', { ...job, notes: 'Edited' }, id).formSteps,
    saved.formSteps,
  )
  assert.equal(save('delete', { confirm: job.company }, id), undefined)
})
test('invalid and sensitive steps fail without partially appending', () => {
  const { save, id } = setup()
  assert.throws(
    () =>
      save(
        'formSteps',
        {
          steps: [
            { ...start, url: 'https://example.org/#access_token=private' },
          ],
        },
        id,
      ),
    Invalid,
  )
  for (const invalid of [
    { url: 'javascript:alert(1)' },
    { url: 'https://me:pw@example.org' },
    { fields: [{ label: 'OTP', value: '1234' }] },
    { fields: [{ label: 'Q', value: 123 }] },
    { title: '' },
    { action: '' },
  ]) {
    assert.throws(
      () => save('formSteps', { steps: [start, { ...start, ...invalid }] }, id),
      Invalid,
    )
  }
  assert.throws(() => save('formSteps', { steps: [start] }, 'missing'), Invalid)
  assert.equal(save('job', job, id).formSteps.length, 1)
})
