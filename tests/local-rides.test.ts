import { test } from 'node:test'
import assert from 'node:assert/strict'
import { googlePoint, googleRoute, shortMapUrl, coordinates } from '../lib/google-maps'
import { resolveMapShare } from '../lib/map-share'
import { usualRoute, validRoute } from '../lib/travel'
import { demoPlan, priced, sampleOffers } from '../lib/demo'
import { generic, offerItem, hasStay } from '../lib/model'
import { familyText } from '../lib/itinerary'

test('shared place coordinates win over the map centre and invalid links never produce a pin', () => {
  const pin = { lat: 24.79043, lng: 85.0037 }
  for (const value of [
    '24.79043, 85.0037',
    'https://maps.google.com/?q=24.79043%2C85.0037',
    'https://www.google.co.in/maps/search/?api=1&query=24.79043%2C+85.0037',
    'Shared place https://www.google.com/maps/place/Market/@24.69,84.37,9z/data=!3m1!3d24.79043!4d85.0037!16s999',
    'https://www.google.com/maps/place/24.79043,+85.0037/',
  ])
    assert.deepEqual(googlePoint(value), pin)
  for (const value of [
    'https://www.google.com/maps/@24.788,85.004,13z',
    '999,85',
    '24,-195',
    'Temple Rd',
    'https://example.org/maps?q=24,85',
    'https://www.google.com/maps/dir/Home/Office/data=!3d24.8!4d85.1',
  ])
    assert.equal(googlePoint(value), undefined)
})
test('shared short links resolve on fixed hosts only and the destination is never fetched', async (t) => {
  const visited: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    visited.push(url)
    assert.equal(opts.redirect, 'manual')
    return new Response(null, {
      status: 302,
      headers: { location: 'https://maps.google.com/?q=24.8,85' },
    })
  })
  assert.equal(shortMapUrl('https://maps.app.goo.gl.invalid/ABCD'), undefined)
  assert.equal(await resolveMapShare('https://example.org/ABCD'), undefined)
  assert.deepEqual(await resolveMapShare('https://maps.app.goo.gl/ABCD?g_st=abc'), {
    lat: 24.8,
    lng: 85,
  })
  assert.deepEqual(visited, ['https://maps.app.goo.gl/ABCD'])
})
test('both stops are editable and round trips go back to the same pickup', () => {
  const r = usualRoute('gaya')
  assert.ok(validRoute(r))
  assert.ok(!validRoute({ ...r, to: r.from }))
  assert.ok(!validRoute({ ...r, to: { name: 'Outside range', point: { lat: 0, lng: 0 } } }))
  const url = new URL(googleRoute({ ...r, returnTrip: true }))
  assert.equal(url.searchParams.get('origin'), coordinates(r.from.point))
  assert.equal(url.searchParams.get('destination'), coordinates(r.from.point))
  assert.equal(url.searchParams.get('waypoints'), coordinates(r.to.point))
})
test('legacy dates disappear from non-stay plans, receipts and sharing while bundles keep stay dates', () => {
  for (const category of ['ride', 'panda', 'meal', 'guide', 'kit'] as const) {
    const old = { ...demoPlan('gaya'), items: [generic(category)] }
    assert.equal(priced(old).start, '')
    assert.equal(priced(old).end, '')
    assert.ok(!familyText([old], 0).includes(old.start))
    assert.doesNotMatch(familyText([old], 1), /तिथि/)
  }
  const bundle = sampleOffers.find((o) => o.city === 'gaya' && o.category === 'package')!
  const plan = { ...demoPlan('gaya'), items: [offerItem(bundle)] }
  assert.ok(hasStay(plan))
  assert.equal(priced(plan).start, plan.start)
  const noHotel = { ...bundle, parts: ['meal' as const, 'ride' as const] }
  assert.equal(hasStay({ ...plan, items: [offerItem(noHotel)] }), false)
})
