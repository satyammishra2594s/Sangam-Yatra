'use client'
import { useState, useEffect, useRef } from 'react'
import { request } from '../../lib/model'
import { Mark } from '../ui'
type Offer = {
  from: string
  to: string
  returnTrip: boolean
  remaining: number
  token: string
  people: number
}
export default function Standby() {
  const [key, set] = useState(''),
    [online, show] = useState(false),
    [notice, note] = useState(''),
    [offer, display] = useState<Offer>(),
    [h, lang] = useState(true)
  const t = (en: string, hi: string) => (h ? hi : en)
  const active = useRef(false),
    pending = useRef(false)
  useEffect(() => {
    const raw = location.hash.slice(1)
    if (raw) {
      history.replaceState(null, '', location.pathname)
      sessionStorage.setItem('sy-shift', raw)
    }
    const token = raw || sessionStorage.getItem('sy-shift') || ''
    if (/^[a-f0-9]{64}$/.test(token)) set(token)
  }, [])
  function stop() {
    if (!active.current) return
    active.current = false
    show(false)
    display(undefined)
    fetch('/api/yatra', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'fleetOffline', invite: key }),
    }).catch(() =>
      note(
        t(
          'Offline update failed. Availability expires in 75 seconds.',
          '75 सेकंड में उपलब्धता समाप्त होगी।',
        ),
      ),
    )
  }
  function locate() {
    if (!navigator.geolocation) {
      note(t('Location unavailable', 'स्थान उपलब्ध नहीं है'))
      return
    }
    active.current = true
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        if (!active.current || document.hidden) return
        try {
          if (coords.accuracy > 1000) throw Error()
          await request('fleetAvailable', {
            invite: key,
            consent: true,
            point: { lat: +coords.latitude.toFixed(5), lng: +coords.longitude.toFixed(5) },
          })
          if (active.current) {
            show(true)
            note('')
          }
        } catch {
          stop()
          note(
            t('Check location accuracy, shift or active ride.', 'स्थान, शिफ्ट और सवारी की जाँच करें।'),
          )
        }
      },
      () => {
        stop()
        note(t('Allow location to receive requests.', 'स्थान की अनुमति दें।'))
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 10000 },
    )
  }
  useEffect(() => {
    if (!online) return
    const hide = () => {
      if (document.hidden) stop()
    }
    async function poll() {
      if (!active.current || pending.current) return
      try {
        const result = await request<{ offer?: Offer; online: boolean }>('fleetCheck', {
          invite: key,
        })
        if (active.current && !pending.current) {
          display(result.offer)
          if (!result.online) stop()
        }
      } catch {
        display(undefined)
        note(t('Unable to refresh. Check your connection.', 'इंटरनेट जाँचें।'))
      }
    }
    poll()
    const watch = setInterval(poll, 5000),
      pulse = setInterval(locate, 30000)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', stop)
    return () => {
      clearInterval(pulse)
      clearInterval(watch)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', stop)
    }
  }, [online, key])
  async function reply(accept: boolean) {
    if (!offer || pending.current) return
    pending.current = true
    try {
      const r = await request<{ trip: string; assignment: string; driverKey: string }>(
        'fleetAnswer',
        { invite: key, token: offer.token, accept },
      )
      display(undefined)
      if (accept) {
        active.current = false
        show(false)
        location.replace('/driver#' + [r.trip, r.assignment, r.driverKey].join('.'))
      }
    } catch {
      note(t('Offer ended or changed. Refresh your availability.', 'सवारी बदल गई या समय समाप्त हुआ।'))
      display(undefined)
    } finally {
      pending.current = false
    }
  }
  return (
    <main className="owner">
      <div className="bar flex">
        <span className="brand">
          <Mark /> Sangam Yatra
        </span>
        <button className="text" onClick={() => lang(!h)}>
          {h ? 'English' : 'हिन्दी'}
        </button>
      </div>
      <div className="stack">
        <h1>{t('Driver shift', 'चालक की शिफ्ट')}</h1>
        {!key ? (
          <p>{t('Open your private shift link.', 'अपनी शिफ्ट का निजी लिंक खोलें।')}</p>
        ) : (
          <>
            <p>
              {t(
                'Use only while parked. Going online shares your current location with dispatch until you stop or hide this page. Keep it open to receive nearby requests at agreed rates.',
                'गाड़ी रोककर इस्तेमाल करें। ऑनलाइन होने पर आपका स्थान सवारी टीम को मिलेगा। पेज खुला रखें। पेज छिपाने या ऑफलाइन होने पर शेयरिंग बंद होगी।',
              )}
            </p>
            <button className="primary" onClick={online ? stop : locate}>
              {online
                ? t('Go offline', 'ऑफलाइन हों')
                : t('Share location & go online', 'स्थान साझा करके ऑनलाइन हों')}
            </button>
            {notice && <p role="alert">{notice}</p>}
            {online &&
              (offer ? (
                <div className="block stack">
                  <h2>
                    {offer.from} {offer.returnTrip ? '⇄' : '→'} {offer.to}
                  </h2>
                  <b>
                    {offer.people} {t('people', 'व्यक्ति')} · {offer.remaining} s
                  </b>
                  <button className="primary" onClick={() => reply(true)}>
                    {t('Accept ride', 'स्वीकार करें')}
                  </button>
                  <button className="secondary" onClick={() => reply(false)}>
                    {t('Decline', 'मना करें')}
                  </button>
                </div>
              ) : (
                <p>{t('Looking for nearby requests…', 'आसपास की सवारी की प्रतीक्षा है…')}</p>
              ))}
          </>
        )}
      </div>
    </main>
  )
}
