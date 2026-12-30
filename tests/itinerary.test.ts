import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directions, familyText, orderedStops } from '../lib/itinerary'
import { generic, initial } from '../lib/model'

test('maps encode public labels and keep the starting point optional', () => {
  const map = new URL(directions('A & B', 'Gaya Junction'))
  assert.equal(map.origin, 'https://www.google.com')
  assert.equal(map.searchParams.get('destination'), 'A & B, Bihar, India')
  assert.ok(!new URL(directions('Gaya')).searchParams.has('origin'))
})
test('family itinerary is chronological, bilingual and excludes private fields', () => {
  const first = {
    ...initial,
    city: 'bodh' as const,
    items: [generic('guide')],
    start: '2030-04-01',
    end: '2030-04-02',
    key: 'private-key',
    contact: 'should not be shown',
  }
  const last = { ...initial, items: [generic('ride')], start: '2030-04-02', end: '2030-04-03' }
  const plans = [last, first, initial]
  assert.deepEqual(orderedStops(plans), [first, last])
  assert.ok(familyText(plans, 1).includes('गाइड'))
  assert.ok(familyText(plans, 0).includes('Rides'))
  assert.doesNotMatch(familyText(plans, 0), /private-key|should not be shown/)
})
