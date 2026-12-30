import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, generic } from '../lib/model'
import { visitFor, homeServices, planForCards } from '../lib/visit'

test('Combine purposes in service order without duplicate cards', () => {
  assert.deepEqual(visitFor('gaya', ['tourism', 'pinddaan', 'tourism', 'local']).cards, [
    'stay',
    'panda',
    'ride',
    'meal',
    'kit',
    'guide',
  ])
  assert.deepEqual(visitFor('gaya', ['tourism']).cards, ['stay', 'ride', 'meal', 'guide'])
  assert.deepEqual(visitFor('gaya', ['pinddaan']).cards, ['stay', 'panda', 'ride', 'meal', 'kit'])
  assert.deepEqual(visitFor('gaya', ['local']).cards, ['ride'])
  assert.equal(homeServices('gaya', visitFor('gaya', ['local']))[0], 'ride')
})
test('Respect individual service overrides and destination', () => {
  assert.deepEqual(visitFor('gaya', ['pinddaan'], ['panda', 'meal']), {
    reasons: ['pinddaan'],
    cards: ['panda', 'meal'],
  })
  assert.deepEqual(visitFor('bodh', ['pinddaan', 'temples'], ['kit', 'panda', 'stay', 'ride']), {
    reasons: ['temples'],
    cards: ['stay', 'ride'],
  })
  assert.deepEqual(visitFor('bodh', [], ['meal']).cards, ['meal'])
  assert.deepEqual(visitFor('gaya', []).cards, [])
})
test('Leaving out accommodation clears only the draft dates and excluded items', () => {
  const cart = {
    ...initial,
    start: '2027-03-01',
    end: '2027-03-02',
    items: [generic('stay'), generic('ride')],
  }
  assert.deepEqual(planForCards(cart, ['ride'], []), { ...initial, items: [generic('ride')] })
  assert.equal(cart.items.length, 2)
  assert.equal(cart.start, '2027-03-01')
})
