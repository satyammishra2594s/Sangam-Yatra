import test from 'node:test'
import assert from 'node:assert/strict'
import {
  allowed,
  initial,
  estimate,
  options,
  units,
  nights,
  offerItem,
  match,
  generic,
  type Offer,
} from '../lib/model'

const room: Offer = {
  id: 'one',
  name: 'Fictional room',
  category: 'stay',
  city: 'gaya',
  capacity: 2,
  price: 600,
  unit: 'night',
  active: true,
  info: '',
  parts: [],
  image: '',
  location: '',
  individual: 0,
}
const p = {
  ...initial,
  adults: 2,
  children: 1,
  start: '2030-01-30',
  end: '2030-02-02',
  items: [offerItem(room)],
}

test('estimates count rooms, nights, passengers, vehicle capacity and repetitions', () => {
  assert.equal(nights(p), 3)
  assert.deepEqual(estimate(p, [room]), { total: 3600, lines: [3600], complete: true })
  assert.equal(units({ ...room, unit: 'vehicle' }, p, 2), 4)
  assert.equal(units({ ...room, unit: 'bed' }, p, 1), 9)
  assert.equal(units({ ...room, unit: 'person' }, p, 2), 6)
  assert.equal(units(room, { ...p, end: p.start }, 1), 2)
})
test('never treats a quote, removed service or unknown distance as a complete price', () => {
  assert.equal(estimate({ ...p, items: [...p.items, generic('ride')] }, [room]).complete, false)
  for (const o of [
    { ...room, active: false },
    { ...room, unit: 'km' as const },
    { ...room, city: 'bodh' as const },
  ]) {
    assert.deepEqual(estimate(p, [o]), { total: 0, lines: [0], complete: false })
  }
})
test('suggests full-group prices closest to a flexible budget', () => {
  const all = [
    { ...room, id: 'foreign', price: 1, city: 'bodh' as const },
    room,
    { ...room, id: 'two', price: 850, capacity: 3 },
  ]
  const plan = { ...p, items: [generic('stay')] }
  assert.equal(match({ ...plan, budget: 2550 }, all)[0].id, 'two')
  assert.equal(match({ ...plan, budget: 2549 }, all)[0].id, 'two')
  assert.ok(options('bodh', 0).every((o) => !o.parts.includes('panda')))
})
test('reservation and completion require explicit independent stages', () => {
  assert.equal(allowed('requested', 'confirmed'), false)
  assert.equal(allowed('quoted', 'confirmed'), false)
  assert.equal(allowed('accepted', 'confirmed'), true)
  assert.equal(allowed('confirmed', 'completed'), true)
  assert.equal(allowed('cancelled', 'quoted'), false)
})
test('keeps selected offers and item counts when matching the remaining budget', () => {
  const ride: Offer = { ...room, category: 'ride', id: 'ride', unit: 'unit', price: 150 }
  const trip = { ...p, budget: 3800, items: [offerItem(room), { ...generic('ride'), qty: 2 }] }
  assert.deepEqual(match(trip, [room, ride])[0], trip.items[0])
  assert.equal(match(trip, [room, ride])[1].id, 'ride')
  assert.equal(match({ ...trip, budget: 3900 }, [room, ride])[1].qty, 2)
  assert.equal(match({ ...trip, budget: 3900 }, [room, ride])[1].id, 'ride')
})

import { near, usualRoute, ridePrice, km } from '../lib/travel'
import { sampleOffers } from '../lib/demo'
test('the combination nearest the target can straddle it, with lower prices winning ties', () => {
  const offers = [
    room,
    { ...room, id: 'roomB', price: 760 },
    { ...room, id: 'ride1', category: 'ride' as const, price: 120, unit: 'vehicle' as const },
    { ...room, id: 'ride2', category: 'ride' as const, price: 230, unit: 'vehicle' as const },
  ]
  const plan = { ...initial, items: [generic('stay'), generic('ride')] }
  for (const [budget, total] of [
    [840, 830],
    [875, 880],
    [855, 830],
    [250, 720],
    [0, 720],
  ]) {
    const items = match({ ...plan, budget }, offers)
    assert.equal(estimate({ ...plan, items }, offers).total, total)
  }
})
test('menus use hotel coordinates, servings and rooms are independent of head count', () => {
  const hotel = sampleOffers.find(
    (o) => o.city === 'gaya' && o.category === 'stay' && o.restaurant,
  )!
  const dish = near(sampleOffers, 'gaya', hotel.point!)[0]
  assert.equal(dish.metres, 0)
  assert.equal(dish.o.hotelId, hotel.id)
  const stay = { ...offerItem(hotel), choice: { rooms: 3 } }
  const meal = { ...offerItem(dish.o), choice: { plates: 1 } }
  assert.deepEqual(estimate({ ...p, items: [stay, meal] }, sampleOffers).lines, [
    9 * hotel.price,
    dish.o.price,
  ])
  const auto = sampleOffers.find((o) => o.vehicle === 'auto')!
  const route = usualRoute('gaya')
  assert.ok(km(route) > 1)
  assert.equal(ridePrice(auto, route, 5), 2 * ridePrice(auto, route, 1))
  assert.ok(ridePrice(auto, { ...route, returnTrip: true }, 1) > ridePrice(auto, route, 1))
})
