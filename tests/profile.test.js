import test from 'node:test'
import assert from 'node:assert/strict'
import { mutate, Invalid } from '../mutate.js'
import { newUser } from '../store.js'
import { data } from '../data.js'

const change = (user, values) => {
  const read = (p) => user.files[p]
  return mutate(read, data(read), { kind: 'profile', values }, '2026-12-26')
}
const profile = (out) =>
  JSON.parse((out.files ?? out)['workspace.json']).profile

test('profiles made before the new fields can save them', () => {
  const user = newUser('sample', 'x')
  const w = JSON.parse(user.files['workspace.json'])
  for (const k of ['gender', 'nationality', 'visa', 'authorized', 'sponsorship', 'x'])
    delete w.profile[k]
  user.files['workspace.json'] = JSON.stringify(w)
  const added = {
    gender: 'Female',
    nationality: 'Nepali',
    visa: 'Student visa',
    authorized: 'No',
    sponsorship: 'Yes',
    x: 'https://x.com/sample',
  }
  const saved = profile(change(user, { name: 'Sample', ...added }))
  for (const [k, v] of Object.entries(added)) assert.equal(saved[k], v)

  // An old open tab leaves the new fields out; they must not be erased.
  w.profile = saved
  user.files['workspace.json'] = JSON.stringify(w)
  const kept = profile(change(user, { name: 'Sample', city: 'Pune' }))
  assert.equal(kept.visa, 'Student visa')
  assert.equal(kept.city, 'Pune')
  assert.equal(profile(change(user, { name: 'Sample', visa: '' })).visa, '')
  assert.throws(() => change(user, { x: 'javascript:alert(1)' }), Invalid)
})
