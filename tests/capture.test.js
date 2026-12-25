import test from 'node:test'
import assert from 'node:assert/strict'
import { captured } from '../src/capture.js'
const hash = (v) => '#add=' + encodeURIComponent(JSON.stringify(v))
test('a saved page becomes safe form values', () => {
  assert.deepEqual(
    captured(
      hash({
        url: 'https://jobs.example.com/1',
        title: 'Ignored',
        role: 'Dev | [Remote]',
        company: 'A &amp; B',
        location: 'Pune',
        text: '&lt;p&gt;One&lt;/p&gt;<b>Two</b>',
      }),
    ),
    {
      url: 'https://jobs.example.com/1',
      role: 'Dev Remote',
      company: 'A & B',
      location: 'Pune',
      description: 'One\nTwo',
    },
  )
  const linked = captured(
    hash({
      url: 'https://www.linkedin.com/jobs/view/tester-at-acme-42/?trk=x',
      title: '(3) Tester | Acme | LinkedIn',
    }),
  )
  assert.equal(linked.url, 'https://www.linkedin.com/jobs/view/42/')
  assert.equal(linked.role + '/' + linked.company, 'Tester/Acme')
  for (const bad of [
    hash({ url: 'javascript:alert(1)' }),
    hash(null),
    '#add=%',
    '#settings',
  ])
    assert.equal(captured(bad), null)
})
