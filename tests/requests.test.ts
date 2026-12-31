import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { NextRequest } from 'next/server'
import { generic, initial } from '../lib/model'

test('owner and pilgrim data, permissions and booking workflow', async (t) => {
  // The store module reads its isolated working directory at import time.
  const cwd = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), 'yatra-test-'))
  process.chdir(dir)
  t.after(() => {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  })
  const password = randomUUID(),
    username = randomUUID()
  for (const k of [
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'VERCEL',
    'SY_SUPPORT_PHONE',
  ])
    delete process.env[k]
  process.env.SY_TEST_STORE = 'fictional-only'
  delete process.env.VERCEL_ENV
  const { POST } = await import('../app/api/yatra/route')
  let cookie = ''
  async function call(
    action: string,
    body: object = {},
    owner = false,
    expected = 200,
    origin = 'https://example.test',
  ) {
    const res = await POST(
      new NextRequest('https://example.test/api/yatra', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          origin,
          'x-real-ip': action === 'rotate' ? '192.0.2.45' : '192.0.2.11',
          host: 'example.test',
          cookie: owner ? cookie : '',
        },
        body: JSON.stringify({ action, ...body }),
      }),
    )
    assert.equal(res.status, expected, action + ' returned ' + res.status)
    if (action === 'login' && res.ok) {
      const header = res.headers.get('set-cookie')!
      assert.match(header, /HttpOnly/i)
      assert.match(header, /SameSite=strict/i)
      cookie = header.split(';')[0]
    }
    return res.json()
  }
  await t.test('owner setup is private and single-use', async () => {
    const s = await call('status')
    assert.deepEqual(s, { admin: false, configured: true, active: false })
    assert.equal((await call('config')).connected, false)
    await call('activate', { activation: randomUUID(), username, password }, false, 401)
    const file = () => readFileSync(join(dir, '.local-data/test.json'), 'utf8')
    const { activation } = JSON.parse(file())[0].payload
    assert.ok(activation.length > 40)
    await call('activate', { activation, username, password })
    assert.equal((await call('status')).active, true)
    for (const key of [activation, password, username]) assert.ok(!file().includes(key))
    await call('activate', { activation, username, password }, false, 401)
  })
  await t.test('denies anonymous access and cross-origin changes', async () => {
    for (const action of [
      'dashboard',
      'analytics',
      'tourismImport',
      'manage',
      'costs',
      'updateCatalog',
      'rotate',
      'reviewApplication',
    ])
      await call(action, { owner: true }, false, 401)
    await call('login', { username, password }, false, 403, 'https://other.test')
    await call('login', { username: randomUUID(), password }, false, 401)
    await call('login', { username, password: 'wrong' }, false, 401)
    await call('login', { username, password })
    assert.equal((await call('status', {}, true)).admin, true)
  })
  const data = {
    plan: { ...initial, start: '2099-01-01', end: '2099-01-02', items: [generic('stay')] },
    guest: 'Fictional guest',
    traveller: '',
    contact: '+12025550111',
    message: 'Early arrival',
  }
  await t.test('hides drafts and private applications and prevents stale updates', async () => {
    const { config } = await call('dashboard', {}, true)
    assert.equal(config.phone, '')
    const item = {
      name: 'Fictional stay',
      price: 500,
      capacity: 2,
      active: false,
      category: 'stay',
      id: randomUUID(),
      unit: 'night',
      info: 'Test',
      image: '',
      location: '',
      parts: [],
      individual: 0,
      city: 'gaya',
    }
    const change = { config: { ...config, offers: [item], paused: true } }
    await call('updateCatalog', change, true)
    await call('updateCatalog', change, true, 409)
    assert.deepEqual((await call('config')).offers, [])
    await call('submit', data, false, 409)
    await call('apply', {
      city: 'gaya',
      name: 'Test partner',
      contact: data.contact,
      details: 'Test service',
    })
    const { apps } = await call('dashboard', {}, true)
    await call('reviewApplication', { id: apps[0].id, version: 1, decision: 'shortlisted' }, true)
    await call('updateCatalog', { config: { ...config, revision: 1, applications: false } }, true)
    await call('apply', {}, false, 409)
  })
  await t.test(
    'dates are required only for accommodation and checked against actual package contents',
    async () => {
      const send = (plan: object, status = 200) =>
        call('submit', { ...data, plan, owner: true }, true, status)
      const basic = { ...initial, start: undefined, end: undefined }
      await send({ ...basic, items: [generic('stay')] }, 400)
      await send({ ...data.plan, end: '2098-01-01' }, 400)
      const bare = await send({
        ...basic,
        items: [generic('ride'), generic('meal'), generic('panda')],
      })
      assert.equal(bare.trip.plan.start, '')
      const historical = await send({
        ...data.plan,
        start: '2020-10-01',
        items: [generic('guide')],
      })
      assert.equal(historical.trip.plan.end, '')
      const { config } = await call('dashboard', {}, true)
      const sample = {
        id: randomUUID(),
        category: 'package',
        city: 'gaya',
        name: 'Bundle',
        info: 'Sample bundle',
        parts: ['stay', 'meal'],
        price: 80,
        capacity: 1,
        unit: 'unit',
        active: true,
        location: '',
        image: '',
        individual: 0,
      }
      const day = { ...sample, id: randomUUID(), parts: ['ride', 'meal'] }
      await call('updateCatalog', { config: { ...config, offers: [sample, day] } }, true)
      const item = {
        id: sample.id,
        category: 'package',
        name: 'Bundle',
        qty: 1,
        includesStay: false,
      }
      await send({ ...basic, items: [item] }, 400)
      const hotel = await send({ ...data.plan, items: [item] })
      assert.ok(hotel.trip.plan.items[0].includesStay)
      const journey = await send({ ...basic, items: [{ ...item, id: day.id, includesStay: true }] })
      assert.equal(journey.trip.plan.items[0].includesStay, false)
      assert.equal(journey.trip.plan.end, '')
      const quote = {
        id: journey.trip.id,
        owner: true,
        version: 1,
        next: 'quoted',
        amount: 80,
        terms: 'Meal at listed kitchen',
      }
      assert.equal(journey.trip.meals.length, 1)
      await call('manage', quote, true, 400)
      const detail = {
        place: 'Guest Kitchen',
        address: 'Temple Street',
        entrance: 'Near gate 4',
        when: 'Sunday at 1 pm',
      }
      const sent = await call('manage', { ...quote, meals: [detail] }, true)
      assert.equal(sent.meals[0].entrance, detail.entrance)
      const guest = await call('read', { id: journey.trip.id, key: journey.key })
      assert.equal(guest.meals[0].address, detail.address)
      assert.ok(!('meals' in (await call('verify', { id: journey.trip.id }))))
    },
  )
  const { trip, key } = await call('submit', data)
  const id = trip.id
  await t.test(
    'separates private contact and price information from bearer links and QR verification',
    async () => {
      await call('read', { id, owner: true }, false, 404)
      await call('read', { id, key: 'wrong' }, false, 404)
      const view = await call('read', { id, key })
      for (const k of [
        'contact',
        'guest',
        'traveller',
        'tokenHash',
        'insights',
        'received',
        'providerCost',
        'expenses',
        'refund',
      ])
        assert.ok(!(k in view))
      const owner = await call('read', { id, owner: true }, true)
      assert.equal(owner.contact, data.contact)
      assert.ok(!('tokenHash' in owner))
      assert.deepEqual(Object.keys(await call('verify', { id })).sort(), [
        'amount',
        'ref',
        'status',
      ])
    },
  )
  await t.test(
    'quotes require guest acceptance, reservations require owner confirmation and reviews require completion',
    async () => {
      const own = { id, owner: true },
        guest = { id, key }
      await call('manage', { ...own, version: 1, next: 'confirmed' }, true, 409)
      await call(
        'manage',
        { ...own, version: 1, next: 'quoted', amount: 1150, terms: 'Pickup and stay' },
        true,
      )
      await call('accept', { ...guest, version: 1 }, false, 409)
      await call('accept', { ...own, version: 2 }, true, 409)
      await call('message', { ...guest, version: 2, text: 'Thank you' })
      await call('accept', { ...guest, version: 3 })
      await call('manage', { ...own, version: 4, next: 'confirmed' }, true)
      const review = { ...guest, rating: 5, review: 'Test review' }
      await call('review', { ...review, version: 5 }, false, 409)
      await call(
        'costs',
        { ...own, version: 5, received: 1150, providerCost: 920, refund: 0, expenses: 40 },
        true,
      )
      await call('manage', { ...own, version: 6, next: 'completed' }, true)
      await call('review', { ...review, version: 7 })
      await call('review', { ...review, version: 8 }, false, 409)
    },
  )
  await t.test('no driver access before confirmation or on a non-ride booking', async () => {
    await call('rideAssign', { id, owner: true, assignment: null }, true, 409)
    await call('rideRead', { id, key }, false, 409)
  })
  const assignment = {
    mode: 'phone',
    driver: 'Fictional driver',
    dispatchPhone: '+12025550122',
    pickup: 'Gate A',
    drop: 'Gate B',
    vehicle: 'Test car',
    allowCalls: false,
    consent: true,
  }
  async function confirmedRide() {
    const { trip, key } = await call('submit', {
      ...data,
      plan: { ...data.plan, items: [generic('ride')] },
    })
    const id = trip.id
    const owner = { id, owner: true },
      guest = { id, key }
    await call('rideAssign', { ...owner, assignment: null, ...assignment }, true, 409)
    await call(
      'manage',
      { ...owner, version: 1, next: 'quoted', amount: 300, terms: 'Station pickup' },
      true,
    )
    await call('accept', { ...guest, version: 2 })
    await call('manage', { ...owner, version: 3, next: 'confirmed' }, true)
    return { owner, guest, id }
  }
  await t.test(
    'phone updates are owner-only, labelled and never manufactured GPS points',
    async () => {
      const { owner, guest, id } = await confirmedRide()
      await call('rideRead', { id }, false, 404)
      await call('rideAssign', { ...guest, assignment: null, ...assignment }, false, 403)
      const { ride, driverKey } = await call(
        'rideAssign',
        { ...owner, assignment: null, ...assignment },
        true,
      )
      assert.equal(driverKey, undefined)
      const report = {
        ...owner,
        assignment: ride.id,
        previous: 'assigned',
        reported: ride.reported,
        phase: 'approaching',
        landmark: 'Market gate',
        reportedPin: { lat: 24.8, lng: 85 },
        verified: true,
      }
      await call('ridePhone', { ...report, owner: false, key: guest.key }, false, 403)
      await call('ridePhone', { ...report, verified: false }, true, 400)
      await call('ridePhone', report, true)
      await call('ridePhone', report, true, 409)
      const { ride: view } = await call('rideRead', guest)
      assert.deepEqual(view.reportedPin, report.reportedPin)
      assert.equal(view.source, 'phone')
      assert.equal(view.phone, '')
      for (const k of ['fix', 'dispatchPhone', 'keyHash', 'driverKey']) assert.ok(!(k in view))
      const read = await call('read', guest)
      assert.equal(read.version, 4)
      assert.ok(!('dispatch' in read) && !('driverSearch' in read))
      await call('manage', { ...owner, version: 4, next: 'cancelled' }, true)
      await call('rideRead', guest, false, 409)
    },
  )
  await t.test(
    'GPS is scoped to one driver, protected on pause and replaced by manual check-ins',
    async () => {
      const { owner, guest, id } = await confirmedRide()
      const { ride, driverKey } = await call(
        'rideAssign',
        { ...owner, ...assignment, assignment: null, mode: 'gps', allowCalls: true },
        true,
      )
      const driver = { id, driverKey, assignment: ride.id }
      const fix = { lat: 24.8, lng: 85, age: 0, accuracy: 10, consent: true }
      await call('read', driver, false, 404)
      await call('rideRead', { id, key: driverKey }, false, 404)
      await call('rideFix', { ...guest, assignment: ride.id, epoch: 0, fix }, false, 403)
      await call('rideFix', { ...driver, epoch: 0, fix: { ...fix, age: 80000 } }, false, 400)
      await call('rideFix', { ...driver, epoch: 0, fix: { ...fix, consent: false } }, false, 400)
      await call('rideFix', { ...driver, epoch: 0, fix })
      const tracker = (await call('rideRead', guest)).ride
      assert.equal(tracker.fix.lat, fix.lat)
      assert.equal(tracker.phone, assignment.dispatchPhone)
      assert.ok(!JSON.stringify(await call('dashboard', {}, true)).includes('keyHash'))
      assert.ok(!JSON.stringify(await call('verify', { id })).includes('fix'))
      await call('rideStop', { ...driver, epoch: 0 })
      assert.ok(!(await call('rideRead', guest)).ride.fix)
      await call('rideFix', { ...driver, epoch: 0, fix }, false, 409)
      await call('rideFix', { ...driver, epoch: 1, fix })
      await call(
        'rideStage',
        { ...driver, previous: 'assigned', reported: ride.reported, phase: 'finished' },
        false,
        409,
      )
      await call(
        'ridePhone',
        {
          ...owner,
          assignment: ride.id,
          previous: 'assigned',
          reported: ride.reported,
          phase: 'arrived',
          landmark: 'Pickup gate',
          verified: true,
        },
        true,
      )
      assert.ok(!(await call('rideRead', guest)).ride.fix)
      await call('rideFix', { ...driver, epoch: 1, fix }, false, 409)
      const next = await call(
        'rideAssign',
        { ...owner, ...assignment, mode: 'gps', assignment: ride.id },
        true,
      )
      await call('rideRead', driver, false, 404)
      const second = { id, driverKey: next.driverKey, assignment: next.ride.id }
      let current = next.ride
      for (const phase of ['approaching', 'arrived', 'onboard', 'finished']) {
        current = (
          await call('rideStage', {
            ...second,
            previous: current.phase,
            reported: current.reported,
            phase,
          })
        ).ride
      }
      await call('rideRead', second, false, 404)
      assert.equal((await call('rideRead', guest)).ride.phase, 'finished')
      await call('rideRevoke', { ...owner, assignment: next.ride.id }, true)
      assert.equal((await call('rideRead', guest)).ride, null)
    },
  )
  await t.test('lost signal and expired links do not show old coordinates', async () => {
    const { owner, guest, id } = await confirmedRide()
    const { ride, driverKey } = await call(
      'rideAssign',
      { ...owner, ...assignment, assignment: null, mode: 'gps' },
      true,
    )
    await call('rideFix', {
      id,
      driverKey,
      assignment: ride.id,
      epoch: 0,
      fix: { lat: 24.8, lng: 85, age: 0, accuracy: 5, consent: true },
    })
    const original = Date.now
    try {
      Date.now = () => original() + 95000
      assert.ok(!(await call('rideRead', guest)).ride.fix)
      Date.now = () => original() + 13 * 3600000
      await call('rideRead', { id, driverKey }, false, 404)
      assert.ok(!(await call('rideRead', guest)).ride.fix)
    } finally {
      Date.now = original
    }
  })
  await t.test(
    'a confirmed trip goes to the nearest online driver, then to the next on decline',
    async () => {
      const { config } = await call('dashboard', {}, true)
      const offer = {
        city: 'gaya',
        category: 'ride',
        id: randomUUID(),
        name: 'Test auto',
        vehicle: 'auto',
        unit: 'vehicle',
        price: 50,
        perKm: 12,
        active: true,
        capacity: 3,
        image: '',
        location: '',
        individual: 0,
        parts: [],
        info: 'Local ride',
      }
      await call('updateCatalog', { config: { ...config, offers: [offer] } }, true)
      const route = {
        from: { name: 'Station', point: { lat: 24.8, lng: 85 } },
        to: { name: 'Temple', point: { lat: 24.779, lng: 85 } },
        returnTrip: false,
      }
      const { trip, key } = await call(
        'submit',
        {
          ...data,
          owner: true,
          plan: {
            ...data.plan,
            items: [
              { id: offer.id, category: 'ride', qty: 1, name: offer.name, choice: { route } },
            ],
          },
        },
        true,
      )
      const id = trip.id
      await call('fleetList', {}, false, 401)
      await call('fleetFind', { id, key }, false, 409)
      await call(
        'manage',
        { id, owner: true, version: 1, next: 'quoted', amount: 160, terms: 'Trip' },
        true,
      )
      await call('accept', { id, key, version: 2 })
      await call('manage', { id, owner: true, version: 3, next: 'confirmed' }, true)
      await call('fleetFind', { id, key: 'wrong' }, false, 404)
      assert.equal((await call('fleetFind', { id, key })).state, 'none')
      const users = []
      for (const [i, delta] of [0.008, 0.001, 0].entries()) {
        const { invite } = await call(
          'fleetInvite',
          {
            name: 'Sample ' + i,
            phone: '+1202555010' + i,
            vehicle: i === 2 ? 'cab' : 'auto',
            plate: 'EX ' + i,
            seats: 3,
            city: 'gaya',
            verified: true,
          },
          true,
        )
        users.push({ invite })
        await call('fleetAvailable', {
          invite,
          point: { lat: 24.8 + delta, lng: 85 },
          consent: true,
        })
      }
      assert.equal((await call('fleetFind', { id, key })).state, 'sent')
      assert.equal((await call('fleetCheck', users[0])).offer, undefined)
      assert.equal((await call('fleetCheck', users[2])).offer, undefined)
      const { offer: first } = await call('fleetCheck', users[1])
      assert.equal(first.from, 'Station')
      assert.ok(!('contact' in first))
      await call('fleetAnswer', { ...users[0], token: first.token, accept: true }, false, 409)
      await call('fleetAnswer', { ...users[1], token: first.token, accept: false })
      await call('fleetFind', { id, key })
      const { offer: second } = await call('fleetCheck', users[0])
      const result = await call('fleetAnswer', { ...users[0], token: second.token, accept: true })
      assert.ok(result.driverKey)
      await call('fleetAnswer', { ...users[0], token: second.token, accept: true }, false, 409)
      const view = await call('rideRead', { id, key })
      assert.equal(view.ride.driver, 'Sample 0')
      assert.equal(view.ride.phone, '')
      assert.deepEqual(view.ride.pickupPin, route.from.point)
    },
  )
  await t.test(
    'owner analytics, consent, replay protection and private tourism imports',
    async () => {
      const { today } = await import('../lib/model')
      const filter = {
        start: today(),
        end: today(),
        interval: 'day',
        city: 'all',
        purpose: 'all',
        service: 'all',
      }
      const visit = {
        device: randomUUID(),
        session: randomUUID(),
        consent: true,
        seq: 1,
        city: 'bodh',
        services: ['meal'],
        purposes: ['tourism'],
        planning: 'start',
        cart: true,
      }
      await call('pulse', { visit: { ...visit, consent: false } }, false, 400)
      await call('pulse', { visit: { ...visit, contact: 'never' } }, false, 400)
      await call('pulse', { visit })
      await call('pulse', { visit })
      await call('pulse', { visit: { ...visit, seq: 2, planning: 'finish' } })
      const source = 'Private official source'
      const csv = 'month,destination,domestic,international\n2024-01,Gaya,17,0'
      await call('tourismImport', { source, csv, version: 0 }, true)
      await call('tourismImport', { source, csv, version: 0 }, true, 409)
      const report = await call('analytics', { filter }, true)
      assert.equal(report.current.stats.visits, 1)
      assert.equal(report.current.active, 1)
      assert.equal(report.history.length, 1)
      assert.equal(report.current.stats.revenue, 230)
      assert.equal(report.current.stats.net, 190)
      assert.equal(
        report.current.partners.find((p: any) => p.provider === 'Sample 1').acceptance,
        0,
      )
      assert.equal(
        report.current.partners.find((p: any) => p.provider === 'Sample 0').acceptance,
        100,
      )
      for (const value of [visit.device, visit.session, data.contact, data.guest, key])
        assert.ok(!JSON.stringify(report).includes(value))
      await call('analytics', { filter: { ...filter, start: '2010-01-01' } }, true, 400)
    },
  )
  await t.test('password rotation revokes sessions and the original sign-in', async () => {
    const replacement = randomUUID()
    await call('rotate', { current: password, replacement }, true)
    await call('dashboard', {}, true, 401)
    await call('login', { username, password }, false, 401)
    await call('login', { username, password: replacement })
    await call('dashboard', {}, true)
  })
})
