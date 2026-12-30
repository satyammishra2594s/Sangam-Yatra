'use client'
import { useEffect, useState, useRef } from 'react'
import { MapPin, PauseCircle } from 'lucide-react'
import { nextPhase, phaseText, type Ride, type RideView } from '../../lib/ride'
import { request } from '../../lib/model'
import { Mark } from '../ui'
import { RideCard, useClock } from '../ride-view'
type Access = { id: string; assignment: string; driverKey: string }
export default function Driver() {
  const [h, lang] = useState(1)
  const [access, setAccess] = useState<Access>()
  const [ride, show] = useState<Ride>()
  const [status, note] = useState('loading')
  const [sharing, setSharing] = useState(false)
  const [busy, working] = useState(false)
  const [offset, adjust] = useState(0)
  const now = useClock() + offset
  const running = useRef(false)
  const updating = useRef(false)
  const epoch = useRef(0)
  const say = (a: string, b: string) => (h ? b : a)
  const done = ride?.phase === 'finished'
  const expired = ride && now >= ride.expires
  function update(v: RideView) {
    if (v.ride) {
      show(v.ride)
      epoch.current = v.ride.epoch
      adjust(v.now - Date.now())
    }
  }
  useEffect(() => {
    const raw = location.hash.slice(1)
    if (raw) history.replaceState(null, '', location.pathname)
    let token = raw
    try {
      if (raw) sessionStorage.setItem('sy-ride', raw)
      else token = sessionStorage.getItem('sy-ride') || ''
    } catch {}
    const fields = /^([0-9a-f-]{36})\.([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(token)
    if (!fields) {
      note('invalid')
      return
    }
    setAccess({ id: fields[1], assignment: fields[2], driverKey: fields[3] })
  }, [])
  useEffect(() => {
    if (!access || done || expired) return
    let ignore = false
    async function read() {
      if (document.hidden || updating.current || !access) return
      try {
        const v = await request<RideView>('rideRead', access)
        if (ignore || updating.current || !v.ride) return
        if (running.current && v.ride.epoch !== epoch.current) {
          running.current = false
          setSharing(false)
        }
        update(v)
        note((prev) => (['loading', 'network', 'invalid'].includes(prev) ? '' : prev))
      } catch (e) {
        if (ignore) return
        if (['404', '409', '401'].includes((e as Error).message)) {
          running.current = false
          setSharing(false)
          show(undefined)
          note('invalid')
        } else note('network')
      }
    }
    read()
    const timer = setInterval(() => {
      if (!running.current) read()
    }, 25000)
    document.addEventListener('visibilitychange', read)
    return () => {
      ignore = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', read)
    }
  }, [access, done, expired])
  function stop() {
    if (!running.current || !access) return
    running.current = false
    setSharing(false)
    const oldEpoch = epoch.current
    note('paused')
    show((r) => r && { ...r, fix: undefined })
    // A pending GPS write must never resume a session that the driver has stopped.
    fetch('/api/yatra', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...access, action: 'rideStop', epoch: oldEpoch }),
    })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const v: RideView = await res.json()
        if (!running.current && v.ride && v.ride.epoch >= epoch.current) update(v)
      })
      .catch(() => note('unconfirmed'))
  }
  useEffect(() => {
    if (!access) return
    const hide = () => {
      if (document.hidden) stop()
    }
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', stop)
      document.removeEventListener('visibilitychange', hide)
      stop()
    }
  }, [access])
  useEffect(() => {
    if (expired || done) {
      running.current = false
      setSharing(false)
      try {
        sessionStorage.removeItem('sy-ride')
      } catch {}
    }
  }, [expired, done])
  useEffect(() => {
    if (!access || !sharing || !running.current || done || expired) return
    let ignore = false
    const send = () => {
      if (!running.current || ignore || updating.current || document.hidden) return
      navigator.geolocation.getCurrentPosition(
        async (p) => {
          if (!running.current || ignore || updating.current || document.hidden) return
          const age = Math.max(0, Math.round(Date.now() - p.timestamp))
          if (age > 30000 || p.coords.accuracy > 5000) {
            note('weak')
            return
          }
          updating.current = true
          try {
            const v = await request<RideView>('rideFix', {
              ...access,
              epoch: epoch.current,
              fix: {
                lat: +p.coords.latitude.toFixed(5),
                lng: +p.coords.longitude.toFixed(5),
                age,
                accuracy: p.coords.accuracy,
                consent: true,
              },
            })
            if (running.current && !ignore) {
              update(v)
              note('')
            }
          } catch (e) {
            if (ignore || !running.current) return
            if (['404', '409', '401'].includes((e as Error).message)) {
              running.current = false
              setSharing(false)
              note('paused')
              if ((e as Error).message === '404') {
                show(undefined)
                note('invalid')
              } else
                request<RideView>('rideRead', access)
                  .then(update)
                  .catch(() => note('network'))
            } else note('network')
          } finally {
            updating.current = false
          }
        },
        (err) => {
          if (ignore || !running.current) return
          if (err.code === 1) {
            stop()
            note('denied')
          } else note('weak')
        },
        { maximumAge: 0, enableHighAccuracy: true, timeout: 10000 },
      )
    }
    send()
    const timer = setInterval(send, 12000)
    return () => {
      ignore = true
      clearInterval(timer)
    }
  }, [access, sharing, done, expired])
  async function advance() {
    if (!access || !ride || busy || updating.current) {
      note('retry')
      return
    }
    const phase = nextPhase(ride.phase)
    if (!phase || !confirm(say('Confirm ride stage? ', 'स्थिति की पुष्टि करें? ') + phaseText[phase][h]))
      return
    updating.current = true
    working(true)
    try {
      const result = await request<RideView>('rideStage', {
        ...access,
        previous: ride.phase,
        reported: ride.reported,
        phase,
      })
      if (phase === 'finished') {
        running.current = false
        setSharing(false)
      }
      update(result)
      note('')
    } catch {
      note('retry')
    } finally {
      updating.current = false
      working(false)
    }
  }
  const messages: Record<string, string> = {
    loading: say('Checking assignment…', 'सवारी की जाँच हो रही है…'),
    invalid: say(
      'This private driver link is missing or no longer active. Contact the dispatcher.',
      'चालक लिंक उपलब्ध नहीं या समाप्त हो गया। बुकिंग टीम से संपर्क करें।',
    ),
    network: say(
      'Connection interrupted. Contact the dispatcher by phone if needed.',
      'इंटरनेट में समस्या है। ज़रूरत हो तो बुकिंग टीम को फ़ोन करें।',
    ),
    paused: say('Location sharing paused.', 'लोकेशन साझा करना रुक गया।'),
    unconfirmed: say(
      'GPS stopped on this phone. Your last pin disappears from the tracker within 90 seconds.',
      'इस फ़ोन पर GPS बंद है। अंतिम स्थान 90 सेकंड में नक्शे से हटेगा।',
    ),
    weak: say('Waiting for an accurate GPS signal…', 'सही GPS सिग्नल की प्रतीक्षा है…'),
    denied: say(
      'Location unavailable. You can still update ride stages or call the dispatcher.',
      'लोकेशन उपलब्ध नहीं है। स्थिति बदलें या बुकिंग टीम को फ़ोन करें।',
    ),
    retry: say(
      'Update not saved. Check the stage and try again.',
      'बदलाव सहेजा नहीं गया। स्थिति जाँचकर फिर कोशिश करें।',
    ),
  }
  return (
    <main className="owner driverPage" lang={h ? 'hi' : 'en'}>
      <header className="flex">
        <a href="/" className="brand">
          <Mark />
          Sangam Yatra
        </a>
        <button className="chip" onClick={() => lang(1 - h)}>
          {h ? 'English' : 'हिन्दी'}
        </button>
      </header>
      <h1>{say('Driver desk', 'चालक पैनल')}</h1>
      {status && <p role="status">{messages[status]}</p>}
      {ride && !expired && !done && (
        <section className="block">
          <strong>
            {ride.pickup} → {ride.drop}
          </strong>
          <small>
            {say(
              'Only use these controls when parked. Keep this page visible. Switching apps or locking the screen pauses GPS. Your latest location goes to the booking team and anyone with the private traveller link.',
              'केवल गाड़ी रोककर इस्तेमाल करें। यह पेज खुला रखें। ऐप बदलने या स्क्रीन लॉक करने पर GPS रुकता है। आपकी वर्तमान लोकेशन बुकिंग टीम और निजी यात्रा लिंक रखने वालों को दिखेगी।',
            )}
          </small>
          {sharing ? (
            <button className="secondary" onClick={stop}>
              <PauseCircle size={18} />
              {say('Stop sharing location', 'लोकेशन साझा करना बंद करें')}
            </button>
          ) : (
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                if (!navigator.geolocation) {
                  note('denied')
                  return
                }
                running.current = true
                setSharing(true)
                note('weak')
              }}
            >
              <MapPin size={18} />
              {say('Share my live location', 'मेरी लाइव लोकेशन साझा करें')}
            </button>
          )}
          <button className="secondary" disabled={busy} onClick={advance}>
            {say('Mark', 'स्थिति बदलें')} · {phaseText[nextPhase(ride.phase)!][h]}
          </button>
        </section>
      )}
      {ride && <RideCard ride={ride} now={now} h={h} offline={status === 'network'} />}
    </main>
  )
}
