import test from 'node:test'
import assert from 'node:assert/strict'
import { demoPlan, sampleOffers, sampleRequest, resetDemo } from '../lib/demo'
import { type Trip, generic, offerItem } from '../lib/model'

test('pitch checkout stays local and issues one zero-charge sample receipt', () => {
  const storage: Record<string, string> = {}
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, value: string) => (storage[key] = value),
      removeItem: (key: string) => delete storage[key],
    },
  })
  try {
    for (const city of ['gaya', 'bodh'] as const) {
      for (const method of ['UPI', 'Card', 'Net banking']) {
        const bundle = sampleOffers.find((o) => o.city === city && o.category === 'package')!
        const { trip, key } = sampleRequest('submit', {
          plan: { ...demoPlan(city), items: [offerItem(bundle), generic('meal')] },
          guest: 'Fictional visitor',
          contact: 'never-save-this',
        }) as { trip: Trip; key: string }
        assert.equal(trip.amount, 790)
        assert.ok(trip.transport)
        assert.equal(trip.status, 'quoted')
        const ref = { id: trip.id, key }
        assert.throws(() => sampleRequest('accept', { ...ref, method: 'Other' }), /409/)
        const result = sampleRequest('accept', { ...ref, method }) as Trip
        assert.equal(result.status, 'confirmed')
        assert.equal(result.demoReceipt?.method, method)
        assert.match(result.demoReceipt!.reference, /^SIM-/)
        assert.throws(() => sampleRequest('accept', { ...ref, method }), /409/)
        assert.equal(
          (sampleRequest('read', ref) as Trip).demoReceipt?.reference,
          result.demoReceipt?.reference,
        )
        assert.doesNotMatch(JSON.stringify(storage), /never-save-this/)
      }
    }
    resetDemo()
  } finally {
    Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})
