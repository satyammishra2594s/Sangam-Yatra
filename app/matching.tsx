'use client'
import { useEffect, useState } from 'react'
import { Car, Radio } from 'lucide-react'
import { type Trip, request, estimate, money } from '../lib/model'
import { distance } from '../lib/ride'
import { usualRoute, places } from '../lib/travel'
import { sampleOffers } from '../lib/demo'
import { RidePreview } from './ride-view'
export function NearbyRequest({
  id,
  access,
  h,
  refresh,
}: {
  id: string
  access: string
  h: number
  refresh: () => void
}) {
  const [status, note] = useState(''),
    [search, set] = useState(false),
    [left, count] = useState(0)
  const t = (a: string, b: string) => (h ? b : a)
  useEffect(() => {
    if (!search) return
    let stopped = false,
      timer: ReturnType<typeof setTimeout>
    const check = async () => {
      if (stopped) return
      try {
        const result = await request<{ state: string; remaining: number }>('fleetFind', {
          id,
          key: access,
        })
        if (stopped) return
        if (result.state === 'none') {
          note(
            t(
              'No nearby driver is available. Try again or ask booking help for a phone assignment.',
              'कोई चालक उपलब्ध नहीं है। फिर प्रयास करें या फ़ोन से बुकिंग सहायता लें।',
            ),
          )
          set(false)
          return
        }
        count(result.remaining)
        note(
          t(
            'Request sent to the nearest available driver.',
            'सबसे नज़दीकी उपलब्ध चालक को अनुरोध भेज दिया गया।',
          ),
        )
        timer = setTimeout(check, 5000)
      } catch {
        if (stopped) return
        set(false)
        note(
          t(
            'Ride status changed or connection interrupted. Refresh to check.',
            'स्थिति बदली या इंटरनेट रुका। फिर जाँचें।',
          ),
        )
        refresh()
      }
    }
    check()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [search, id, access])
  async function cancel() {
    set(false)
    try {
      await request('fleetCancel', { id, key: access })
      note(t('Search stopped.', 'खोज बंद है।'))
    } catch {
      note(t('Check the latest ride status.', 'सवारी की स्थिति देखें।'))
      refresh()
    }
  }
  return (
    <div className="block stack">
      <small>
        {t(
          'For pickup now. A verified driver can see the stops and group size. Keep this window open for automatic retries.',
          'अभी यात्रा के लिए। चालक को जगह और यात्रियों की संख्या दिखेगी। दोबारा खोज के लिए पेज खुला रखें।',
        )}
      </small>
      {status && (
        <p role="status">
          {status} {search && left > 0 ? left + ' s' : ''}
        </p>
      )}
      {search ? (
        <button className="secondary" onClick={cancel}>
          {t('Cancel search', 'खोज बंद करें')}
        </button>
      ) : (
        <button
          className="primary"
          onClick={() => {
            note(t('Searching…', 'खोज रहे हैं…'))
            set(true)
          }}
        >
          {t('Find nearest driver', 'नज़दीकी चालक खोजें')}
        </button>
      )}
    </div>
  )
}
export function DemoMatch({ trip, h }: { trip: Trip; h: number }) {
  const t = (a: string, b: string) => (h ? b : a)
  const it = trip.plan.items.find((i) => i.category === 'ride')
  const city = trip.plan.city,
    route = it?.choice?.route || usualRoute(city)
  const [index, set] = useState(-1),
    [accepted, assign] = useState(false)
  const ranked = places[city]
    .map((x, i) => ({
      name: t('Sample driver ', 'नमूना चालक ') + (i + 1),
      meters: distance(x.point, route.from.point),
      origin: x.point,
    }))
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 3)
  const candidate = ranked[index]
  useEffect(() => {
    if (!candidate || accepted) return
    const timer = setTimeout(() => assign(true), 4500)
    return () => clearTimeout(timer)
  }, [index, accepted])
  const fare = it ? estimate({ ...trip.plan, items: [it] }, sampleOffers).total : 0
  if (!it) return <RidePreview h={h} city={city} />
  return (
    <>
      <article className="stack matchDemo">
        <header>
          <Car size={20} />
          <strong>{it.name}</strong>
        </header>
        <p>
          {route.from.name} {route.returnTrip ? '⇄' : '→'} {route.to.name}
        </p>
        <small>
          {t(
            'Simulation only. No driver will be contacted.',
            'केवल डेमो। किसी चालक को सूचना नहीं जाएगी।',
          )}
        </small>
        {!candidate ? (
          <button className="primary" onClick={() => set(0)}>
            {index < 0
              ? t('Find nearest driver', 'नज़दीकी चालक खोजें')
              : t('Try search again', 'फिर खोजें')}
          </button>
        ) : (
          <>
            <header role="status">
              <Radio size={18} />
              {accepted
                ? t('Ride accepted', 'सवारी स्वीकार हुई')
                : t('Request sent', 'अनुरोध भेजा गया')}
            </header>
            <b>
              {candidate.name} · {(candidate.meters / 1000).toFixed(1)} km
            </b>
            {accepted && !!fare && (
              <div className="summary">
                <b>
                  {t('Driver earnings preview', 'चालक की आय का डेमो')} · {money(fare)}
                </b>
                <small>
                  {t(
                    'Gross ride fare before any fees. No money is transferred in this demo.',
                    'शुल्क से पहले का किराया। डेमो में पैसे नहीं भेजे जाते।',
                  )}
                </small>
              </div>
            )}
            {!accepted && (
              <>
                <button className="secondary" onClick={() => assign(true)}>
                  {t('Simulate acceptance', 'स्वीकार करने का डेमो')}
                </button>
                <button className="text" onClick={() => set(index + 1)}>
                  {t('Decline & try next driver', 'मना करें और अगला चालक खोजें')}
                </button>
              </>
            )}
            <button
              className="text"
              onClick={() => {
                assign(false)
                set(-1)
              }}
            >
              {accepted ? t('Restart search', 'दोबारा खोजें') : t('Cancel search', 'खोज बंद करें')}
            </button>
          </>
        )}
      </article>
      {accepted && candidate && (
        <RidePreview
          h={h}
          city={city}
          route={route}
          driver={candidate.name}
          vehicle={it.name}
          origin={candidate.origin}
        />
      )}
    </>
  )
}
