'use client'
import { useText } from './i18n'
import { useState, useEffect, useRef } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import type { City } from '../lib/model'
import type { Point } from '../lib/ride'
import type { Place } from '../lib/travel'
import { coordinates, googlePoint, googleSearch, shortMapUrl } from '../lib/google-maps'
import { RideMap } from './ride-map'

export function RidePin({
  city,
  h,
  mode,
  current,
  pickup,
  onUse,
  close,
  gps,
}: {
  city: City
  h: number
  mode: 'map' | 'google' | 'gps'
  current: Place
  pickup: boolean
  onUse: (place: Place) => void
  close: () => void
  gps?: Point & { accuracy: number }
}) {
  const t = useText(h)
  const [point, set] = useState<Point | undefined>(
    gps ? { lat: gps.lat, lng: gps.lng } : mode === 'map' ? current.point : undefined,
  )
  const [name, rename] = useState('')
  const [link, paste] = useState('')
  const [error, fail] = useState(false)
  const [loading, wait] = useState(false)
  const [adjusted, move] = useState(false)
  const head = useRef<HTMLDivElement>(null)
  useEffect(() => {
    head.current?.scrollIntoView({ block: 'start' })
  }, [])
  const title = pickup ? t('Pickup', 'पिकअप') : t('Drop-off', 'मंज़िल')
  const fallback = gps && !adjusted ? t('Current location', 'मौजूदा स्थान') : title
  async function readPin() {
    const direct = googlePoint(link)
    const url = shortMapUrl(link)
    fail(false)
    if (direct) {
      set(direct)
      return
    }
    if (!url) return fail(true)
    wait(true)
    try {
      const r = await fetch('/api/yatra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mapPin', url }),
        signal: AbortSignal.timeout(7500),
      })
      if (!r.ok) throw new Error()
      set(await r.json())
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  const accuracyWarning = gps && gps.accuracy > 50 && !adjusted
  return (
    <div className="pinEdit stack" ref={head}>
      <div className="flex">
        <b>
          {title} ·{' '}
          {mode === 'google' ? 'Google Maps' : mode === 'gps' ? 'GPS' : t('Map pin', 'मैप पिन')}
        </b>
        <button type="button" className="text" onClick={close}>
          {t('Cancel', 'रद्द करें')}
        </button>
      </div>
      <label>
        {t('Street, shop or gate (optional)', 'सड़क, दुकान या गेट (वैकल्पिक)')}
        <input
          value={name}
          onChange={(e) => rename(e.target.value)}
          maxLength={80}
          placeholder={t('e.g. Market, gate 2', 'जैसे, बाज़ार, गेट २')}
        />
      </label>
      {mode === 'google' && (
        <>
          <a
            className="text"
            href={googleSearch(
              [name.trim(), city === 'gaya' ? 'Gaya' : 'Bodh Gaya', 'Bihar, India']
                .filter(Boolean)
                .join(', '),
            )}
            target="_blank"
            rel="noreferrer"
          >
            {t('Open Google Maps', 'Google Maps खोलें')} <ArrowUpRight size={16} />
          </a>
          <small>
            {t(
              'Find the place or long-press to drop a pin. Choose Share → Copy link, then paste it here. You can also copy the latitude and longitude.',
              'जगह खोजें या दबाकर पिन लगाएँ। शेयर → लिंक कॉपी करके यहाँ पेस्ट करें। आप अक्षांश और देशांतर भी डाल सकते हैं।',
            )}
          </small>
          <label>
            {t('Google Maps link or coordinates', 'Google Maps लिंक या निर्देशांक')}
            <input
              disabled={loading}
              dir="ltr"
              autoComplete="off"
              maxLength={4096}
              value={link}
              placeholder="24.79000, 85.00100"
              onChange={(e) => {
                paste(e.target.value)
                set(undefined)
                fail(false)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void readPin()
                }
              }}
            />
          </label>
          {shortMapUrl(link) && (
            <small>
              {t(
                'To read a short link, our server checks its destination with Google.',
                'छोटे लिंक के लिए हमारा सर्वर Google से स्थान की जाँच करेगा।',
              )}
            </small>
          )}
          {!point && (
            <button
              type="button"
              className="secondary"
              disabled={loading || !link.trim()}
              onClick={readPin}
            >
              {loading ? t('Checking…', 'जाँच रहे हैं…') : t('Find pin', 'पिन खोजें')}
            </button>
          )}
          {error && (
            <small role="alert">
              {t(
                'No exact pin found. Copy the two coordinates from Google Maps or tap the map below.',
                'पिन नहीं मिला। Google Maps से दोनों निर्देशांक कॉपी करें या नीचे नक्शे पर चुनें।',
              )}
            </small>
          )}
        </>
      )}
      {gps && !adjusted && (
        <strong role="status">
          {t('GPS accuracy', 'GPS सटीकता')} ±{Math.ceil(gps.accuracy)} m
        </strong>
      )}
      {(point || error) && (
        <>
          <small>
            {accuracyWarning
              ? t(
                  'Low accuracy. Tap the correct pickup point on the map or try GPS again.',
                  'स्थान सटीक नहीं है। नक्शे पर सही जगह चुनें या GPS फिर आज़माएँ।',
                )
              : t(
                  'Zoom in and tap to adjust the pin before confirming.',
                  'पुष्टि से पहले ज़ूम करें और पिन सुधारने के लिए नक्शे पर टैप करें।',
                )}
          </small>
          <RideMap
            city={city}
            h={h}
            pins={point ? [{ role: pickup ? 'pickup' : 'drop', point, title }] : []}
            onPick={(q) => {
              set(q)
              move(true)
              fail(false)
            }}
          />
          {point && (
            <a
              dir="ltr"
              className="text"
              target="_blank"
              rel="noreferrer"
              href={googleSearch(coordinates(point))}
            >
              {coordinates(point)} <ArrowUpRight size={15} />
            </a>
          )}
          {point && (
            <button
              type="button"
              className="primary"
              disabled={!!accuracyWarning || name.trim().length === 1}
              onClick={() =>
                onUse({
                  point,
                  name:
                    name.trim() ||
                    (mode === 'map' && !adjusted
                      ? current.name
                      : fallback + ' · ' + coordinates(point)),
                })
              }
            >
              <Check size={17} />
              {pickup ? t('Confirm pickup', 'पिकअप तय करें') : t('Confirm drop-off', 'मंज़िल तय करें')}
            </button>
          )}
          {name.trim().length === 1 && (
            <small>
              {t('Use at least two characters for a name.', 'नाम कम से कम दो अक्षर का रखें।')}
            </small>
          )}
        </>
      )}
    </div>
  )
}
