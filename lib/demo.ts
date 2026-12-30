import {
  cities,
  empty,
  estimate,
  initial,
  label,
  money,
  offerItem,
  type City,
  type Offer,
  type Plan,
  type Trip,
  type Item,
} from './model'

function cityOffers(city: City) {
  const offers: Offer[] = []
  function add(
    category: Offer['category'],
    name: string,
    price: number,
    unit: Offer['unit'],
    capacity: number,
    info: string,
  ) {
    const o: Offer = {
      id: 'sample-' + city + '-' + offers.length,
      city,
      category,
      name,
      price,
      unit,
      capacity,
      info,
      active: true,
      location: '',
      image: '',
      individual: 0,
      parts: [],
    }
    offers.push(o)
    return o
  }
  add(
    'stay',
    'Pilgrim Dharamshala',
    240,
    'bed',
    1,
    'Shared hall with individual beds, lockers and shared washrooms. Check-in after 10 am.',
  )
  add(
    'stay',
    'Courtyard Guest House',
    850,
    'night',
    3,
    'A private three-person room with an attached washroom. Ground floor, check-in at noon.',
  )
  add(
    'stay',
    'River View Residency',
    1450,
    'night',
    4,
    'Family room with air conditioning, breakfast and a lift. Early check-in by request.',
  )
  add(
    'ride',
    'Station auto-rickshaw',
    180,
    'vehicle',
    3,
    'Pickup from Gaya Junction for up to three people. One direct trip to your stay. Phone updates available.',
  )
  add(
    'ride',
    'Family cab',
    650,
    'vehicle',
    4,
    'Air-conditioned car for four passengers. Station pickup and one local stop. Live GPS with driver consent.',
  )
  add(
    'meal',
    'Satvik thali',
    100,
    'person',
    1,
    'Rice, dal, seasonal vegetables and roti. One meal per guest. No onion or garlic.',
  )
  add('meal', 'Breakfast plate', 65, 'person', 1, 'Poha, fruit and tea. One breakfast per guest.')
  add(
    'guide',
    'Heritage walk',
    450,
    'unit',
    6,
    'A 90-minute guided walk for one family, in Hindi or English. Entry tickets excluded.',
  )
  if (city === 'gaya') {
    add(
      'panda',
      'Pandit Anand Ji',
      900,
      'unit',
      6,
      'Pind Daan coordination for one family. Hindi and Magahi. 60 minutes. Puja kit separate. Dakshina is voluntary.',
    )
    add(
      'panda',
      'Pandit Dev Ji',
      1200,
      'unit',
      6,
      'Hindi and Bengali. 90-minute ceremony with a puja kit included. Dakshina is voluntary.',
    )
    add(
      'kit',
      'Puja essentials',
      190,
      'unit',
      1,
      'One family kit with rice, sesame seeds, kusha grass and flowers. Confirm the list with your Panda.',
    )
  }
  const arrival = add(
    'package',
    'Arrival for two',
    590,
    'unit',
    2,
    'Two beds for one night and one shared station pickup. For two guests.',
  )
  arrival.parts = ['stay', 'ride']
  arrival.individual = 660
  const gaya = city === 'gaya'
  const full = add(
    'package',
    gaya ? 'Pind Daan family visit' : 'Bodh Gaya family visit',
    gaya ? 2100 : 1490,
    'unit',
    2,
    'Two guests, one private room for a night, one station auto and two satvik thalis. ' +
      (gaya
        ? 'Includes ceremony coordination and a puja kit.'
        : 'Includes a guided heritage walk.'),
  )
  full.parts = gaya ? ['stay', 'ride', 'meal', 'panda', 'kit'] : ['stay', 'ride', 'meal', 'guide']
  full.individual = gaya ? 2320 : 1680
  return offers
}
export const sampleOffers = cities.flatMap(cityOffers)
export const demoStorage = 'sy-pitch-plans'
const records = 'sy-pitch-trip-'
export function resetDemo() {
  sessionStorage.removeItem(demoStorage)
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith(records))
    .forEach((k) => sessionStorage.removeItem(k))
}
export function demoPlan(city: City): Plan {
  const day = (after: number) => new Date(Date.now() + after * 86400000).toISOString().slice(0, 10)
  return {
    ...initial,
    city,
    start: day(city === 'gaya' ? 2 : 3),
    end: day(city === 'gaya' ? 3 : 4),
    budget: 3000,
  }
}
export function priced(plan: Plan): Plan {
  return {
    ...plan,
    items: plan.items.map((i: Item) => {
      if (i.id) return i
      const offer = sampleOffers.find((o) => o.city === plan.city && o.category === i.category)
      return offer ? { ...offerItem(offer), qty: i.qty } : i
    }),
  }
}
// Strictly tab-local. Contact, application and payment fields never go to a server.
type SampleBody = {
  method: string
  plan: Plan
  id: string
  key: string
  text: string
  rating: number
  review: string
  h: number
}
export function sampleRequest(action: string, input: object) {
  const b = input as SampleBody
  if (action === 'config') return { ...empty, connected: true, offers: sampleOffers }
  if (action === 'apply') return { ok: true }
  const at = new Date().toISOString()
  if (action === 'submit') {
    const id = crypto.randomUUID(),
      plan = priced(b.plan)
    const { lines, total } = estimate(plan, sampleOffers)
    const trip: Trip = {
      id,
      version: 1,
      plan,
      status: 'quoted',
      at,
      notes: [],
      amount: total,
      ref: 'DEMO-' + id.slice(0, 6).toUpperCase(),
      terms:
        plan.items
          .map((i, n) => (i.name || label[i.category][0]) + ' · ' + money(lines[n]))
          .join('\n') +
        '\n' +
        (b.h ? 'नमूना प्रस्ताव। कोई भुगतान नहीं।' : 'Example quote. No payment or real reservation.'),
      transport: plan.items.some(
        (i) =>
          i.category === 'ride' || sampleOffers.find((o) => o.id === i.id)?.parts.includes('ride'),
      ),
    }
    sessionStorage.setItem(records + id, JSON.stringify(trip))
    return { trip, key: 'demo' }
  }
  const data = sessionStorage.getItem(records + b.id)
  if (!data || b.key !== 'demo') throw Error('404')
  const trip: Trip = JSON.parse(data)
  if (action === 'read') return trip
  if (
    action === 'accept' &&
    trip.status === 'quoted' &&
    ['UPI', 'Card', 'Net banking'].includes(b.method)
  ) {
    trip.status = 'confirmed'
    trip.demoReceipt = {
      method: b.method,
      reference: 'SIM-' + crypto.randomUUID().slice(0, 8).toUpperCase(),
      at,
    }
  } else if (action === 'withdraw' && trip.status === 'quoted') trip.status = 'cancelled'
  else if (action === 'demoComplete' && trip.status === 'confirmed') trip.status = 'completed'
  else if (action === 'review' && trip.status === 'completed') {
    trip.rating = b.rating
    trip.review = b.review
  } else if (action === 'message') {
    trip.notes.push(
      { at, author: 'guest', text: b.text },
      {
        at,
        author: 'owner',
        text: b.h
          ? 'नमूना जवाब • आपकी यात्रा टीम ने संदेश प्राप्त किया।'
          : 'Sample reply · Your travel team received the message.',
      },
    )
  } else throw Error('409')
  trip.version++
  sessionStorage.setItem(records + b.id, JSON.stringify(trip))
  return trip
}
