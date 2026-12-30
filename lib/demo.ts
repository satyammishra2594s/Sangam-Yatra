import { mealStops } from './meals'
import {
  cities,
  empty,
  estimate,
  stayDatesOnly,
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
    'Local auto-rickshaw',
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
  const station = city === 'gaya' ? 'Station Road' : 'Bus Stand Road'
  const centre = city === 'gaya' ? 'Vishnupad Road' : 'Temple Road'
  const [hall, inn, hotel, auto, cab, thali, breakfast, guide] = offers
  const points =
    city === 'gaya'
      ? [
          { lat: 24.8027, lng: 85.0014 },
          { lat: 24.7781, lng: 85.0035 },
          { lat: 24.7889, lng: 85.0021 },
        ]
      : [
          { lat: 24.6968, lng: 84.9869 },
          { lat: 24.6954, lng: 84.9909 },
          { lat: 24.6912, lng: 84.983 },
        ]
  Object.assign(hall, { point: points[0], location: station })
  Object.assign(inn, { restaurant: 'Courtyard Kitchen', point: points[1], location: centre })
  Object.assign(hotel, {
    restaurant: 'River View Café',
    point: points[2],
    location: city === 'gaya' ? 'Civil Lines' : 'Monastery Road',
  })
  Object.assign(auto, {
    vehicle: 'auto',
    price: 45,
    perKm: 16,
    info: 'Local auto for three. Keypad or GPS updates.',
  })
  Object.assign(cab, {
    vehicle: 'cab',
    price: 130,
    perKm: 24,
    info: 'Air-conditioned cab. Four seats.',
  })
  Object.assign(
    add(
      'ride',
      'Toto · Electric rickshaw',
      30,
      'vehicle',
      4,
      'Short neighbourhood rides with space for four.',
    ),
    { vehicle: 'erickshaw', perKm: 11 },
  )
  Object.assign(
    add('ride', 'Group van', 200, 'vehicle', 7, 'For families and groups of up to seven.'),
    { vehicle: 'van', perKm: 29 },
  )
  Object.assign(guide, {
    languages: 'Hindi, English, Magahi',
    duration: 2,
    info: 'Heritage sites and local stories. Admission tickets excluded.',
  })
  Object.assign(
    add(
      'guide',
      'Temple circuit',
      350,
      'unit',
      5,
      'Temple visits and local traditions. Entry tickets excluded.',
    ),
    { languages: 'Hindi, Bengali', duration: 1 },
  )
  Object.assign(
    add(
      'guide',
      'Markets & local food',
      500,
      'unit',
      6,
      'Explore the old markets with a local guide. Food charged separately.',
    ),
    { languages: 'Hindi, English', duration: 2 },
  )
  const local = { restaurant: 'Station Bhojanalaya', location: station, point: points[0] }
  Object.assign(thali, local)
  Object.assign(breakfast, local)
  const menus: [Partial<Offer>, [string, number][]][] = [
    [
      local,
      [
        ['Litti chokha', 85],
        ['Poori sabzi', 70],
        ['Masala chai', 20],
        ['Sattu drink', 35],
      ],
    ],
    [
      { restaurant: inn.restaurant, hotelId: inn.id, roomService: true },
      [
        ['Dal khichdi', 110],
        ['Paneer & roti', 155],
        ['Curd rice', 95],
        ['Jain thali', 145],
        ['Fruit bowl', 80],
      ],
    ],
    [
      { restaurant: hotel.restaurant, hotelId: hotel.id, roomService: true },
      [
        ['Masala dosa', 125],
        ['Idli & sambar', 90],
        ['Veg biryani', 180],
        ['Dal makhani & naan', 195],
        ['Kheer', 70],
      ],
    ],
    [
      {
        restaurant: 'Magadh Rasoi',
        location: centre,
        point: { lat: points[1].lat + 0.0016, lng: points[1].lng - 0.0004 },
      },
      [
        ['Dal, rice & seasonal sabzi', 120],
        ['Aloo paratha', 80],
        ['Mushroom curry & roti', 165],
        ['Vegetable noodles', 135],
        ['Tilkut', 60],
      ],
    ],
  ]
  for (const [source, dishes] of menus)
    for (const [dish, rate] of dishes)
      Object.assign(
        add(
          'meal',
          dish,
          rate,
          'person',
          1,
          'One serving. Check ingredients and availability with the kitchen.',
        ),
        source,
      )
  for (const o of offers)
    if (o.category === 'meal' && /chai|drink|fruit bowl|kheer|tilkut/i.test(o.name))
      o.extraOnly = true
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
  return stayDatesOnly(
    {
      ...plan,
      items: plan.items.map((i: Item) => {
        if (i.id) return i
        const offer = sampleOffers.find((o) => o.city === plan.city && o.category === i.category)
        return offer ? { ...offerItem(offer), qty: i.qty, choice: i.choice } : i
      }),
    },
    sampleOffers,
  )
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
    const { lines, total, complete } = estimate(plan, sampleOffers)
    if (!complete) throw Error('409')
    const trip: Trip = {
      id,
      version: 1,
      plan,
      meals: mealStops(plan, sampleOffers).map((s) => ({
        ...s,
        place: s.place || 'Courtyard Kitchen',
        address: s.address || (plan.city === 'gaya' ? 'Vishnupad Road' : 'Temple Road'),
        driverHi: [
          s.place.includes('Station')
            ? 'स्टेशन भोजनालय'
            : s.place.includes('Magadh')
              ? 'मगध रसोई'
              : s.place.includes('River View')
                ? 'रिवर व्यू कैफ़े'
                : 'कोर्टयार्ड किचन',
          s.place.includes('Station')
            ? plan.city === 'gaya'
              ? 'गया जंक्शन'
              : 'बस स्टैंड'
            : s.place.includes('River View')
              ? plan.city === 'gaya'
                ? 'सिविल लाइन्स'
                : 'मठ मार्ग'
              : plan.city === 'gaya'
                ? 'विष्णुपद रोड'
                : 'मंदिर मार्ग',
          'मुख्य द्वार, भूतल पर काउंटर २',
        ].join(' · '),
        entrance:
          plan.items[s.index]?.choice?.dining === 'room'
            ? b.h
              ? 'रिसेप्शन पर कमरे की पुष्टि करें'
              : 'Confirm your room with reception'
            : b.h
              ? 'मुख्य द्वार से अंदर, भूतल पर काउंटर २'
              : 'Main entrance, ground floor, counter 2',
        when: s.when || '13:00',
      })),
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
