'use client'
import { useEffect, useRef, useState } from 'react'
import { useText } from './i18n'
import { LocateFixed } from 'lucide-react'
import { centres, type Point } from '../lib/ride'
import type { City } from '../lib/model'
import type { Map as LeafMap, Marker } from 'leaflet'
import 'leaflet/dist/leaflet.css'
type Pin = { point: Point; role: 'pickup' | 'drop' | 'driver' | 'phone'; title: string }
type Props = { pins: Pin[]; city: City; h: number; onPick?: (p: Point) => void }
const symbols = {
  driver: '<path d="M4 10l2-6h12l2 6m-16 0h16l2 3v6H2v-6zM6 14h1m10 0h1M5 19v2m14-2v2"/>',
  phone: '<path d="M5 3h4l2 5-3 2q2 4 6 6l2-3 5 2v4q0 3-4 2C10 19 5 14 3 7Q2 3 5 3Z"/>',
  pickup: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  drop: '<path d="M6 21V3m0 1h13l-3 4 3 4H6"/>',
}
export function RideMap({ pins, city, h, onPick }: Props) {
  const t = useText(h)
  const host = useRef<HTMLDivElement>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const [engine, setEngine] = useState<{ map: LeafMap; L: typeof import('leaflet') }>()
  const [failed, error] = useState(false)
  const [follow, auto] = useState(true)
  const markers = useRef(new Map<string, Marker>())
  const encoded = JSON.stringify(pins)
  useEffect(() => {
    let closed = false,
      dispose = () => {}
    import('leaflet')
      .then((L) => {
        if (!host.current || closed) return
        const map = L.map(host.current, {
          attributionControl: true,
          scrollWheelZoom: false,
          zoomControl: false,
          zoomSnap: 0.5,
        })
        map.attributionControl.setPrefix(false)
        L.control.zoom({ position: 'topright' }).addTo(map)
        const center = centres[city]
        map.setView(pins[0]?.point || center, pins.length ? 15 : 13)
        const layer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          referrerPolicy: 'strict-origin-when-cross-origin',
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
        })
        layer.on('tileerror', () => {
          if (!closed) error(true)
        })
        layer.on('tileload', () => {
          if (!closed) error(false)
        })
        layer.addTo(map)
        map.on('dragstart', () => auto(false))
        map.on('zoomstart', () => {
          if (pick.current) auto(false)
        })
        map.on('click', (e) => {
          if (pick.current) {
            auto(false)
            pick.current({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.wrap().lng.toFixed(5) })
          }
        })
        const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }))
        resize.observe(host.current)
        setEngine({ map, L })
        dispose = () => {
          resize.disconnect()
          markers.current.clear()
          map.remove()
        }
      })
      .catch(() => {
        if (!closed) error(true)
      })
    return () => {
      closed = true
      dispose()
    }
  }, [city])
  useEffect(() => {
    if (!engine) return
    const { map, L } = engine
    const points: Pin[] = JSON.parse(encoded)
    for (const [role, marker] of markers.current)
      if (!points.some((p) => p.role === role)) {
        marker.remove()
        markers.current.delete(role)
      }
    for (const { point, role, title } of points) {
      const label = document.createElement('span')
      label.textContent = title
      const prev = markers.current.get(role)
      if (prev) {
        prev.setLatLng(point)
        prev.setTooltipContent(label)
        continue
      }

      const icon = L.divIcon({
        className: 'sy-pin ' + role,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html:
          '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
          symbols[role] +
          '</svg>',
      })
      const marker = L.marker(point, {
        icon,
        title,
        keyboard: true,
        zIndexOffset: role === 'driver' || role === 'phone' ? 800 : 0,
      })
        .bindTooltip(label, { direction: 'top', offset: [0, -18] })
        .addTo(map)
      markers.current.set(role, marker)
    }
    if (follow && points.length) {
      const bounds = L.latLngBounds(points.map((p) => p.point))
      map.fitBounds(bounds, { padding: [42, 40], maxZoom: 16, animate: false })
    }
  }, [engine, encoded, follow])
  return (
    <div className="mapBox">
      <div
        className="rideMap"
        role="region"
        aria-label={t('Ride map', 'सवारी का नक्शा')}
        ref={host}
      />
      {pins.length > 0 && !onPick && (
        <button
          type="button"
          className="recenter"
          aria-label={t('Recenter map', 'नक्शा बीच में लाएँ')}
          onClick={() => {
            auto(true)
            if (engine)
              engine.map.fitBounds(engine.L.latLngBounds(pins.map((p) => p.point)), {
                padding: [42, 40],
                maxZoom: 16,
              })
          }}
        >
          <LocateFixed size={19} />
        </button>
      )}
      {failed && (
        <div className="mapWarning">
          {onPick
            ? t(
                'The map didn’t load. Try a Google Maps link or coordinates.',
                'नक्शा नहीं खुला। Google Maps का लिंक या जगह के अंक डालें।',
              )
            : t(
                'The map didn’t load. Check the ride update below.',
                'नक्शा नहीं खुला। नीचे सवारी की खबर देखें।',
              )}
        </div>
      )}
    </div>
  )
}
