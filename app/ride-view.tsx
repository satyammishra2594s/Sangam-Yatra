'use client'
import { useText } from './i18n'
import { useEffect, useState } from 'react'
import { Phone, Car, Check, Radio, PhoneCall, Timer } from 'lucide-react'
import { label, request, type City } from '../lib/model'
import {
  clock,
  phaseText,
  phases,
  hideAfter,
  freshFor,
  distance,
  type Ride,
  type RideView,
  type Point,
} from '../lib/ride'
import type { Route } from '../lib/travel'
import { NearbyRequest } from './matching'
import { googleSearch, coordinates } from '../lib/google-maps'
import { RideMap } from './ride-map'
import './rides.css'

export function useClock() {
  const [now, set] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), 2000)
    return () => clearInterval(timer)
  }, [])
  return now
}
export function useTracking(id: string, key?: string, owner = false, enabled = true) {
  const [state, update] = useState<RideView>()
  const [offset, adjust] = useState(0)
  const [error, warn] = useState('')
  const [attempt, retry] = useState(0)
  const [busy, setBusy] = useState(false)
  const now = useClock() + offset
  function apply(view: RideView) {
    adjust(view.now - Date.now())
    update({ ride: view.ride, now: view.now })
    warn('')
  }
  const refresh = () => retry((v) => v + 1)
  useEffect(() => {
    if (!enabled || busy) return
    let stop = false,
      timer: ReturnType<typeof setTimeout>,
      pending = false
    const fetchRide = async () => {
      if (pending || document.hidden || stop) return
      clearTimeout(timer)
      pending = true
      let interval = 15000
      try {
        const view = await request<RideView>('rideRead', { id, key, owner })
        if (stop) return
        apply(view)
        if (view.ride && view.ride.phase !== 'finished' && view.now < view.ride.expires)
          interval = view.ride.mode === 'gps' ? 10000 : 20000
        else interval = 45000
      } catch (e) {
        if (stop) return
        const code = (e as Error).message
        if (['404', '401', '409'].includes(code)) {
          update(undefined)
          interval = 0
        }
        warn(code || 'offline')
      } finally {
        pending = false
        if (!stop && interval) timer = setTimeout(fetchRide, interval)
      }
    }
    fetchRide()
    document.addEventListener('visibilitychange', fetchRide)
    return () => {
      stop = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', fetchRide)
    }
  }, [id, key, owner, attempt, enabled, busy])
  async function edit(action: string, data: object) {
    setBusy(true)
    try {
      const view = await request<RideView>(action, {
        id,
        owner: true,
        assignment: state?.ride?.id ?? null,
        ...data,
      })
      apply(view)
      return view
    } catch (e) {
      warn((e as Error).message)
      return null
    } finally {
      setBusy(false)
    }
  }
  return { state, error, now, refresh, edit, busy }
}
export function RideCard({
  ride: r,
  h,
  now,
  offline = false,
  demo = false,
}: {
  ride: Ride
  h: number
  now: number
  offline?: boolean
  demo?: boolean
}) {
  const t = useText(h)
  const finished = r.phase === 'finished',
    expired = now >= r.expires && !finished
  const active = !expired && !finished
  const fix = r.fix && active && now - r.fix.at < hideAfter ? r.fix : null
  const fresh = fix && !offline && now - fix.at < freshFor
  const target = r.phase === 'onboard' ? r.dropPin : r.pickupPin
  const pins: { point: Point; role: 'pickup' | 'drop' | 'driver' | 'phone'; title: string }[] = []
  if (r.pickupPin) pins.push({ point: r.pickupPin, role: 'pickup', title: r.pickup })
  if (r.dropPin) pins.push({ point: r.dropPin, role: 'drop', title: r.drop })
  if (fix) pins.push({ point: fix, role: 'driver', title: r.driver })
  else if (r.reportedPin && active && r.source === 'phone')
    pins.push({ point: r.reportedPin, role: 'phone', title: r.landmark })
  const minutes = Math.floor(Math.max(0, now - r.reported) / 60000)
  const stamp = fix?.at ?? r.reported
  const badge = finished
    ? t('Completed', 'पूरा हुआ')
    : expired
      ? t('Tracking expired', 'समय समाप्त')
      : fresh
        ? t('Live GPS', 'लाइव GPS')
        : fix
          ? t('Last GPS location', 'GPS से मिली पिछली जगह')
          : r.source === 'phone'
            ? t('Reported by phone', 'फ़ोन से सूचना')
            : r.mode === 'phone'
              ? t('Phone updates', 'फ़ोन से सूचना')
              : t('GPS off', 'GPS बंद')
  return (
    <article className="rideCard noPrint">
      <div className="rideTop">
        <div className="rideKicker">
          <Car size={18} />
          {t('Your ride', 'आपकी सवारी')}
        </div>
        <span className={'rideBadge ' + (fresh ? 'isLive' : '')}>
          {fresh ? (
            <Radio size={15} />
          ) : r.source === 'phone' ? (
            <PhoneCall size={14} />
          ) : (
            <Timer size={14} />
          )}
          {badge}
        </span>
      </div>
      <h3>{t(phaseText[r.phase][0], phaseText[r.phase][1])}</h3>
      {active && <RideMap city={r.city} pins={pins} h={h} />}
      <div className="rideBody">
        <div className="rideStamp">
          {fix ? (
            <>
              <b>
                {t('GPS update', 'GPS सूचना')} · {clock(stamp, h)}
              </b>
              <span>
                {Math.max(0, Math.floor((now - stamp) / 1000))} {t('sec ago', 'सेकंड पहले')} · ±
                {fix.accuracy} m
              </span>
            </>
          ) : (
            <>
              <b>
                {r.source === 'phone'
                  ? t('Reported by phone', 'फ़ोन से सूचना')
                  : r.source === 'driver'
                    ? t('Driver update', 'चालक की सूचना')
                    : t('Assigned', 'तय हुआ')}{' '}
                · {clock(r.reported, h)}
              </b>
              <span>
                {minutes < 1
                  ? t('Just now', 'अभी')
                  : minutes < 60
                    ? minutes + t(' min ago', ' मिनट पहले')
                    : new Date(r.reported).toLocaleDateString(h ? 'hi-IN' : 'en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: 'numeric',
                        month: 'short',
                      })}
              </span>
            </>
          )}
        </div>
        {r.source === 'phone' && !fix && (
          <p>
            <strong>{r.landmark}</strong>
            <br />
            {t(
              'The driver last reported this place by phone. They may have moved.',
              'ड्राइवर ने पिछली बार फ़ोन पर यह जगह बताई थी। वे आगे बढ़ गए होंगे।',
            )}
          </p>
        )}
        {active && !fix && r.source !== 'phone' && (
          <p>
            {r.mode === 'phone'
              ? t(
                  'This driver uses a keypad phone. Wait for a phone update here. There’s no live GPS.',
                  'ड्राइवर के पास कीपैड फ़ोन है। लाइव GPS नहीं है। फ़ोन से मिली खबर यहीं दिखेगी।',
                )
              : t(
                  'No recent GPS location. You can still see the ride status.',
                  'GPS से नई जगह नहीं मिली। सवारी की स्थिति अभी भी देख सकते हैं।',
                )}
          </p>
        )}
        {fix && !fresh && (
          <p role="alert">
            {t(
              'Signal delayed. This position may be out of date.',
              'सिग्नल में देरी है। यह स्थान पुराना हो सकता है।',
            )}
          </p>
        )}
        {fresh && target && (
          <small>
            {t('Straight-line distance to ', 'सीधी दूरी • ')}
            {r.phase === 'onboard' ? r.drop : r.pickup} ·{' '}
            {(distance(fix, target) / 1000).toFixed(1)} km
          </small>
        )}
        {expired && (
          <p>
            {t(
              'Please contact booking help for a new assignment.',
              'नई सवारी के लिए बुकिंग सहायता से संपर्क करें।',
            )}
          </p>
        )}
        <div className="driverIdentity">
          <span className="rideAvatar">
            <Car size={22} />
          </span>
          <div>
            <strong>{r.driver}</strong>
            <small>{r.vehicle}</small>
          </div>
          {r.phone && active && !demo && (
            <a className="rideCall" href={'tel:' + r.phone}>
              <Phone size={15} />
              {t('Call', 'कॉल')}
            </a>
          )}
        </div>
        <div className="rideRoute">
          <div>
            <i />
            {r.pickupPin ? (
              <a
                className="text"
                href={googleSearch(coordinates(r.pickupPin))}
                target="_blank"
                rel="noreferrer"
              >
                {r.pickup} ↗
              </a>
            ) : (
              r.pickup
            )}
          </div>
          <div>
            <i />
            {r.dropPin ? (
              <a
                className="text"
                href={googleSearch(coordinates(r.dropPin))}
                target="_blank"
                rel="noreferrer"
              >
                {r.drop} ↗
              </a>
            ) : (
              r.drop
            )}
          </div>
        </div>
        <ol className="rideSteps">
          {phases.map((p) => (
            <li key={p} className={p === r.phase ? 'current' : r.marks[p] ? 'past' : ''}>
              <span>{r.marks[p] && <Check size={12} />}</span>
              {t(phaseText[p][0], phaseText[p][1])}
              <time>{r.marks[p] ? clock(r.marks[p]!, h) : ''}</time>
            </li>
          ))}
        </ol>
      </div>
    </article>
  )
}

