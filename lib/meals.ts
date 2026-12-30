import type { City, Item, Offer, Plan, Trip } from './model'
import { locations } from './travel'
import type { Point } from './ride'

// Kept with the private booking, never in the public verification response.
export type MealStop = {
  index: number
  place: string
  address: string
  entrance: string
  driverHi?: string
  when: string
  point?: Point
  phone?: string
}
export function mealStops(plan: Plan, offers: Offer[]): MealStop[] {
  return plan.items.flatMap((item, index) => {
    if (item.category !== 'meal' && item.category !== 'package') return []
    const offer = offers.find(
      (o) => o.city === plan.city && o.category === item.category && o.id === item.id && o.active,
    )
    if (item.category === 'package' && !offer?.parts.includes('meal')) return []
    const venue = offer && locations(offer, offers)
    const hotel = venue?.hotel
    const name = offer?.restaurant || hotel?.restaurant
    return [
      {
        index,
        place: [name, hotel?.name !== name ? hotel?.name : ''].filter(Boolean).join(' · '),
        address: venue?.address || '',
        entrance: offer?.entrance || hotel?.entrance || '',
        when: item.choice?.time || '',
        point: venue?.point,
        phone: offer?.mealPhone || hotel?.mealPhone,
      },
    ]
  })
}
export function savedMeals(trip: Pick<Trip, 'plan' | 'meals'>) {
  return trip.meals ?? mealStops(trip.plan, [])
}
export function destination(stop: MealStop, city: City) {
  return [stop.place, stop.address, city === 'gaya' ? 'Gaya' : 'Bodh Gaya', 'Bihar, India']
    .filter(Boolean)
    .join(', ')
}
export function mealMap(stop: MealStop, city: City, mode: 'walking' | 'driving') {
  if (!stop.place || (!stop.point && !stop.address)) return
  const url = new URL('https://www.google.com/maps/dir/')
  const dest = stop.point ? stop.point.lat + ',' + stop.point.lng : destination(stop, city)
  url.searchParams.set('api', '1')
  url.searchParams.set('destination', dest)
  url.searchParams.set('travelmode', mode)
  return url.href
}
export function canGuide(item: Item, stop: MealStop, trip?: Trip) {
  return !!(
    trip &&
    trip.status === 'confirmed' &&
    item.choice?.dining !== 'room' &&
    stop.place &&
    (stop.address || stop.point)
  )
}
