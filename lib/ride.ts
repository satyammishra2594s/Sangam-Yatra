import type { City, Trip } from './model'

export const phases = ['assigned', 'approaching', 'arrived', 'onboard', 'finished'] as const
export type Phase = (typeof phases)[number]
export const phaseText: Record<Phase, string[]> = {
  assigned: ['Driver assigned', 'चालक तय हुआ'],
  approaching: ['On the way to pickup', 'चालक रास्ते में हैं'],
  arrived: ['At pickup', 'चालक पहुँच गए'],
  onboard: ['Ride in progress', 'सफर जारी है'],
  finished: ['Ride complete', 'सफर पूरा हुआ'],
}
export type Point = { lat: number; lng: number }
export const centres: Record<City, Point> = {
  gaya: { lat: 24.791, lng: 85.003 },
  bodh: { lat: 24.696, lng: 84.992 },
}
export type Ride = {
  id: string
  city: City
  mode: 'phone' | 'gps'
  driver: string
  vehicle: string
  phone: string
  pickup: string
  drop: string
  pickupPin?: Point
  dropPin?: Point
  phase: Phase
  marks: Partial<Record<Phase, number>>
  source: 'dispatch' | 'phone' | 'driver'
  reported: number
  landmark: string
  reportedPin?: Point
  fix?: Point & { accuracy: number; at: number }
  expires: number
  epoch: number
}
export type RideView = { ride: Ride | null; now: number; driverKey?: string }
export const freshFor = 45000
export const hideAfter = 90000
export const includesRide = (t: Pick<Trip, 'transport' | 'plan'>) =>
  t.transport === true || t.plan.items.some((i) => i.category === 'ride')
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180
  const v =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lng - b.lng) * rad) / 2) ** 2
  return Math.round(12742000 * Math.asin(Math.sqrt(Math.min(1, v))))
}
export function clock(at: number, h = 0) {
  return new Date(at).toLocaleTimeString(h ? 'hi-IN' : 'en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}
export function nextPhase(p: Phase) {
  return phases[phases.indexOf(p) + 1] as Phase | undefined
}