export function GuestRide({
  id,
  access,
  h,
  matchable,
}: {
  id: string
  access: string
  h: number
  matchable: boolean
}) {
  const { state, now, error, refresh } = useTracking(id, access)
  const t = useText(h)
  return (
    <div className="stack noPrint">
      {state && !state.ride && matchable && (
        <NearbyRequest id={id} access={access} h={h} refresh={refresh} />
      )}
      {state?.ride ? (
        <RideCard ride={state.ride} h={h} now={now} offline={!!error} />
      ) : (
        !error && (
          <p className="summary">
            {state
              ? t('A driver has not been assigned yet.', 'अभी चालक तय नहीं हुआ है।')
              : t('Checking your ride…', 'सवारी की स्थिति देख रहे हैं…')}
          </p>
        )
      )}
      {error && (
        <p role="alert">
          {t(
            'Unable to refresh your ride. Check the trip status or contact support.',
            'स्थिति नहीं मिली। यात्रा की जाँच करें या सहायता लें।',
          )}
        </p>
      )}
      <button className="text" onClick={refresh}>
        {t('Refresh ride', 'सवारी फिर देखें')}
      </button>
    </div>
  )
}

export function RidePreview({
  h,
  city,
  route,
  driver,
  vehicle,
  origin,
}: {
  h: number
  city: City
  route?: Route
  driver?: string
  vehicle?: string
  origin?: Point
}) {
  const [gps, mode] = useState(!!route)
  const [stage, choose] = useState(1)
  const [playhead, seek] = useState<number | null>(null)
  const [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => seek((t) => Math.min(28, (t ?? 0) + 1)), 800)
    return () => clearInterval(timer)
  }, [playing])
  useEffect(() => {
    if (playhead === 28) play(false)
  }, [playhead])
  const step =
    playhead === null
      ? stage
      : playhead < 2
        ? 0
        : playhead < 10
          ? 1
          : playhead < 13
            ? 2
            : playhead < 28
              ? 3
              : 4
  const now = useClock()
  const t = useText(h)
  const gaya = city === 'gaya'
  const pickupPin =
    route?.from.point ?? (gaya ? { lat: 24.8035, lng: 85.0008 } : { lat: 24.6965, lng: 84.9863 })
  const dropPin =
    route?.to.point ?? (gaya ? { lat: 24.778, lng: 85.003 } : { lat: 24.6886, lng: 84.9788 })
  const start = origin ?? { lat: pickupPin.lat - 0.005, lng: pickupPin.lng + 0.002 }
  const from = step === 1 ? start : pickupPin,
    to = step === 1 ? pickupPin : dropPin
  const fraction = playhead === null ? 0 : step === 1 ? (playhead - 2) / 8 : (playhead - 13) / 15
  const here =
    playhead !== null && gps && (step === 1 || step === 3)
      ? {
          lat: from.lat + (to.lat - from.lat) * fraction,
          lng: from.lng + (to.lng - from.lng) * fraction,
        }
      : step === 2
        ? pickupPin
        : step === 3
          ? { lat: (pickupPin.lat + dropPin.lat) / 2, lng: (pickupPin.lng + dropPin.lng) / 2 }
          : start
  const pickup = gaya ? t('Gaya Junction', 'गया जंक्शन') : t('Bodh Gaya bus stand', 'बोधगया बस स्टैंड')
  const drop = gaya
    ? t('Vishnupad area', 'विष्णुपद क्षेत्र')
    : t('Great Buddha Statue area', 'विशाल बुद्ध प्रतिमा क्षेत्र')
  const show = step > 0 && step < 4
  const demo: Ride = {
    id: 'preview',
    city,
    mode: gps ? 'gps' : 'phone',
    driver: driver || t('Sample driver', 'उदाहरण चालक'),
    vehicle: vehicle || t('Auto-rickshaw', 'ऑटो रिक्शा') + ' · ' + t(label[city][0], label[city][1]),
    phone: '',
    pickup: route?.from.name || pickup,
    drop: route?.to.name || drop,
    pickupPin,
    dropPin,
    phase: phases[step],
    source: step === 0 ? 'dispatch' : gps ? 'driver' : 'phone',
    landmark:
      step === 4
        ? drop
        : step === 2
          ? pickup
          : step === 3
            ? t('Halfway to drop-off', 'आधे रास्ते पर')
            : t('Near the pickup road', 'पिकअप मार्ग के पास'),
    marks: Object.fromEntries(
      phases.slice(0, step + 1).map((v, i) => [v, now - (step - i) * 180000 - 60000]),
    ),
    reported: now - 60000,
    epoch: 0,
    expires: now + 3600000,
    ...(show
      ? gps
        ? { fix: { ...here, accuracy: 14, at: now - 9000 } }
        : { reportedPin: here }
      : {}),
  }
  return (
    <>
      <div className="summary">
        <b>{t('Preview only', 'केवल उदाहरण')}</b>
        <p>
          {t(
            'These locations and times are examples. No driver is being tracked.',
            'ये स्थान और समय उदाहरण हैं। किसी चालक को ट्रैक नहीं किया जा रहा है।',
          )}
        </p>
      </div>
      <div className="pair">
        {[false, true].map((v) => (
          <button
            key={String(v)}
            className={'chip ' + (gps === v ? 'picked' : '')}
            aria-pressed={gps === v}
            onClick={() => mode(v)}
          >
            {v ? 'GPS' : t('Keypad phone', 'कीपैड फ़ोन')}
          </button>
        ))}
      </div>
      <div className="stack">
        <label>
          {t('Ride stage', 'सवारी की स्थिति')}
          <select
            value={step}
            onChange={(e) => {
              play(false)
              seek(null)
              choose(Number(e.target.value))
            }}
          >
            {phases.map((p, i) => (
              <option key={p} value={i}>
                {t(phaseText[p][0], phaseText[p][1])}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="secondary"
        onClick={() => {
          if (playing) {
            play(false)
            return
          }
          if (playhead === null || playhead === 28) seek(0)
          play(true)
        }}
      >
        {playing
          ? t('Pause ride demo', 'डेमो रोकें')
          : playhead === 28
            ? t('Replay ride', 'दोबारा चलाएँ')
            : playhead === null
              ? t('Play ride demo', 'सवारी का डेमो चलाएँ')
              : t('Resume ride demo', 'डेमो जारी रखें')}
      </button>
      <RideCard ride={demo} h={h} now={now} demo />
      <p className="soft">
        {t(
          'For a confirmed ride, open My trips → Status & messages.',
          'पुष्टि के बाद मेरी यात्राएँ → स्थिति और संदेश खोलें।',
        )}
      </p>
    </>
  )
}
