import test from 'node:test'
import assert from 'node:assert/strict'
import { initial, offerItem, generic, type Trip } from '../lib/model'
import { mealStops, mealMap, canGuide } from '../lib/meals'
import { sampleOffers } from '../lib/demo'
const meal = sampleOffers.find((o) => o.name === 'Dal khichdi' && o.city === 'gaya')!
const item = { ...offerItem(meal), choice: { time: '13:15', dining: 'pickup' as const } }
const plan = { ...initial, items: [item] }
test('A meal at a hotel uses its own kitchen, hotel and map pin', () => {
  const [stop] = mealStops(plan, sampleOffers)
  assert.equal(stop.place, 'Courtyard Kitchen · Courtyard Guest House')
  assert.equal(stop.when, '13:15')
  assert.equal(stop.point?.lat, 24.7781)
  const map = new URL(mealMap(stop, 'gaya', 'walking')!)
  assert.equal(map.searchParams.get('destination'), '24.7781,85.0035')
  assert.equal(map.searchParams.get('travelmode'), 'walking')
  assert.ok(!map.searchParams.has('origin'))
  assert.ok(!mealMap(mealStops({ ...plan, items: [generic('meal')] }, [])[0], 'gaya', 'driving'))
  assert.ok(mealMap({ ...stop, point: undefined }, 'bodh', 'driving')?.includes('Bodh+Gaya'))
})
test('Only confirmed off-site meals can direct a visitor to travel', () => {
  const [stop] = mealStops(plan, sampleOffers)
  const trip = { status: 'confirmed' } as Trip
  assert.equal(canGuide(item, stop, trip), true)
  assert.equal(canGuide({ ...item, choice: { dining: 'room' } }, stop, trip), false)
  for (const status of ['requested', 'quoted', 'accepted', 'completed', 'cancelled'] as const)
    assert.equal(canGuide(item, stop, { ...trip, status }), false)
})
