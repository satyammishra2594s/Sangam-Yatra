import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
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
  const password = randomUUID()
  for (const k of [
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'VERCEL',
    'SY_SUPPORT_PHONE',
  ])
    delete process.env[k]
  process.env.SY_TEST_STORE = 'fictional-only'
  process.env.SY_ADMIN_PASSWORD = password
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
  await t.test('denies anonymous access and cross-origin changes', async () => {
    for (const action of [
      'dashboard',
      'manage',
      'costs',
      'updateCatalog',
      'rotate',
      'reviewApplication',
    ])
      await call(action, { owner: true }, false, 401)
    await call('login', { password }, false, 403, 'https://other.test')
    await call('login', { password: 'wrong' }, false, 401)
    await call('login', { password })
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
  await t.test('password rotation revokes sessions and the original sign-in', async () => {
    const replacement = randomUUID()
    await call('rotate', { current: password, replacement }, true)
    await call('dashboard', {}, true, 401)
    await call('login', { password }, false, 401)
    await call('login', { password: replacement })
    await call('dashboard', {}, true)
  })
})
