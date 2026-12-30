import type { Point } from './ride'
import type { Route } from './travel'

export const coordinates = (p: Point) => p.lat.toFixed(5) + ', ' + p.lng.toFixed(5)
export function googleSearch(query: string) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query)
}
export function googleRoute({ from, to, returnTrip }: Route) {
  const url = new URL('https://www.google.com/maps/dir/')
  url.searchParams.set('api', '1')
  url.searchParams.set('origin', coordinates(from.point))
  url.searchParams.set('destination', coordinates(returnTrip ? from.point : to.point))
  if (returnTrip) url.searchParams.set('waypoints', coordinates(to.point))
  url.searchParams.set('travelmode', 'driving')
  return url.href
}
const pair = /^(?:loc:)?\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)(?:\s*\([^)]*\))?$/i
function point(values: RegExpMatchArray | null) {
  if (!values) return
  const lat = Number(values[1]),
    lng = Number(values[2])
  if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180)
    return { lat: +lat.toFixed(5), lng: +lng.toFixed(5) }
}
function sharedUrl(text: string) {
  const raw = text.match(/https:\/\/[^\s<>"']+/i)?.[0]
  if (!raw || raw.length > 4096) return
  try {
    const u = new URL(raw)
    if (!u.port && !u.username && !u.password && u.protocol === 'https:') return u
  } catch {}
}
// Only an actual point, never the @lat,lng camera centre of a map viewport.
export function googlePoint(text: string): Point | undefined {
  const raw = text.trim()
  const u = sharedUrl(raw)
  if (!u) return point(raw.match(pair))
  if (!/^(?:www\.|maps\.)?google\.(?:com|co\.in)$/.test(u.hostname)) return
  if (!u.hostname.startsWith('maps.') && !/^\/maps(?:\/|$)/.test(u.pathname)) return
  let path: string
  try {
    path = decodeURIComponent(u.pathname)
  } catch {
    return
  }
  if (/\/maps\/dir(?:\/|$)/.test(path)) return
  const data = path + '!' + (u.searchParams.get('data') || '')
  const pin = data.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)(?=!|\/|$)/)
  if (pin) return point(pin)
  for (const key of ['q', 'query', 'destination', 'daddr']) {
    const value = u.searchParams.get(key)
    if (value && pair.test(value)) return point(value.match(pair))
  }
  return point(
    path
      .match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1]
      ?.replaceAll('+', ' ')
      .match(pair) || null,
  )
}
// Build a canonical URL from a short code. No user-provided host or query string is forwarded.
export function shortMapUrl(text: string) {
  const u = sharedUrl(text)
  if (!u) return
  if (u.hostname === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]{4,80}\/?$/.test(u.pathname))
    return 'https://maps.app.goo.gl' + u.pathname
  if (u.hostname === 'goo.gl' && /^\/maps\/[A-Za-z0-9_-]{4,80}\/?$/.test(u.pathname))
    return 'https://goo.gl' + u.pathname
}
