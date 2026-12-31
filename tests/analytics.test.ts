import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, generic, type AdminTrip } from '../lib/model'
import { day, previous, report, snapshot, type Filter } from '../lib/insights'
import { csv, parseHistory, forecast, merge, header } from '../lib/tourism'
import { account } from '../lib/telemetry'
import type { RecordTrip } from '../lib/store'
import { translated } from '../app/i18n'
const f: Filter = {
  city: 'all',
  purpose: 'all',
  service: 'all',
  start: '2026-06-01',
  end: '2026-06-30',
  interval: 'month',
}
const plan = { ...initial, items: [generic('meal'), generic('stay')] }
const now = Date.parse('2026-06-16T00:00Z')
const visit = {
  id: 'one',
  device: 'one',
  at: now,
  last: now,
  country: 'IN',
  town: 'Gaya',
  journeys: [
    {
      city: 'gaya' as const,
      purposes: ['tourism' as const, 'pinddaan' as const],
      services: ['meal' as const],
      cart: true,
      planning: true,
      seen: now,
    },
  ],
}
const trip = (): AdminTrip => ({
  plan,
  at: new Date(now).toISOString(),
  id: 'test',
  version: 1,
  guest: 'Guest',
  traveller: '',
  contact: '',
  notes: [],
  status: 'completed',
  ref: 'test',
  amount: 800,
  received: 0,
  providerCost: 0,
  refund: 0,
  expenses: 0,
  terms: '',
  insights: { lines: snapshot(plan, []), session: 'one', purposes: ['tourism', 'pinddaan'] },
})
test('India date boundaries, previous period and demo exclusions', () => {
  assert.equal(day('2026-05-31T18:30:00Z'), f.start)
  assert.equal(previous(f).start, '2026-05-02')
  const r = report(
    [{ ...trip(), demoReceipt: { method: 'UPI', reference: 'x', at: '' } }],
    [],
    [],
    f,
    now,
  )
  assert.equal(r.stats.bookings, 0)
  assert.equal(r.stats.gross, null)
  assert.equal(r.stats.revenue, null)
  assert.equal(r.stats.conversion, null)
})
test('deduplicated sessions, overlapping purposes and expired carts', () => {
  const r = report(
    [trip(), trip()],
    [
      visit,
      visit,
      { ...visit, id: 'old', at: now - 50 * 86400000 },
      {
        ...visit,
        id: 'two',
        device: 'two',
        country: 'TH',
        last: now - 1800001,
        at: now - 1800001,
        journeys: [{ ...visit.journeys[0], seen: now - 1800001 }],
      },
    ],
    [],
    f,
    now,
  )
  assert.equal(r.stats.visits, 2)
  assert.equal(r.stats.unique, 2)
  assert.equal(r.stats.returning, 1)
  assert.equal(r.stats.international, 1)
  assert.equal(r.active, 1)
  assert.equal(r.stats.abandoned, 1)
  assert.equal(r.stats.incomplete, 1)
  assert.equal(r.stats.gross, 800)
  assert.equal(r.stats.conversion, 50)
  assert.equal(r.purposes[0].bookings, 1)
  assert.equal(r.purposes[1].bookings, 1)
  assert.equal(report([trip()], [visit], [], { ...f, city: 'bodh' }, now).stats.visits, 0)
  assert.equal(report([trip()], [visit], [], { ...f, service: 'ride' }, now).stats.requests, 0)
})
test('account deltas and provider allocation reconcile with receipts without doubling commissions', () => {
  const r = { ...trip(), tokenHash: 'private' } as RecordTrip & AdminTrip
  const stats = {
    received: 800,
    providerCost: 600,
    expenses: 20,
    commission: 150,
    refund: 50,
    lines: [
      {
        provider: 'Meal',
        paid: 240,
        cost: 200,
        refund: 0,
        response: 'accepted',
        complaints: 0,
        rating: 4,
      },
      { provider: 'Lodge', paid: 560, cost: 400, refund: 50 },
    ],
  }
  assert.throws(() => account(r, { ...stats, received: 799 }, r.at))
  account(r, stats, r.at)
  account(r, stats, r.at)
  assert.equal(r.insights?.entries?.length, 1)
  const result = report([r], [], [], f, now)
  assert.equal(result.stats.net, 130)
  assert.equal(result.stats.revenue, 150)
  assert.equal(result.stats.commissions, 150)
  assert.equal(result.partners.find((p) => p.provider === 'Meal')?.acceptance, 100)
  assert.equal(result.services.find((s) => s.service === 'Meals')?.allocatedRevenue, 40)
  account(r, { ...stats, expenses: 30 }, '2026-07-01T12:00:00Z')
  assert.equal(report([r], [], [], f, now).stats.net, 130)
  assert.equal(
    report([r], [], [], { ...f, start: '2026-07-01', end: '2026-07-31' }, now).stats.net,
    -10,
  )
})
test('history import preserves unknown values, rejects invalid and overlapping rows and isolates festival visits', () => {
  const source = 'Official table'
  const parse = (s: string) => parseHistory(header + '\n' + s, source, '2026-12-31')
  const history = parse(
    '2025-01,Gaya,140,20\n2026-01,Gaya,100,\n2026-09,Pitrapaksha Mela Gaya,200,0',
  )
  assert.equal(merge(history, history).length, 3)
  assert.deepEqual(forecast(history, '2026-12-31'), [
    {
      destination: 'gaya',
      month: '2027-01',
      domestic: 120,
      international: null,
      source: 'Same-month average',
    },
  ])
  assert.throws(() => parse('2026-02,Gaya,1,2\n2026-02,gaya,2,3'))
  assert.throws(() => parse('2027-01,Gaya,1,0'))
  assert.throws(() => parse('2026-01,Bodh Gaya,-5,0'))
  assert.throws(() => parse('2026-01,Gaya,,'))
  assert.equal(csv([['=cmd()', -3, 'a"b']]), '"\'=cmd()","-3","a""b"')
})
test('Thai and Simplified Chinese main booking controls and English fallback', () => {
  assert.equal(translated('th')('Plan my Yatra', ''), 'วางแผนเดินทาง')
  assert.equal(translated('zh')('Temple visits', ''), '参访寺院')
  assert.equal(translated('zh')('2 people', ''), '2 人')
  assert.equal(translated('th')('Local name', ''), 'Local name')
  assert.equal(translated('hi')('Cart', 'कार्ट'), 'कार्ट')
})

