import type { City, Item, Offer, Plan } from './model'
import { distance, type Point } from './ride'

export type Place = { name: string; point: Point }
export type Route = { from: Place; to: Place; returnTrip: boolean }
export type Choice = {
  existingHotel?: string
  rooms?: number
  plates?: number
  dining?: 'restaurant' | 'room' | 'pickup'
  language?: string
  hours?: number
  time?: string
  notes?: string
  route?: Route
}
export type Venue = {
  entrance?: string
  mealPhone?: string
  extraOnly?: boolean
  restaurant?: string
  hotelId?: string
  point?: Point
  roomService?: boolean
  vehicle?: 'auto' | 'cab' | 'van' | 'erickshaw'
  perKm?: number
  languages?: string
  duration?: number
}
export const places: Record<City, Place[]> = {
  gaya: [
    ['Gaya Junction', 24.8035, 85.0008],
    ['Vishnupad Temple', 24.7769, 85.0039],
    ['Devghat', 24.7778, 85.0054],
    ['Akshayavat', 24.7705, 85.0019],
    ['Gandhi Maidan', 24.7877, 84.9964],
    ['Bodh Gaya bus stand', 24.6965, 84.9863],
    ['Gaya Airport', 24.746, 84.949],
  ].map(([name, lat, lng]) => ({ name: String(name), point: { lat: +lat, lng: +lng } })),
  bodh: [
    ['Bodh Gaya bus stand', 24.6965, 84.9863],
    ['Mahabodhi Temple', 24.696, 84.9915],
    ['Great Buddha Statue', 24.6886, 84.9788],
    ['Thai Monastery', 24.6936, 84.9843],
    ['Gaya Airport', 24.746, 84.949],
    ['Gaya Junction', 24.8035, 85.0008],
  ].map(([name, lat, lng]) => ({ name: String(name), point: { lat: +lat, lng: +lng } })),
}
export function usualRoute(city: City): Route {
  const [from, to] = places[city]
  return { from, to, returnTrip: false }
}
export function km(route: Route) {
  // A transparent estimate until a road-routing provider is configured.
  return (
    (Math.ceil((distance(route.from.point, route.to.point) * 1.3) / 100) / 10) *
    (route.returnTrip ? 2 : 1)
  )
}
export function validRoute(route: Route) {
  return distance(route.from.point, route.to.point) >= 50 && km(route) <= 200
}
export function ridePrice(o: Offer, route: Route, people: number) {
  const factor = route.returnTrip ? 2 : 1
  const vehicles = Math.ceil(people / o.capacity)
  const price =
    o.unit === 'km'
      ? Math.ceil(o.price * km(route))
      : o.price * factor + Math.ceil((o.perKm || 0) * km(route))
  return price * (o.unit === 'person' ? people : o.unit === 'unit' ? 1 : vehicles)
}
export function lodging(p: Plan, offers: Offer[]) {
  return offers.find(
    (o) =>
      o.active &&
      o.city === p.city &&
      o.category === 'stay' &&
      p.items.some((i) => i.category === 'stay' && i.id === o.id),
  )
}
export function locations(o: Offer, offers: Offer[]) {
  const hotel = o.hotelId
    ? offers.find(
        (x) => x.id === o.hotelId && x.city === o.city && x.active && x.category === 'stay',
      )
    : undefined
  return { point: o.point || hotel?.point, address: o.location || hotel?.location, hotel }
}
export function near(offers: Offer[], city: City, origin: Point) {
  return offers
    .filter((o) => o.active && o.category === 'meal' && o.city === city)
    .map((o) => {
      const loc = locations(o, offers)
      return { o, ...loc, metres: loc.point ? distance(origin, loc.point) : Infinity }
    })
    .sort((a, b) => a.metres - b.metres || a.o.price - b.o.price)
}
export function placeName(name: string, t: (en: string, hi: string) => string) {
  // Translate only the built-in landmarks. Keep the underlying route and custom addresses unchanged.
  const names: Record<string, string> = {
    'Vishnupad Temple': 'विष्णुपद मंदिर',
    Devghat: 'देवघाट',
    Akshayavat: 'अक्षयवट',
    'Gandhi Maidan': 'गांधी मैदान',
    'Gaya Airport': 'गया एयरपोर्ट',
    'Mahabodhi Temple': 'महाबोधि मंदिर',
    'Great Buddha Statue': 'विशाल बुद्ध प्रतिमा',
    'Thai Monastery': 'थाई मठ',
    'Gaya Junction': 'गया जंक्शन',
    'Bodh Gaya bus stand': 'बोधगया बस स्टैंड',
  }
  return Object.hasOwn(names, name) ? t(name, names[name]) : name
}
export function describe(i: Item, h = 0, t = (a: string, b: string) => (h ? b : a)) {
  const c = i.choice
  if (!c) return ''
  return [
    c.route &&
      placeName(c.route.from.name, t) +
        (c.route.returnTrip ? t(' round trip to ', ' से वापसी सहित ') : t(' to ', ' से ')) +
        placeName(c.route.to.name, t),
    c.rooms && c.rooms + t(c.rooms === 1 ? ' room' : ' rooms', ' कमरे'),
    c.plates && c.plates + t(c.plates === 1 ? ' serving' : ' servings', ' प्लेट'),
    c.dining === 'room'
      ? t('Room service', 'कमरे में')
      : c.dining === 'pickup'
        ? t('Pick up my food', 'खुद लेकर जाएँ')
        : c.dining === 'restaurant'
          ? t('Eat at the restaurant', 'रेस्टोरेंट में खाएँ')
          : '',
    c.language,
    c.hours && c.hours + t(' h', ' घंटे'),
    c.time,
    c.notes,
  ]
    .filter(Boolean)
    .join(' · ')
}
export const vehicleLabel = {
  auto: ['Auto-rickshaw', 'ऑटो रिक्शा'],
  cab: ['Cab', 'कैब'],
  van: ['Van', 'वैन'],
  erickshaw: ['Toto (e-rickshaw)', 'टोटो (ई-रिक्शा)'],
}
export function group(p: Plan, h: number) {
  const n = p.adults + p.children
  return n + ' ' + (h ? 'व्यक्ति' : n === 1 ? 'person' : 'people')
}