test('returning contacts are distinct booking numbers and never shown in reports', () => {
  const t = { ...trip(), contact: '+12025550000' }
  const r = report(
    [t, { ...t, id: 'previous', at: '2026-05-01T00:00Z' }, { ...t, id: 'again' }],
    [visit],
    [],
    f,
    now,
  )
  assert.equal(r.stats.contacts, 1)
  assert.equal(r.stats.returningContacts, 1)
  assert.equal(r.countries[0].linkedContacts, 1)
  assert.ok(!JSON.stringify(r).includes(t.contact))
})
test('promotion savings use the booked quantity and remain separate from actual revenue', () => {
  const t = trip()
  const id = 'offer'
  t.plan = { ...plan, items: [{ id, category: 'package', qty: 2, name: 'Combo' }] }
  t.insights = {
    lines: snapshot(t.plan, [
      {
        id,
        category: 'package',
        name: 'Combo',
        price: 400,
        individual: 450,
        unit: 'unit',
        capacity: 2,
        parts: ['stay', 'meal'],
        info: '',
        active: true,
        city: 'gaya',
        image: '',
        location: '',
      },
    ]),
  }
  const r = report([t], [], [], f, now)
  assert.equal(r.deals[0].listedSavings, 100)
  assert.equal(r.stats.revenue, null)
})
