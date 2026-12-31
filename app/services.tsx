'use client'
import { offerDetails } from './languages'
import { useText } from './i18n'
import { MealGuide } from './meal-guide'
import { useState, useEffect } from 'react'
import { ArrowRight, LocateFixed, Utensils, Check, Navigation, MapPinned } from 'lucide-react'
import {
  type Item,
  type Plan,
  type Offer,
  offerItem,
  generic,
  nights,
  lineCost,
  money,
  label,
} from '../lib/model'
import {
  type Choice,
  type Place,
  type Route,
  placeName,
  places,
  usualRoute,
  km,
  validRoute,
  near,
  locations,
  lodging,
  group,
} from '../lib/travel'
import type { Point } from '../lib/ride'
import { RidePin } from './ride-pin'
import { googleRoute, coordinates } from '../lib/google-maps'
import { Step, Dates, SymbolIcon } from './ui'
import { directions } from '../lib/itinerary'
import './services.css'
type Props = {
  p: Plan
  h: number
  offers: Offer[]
  original: Item
  hotel?: string
  demo: boolean
  commit: (item: Item, patch?: Partial<Plan>, more?: boolean) => void
  inspect: (o: Offer) => void
  openDemo: () => void
  mode?: 'step' | 'local'
  action?: string
  localRide?: () => void
}
function Locate({ h, set }: { h: number; set: (q: Point, accuracy: number) => void }) {
  const t = useText(h)
  const [status, note] = useState('')
  const [locating, busy] = useState(false)
  function locate() {
    const fail = () => {
      busy(false)
      note(
        t(
          'Can’t find your location. Choose a nearby place or tap the map.',
          'आपकी जगह नहीं मिली। पास की जगह चुनें या नक्शे पर दबाएँ।',
        ),
      )
    }
    if (!navigator.geolocation) return fail()
    busy(true)
    note(t('Locating…', 'खोज रहे हैं…'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        busy(false)
        note('')
        set(
          { lat: +coords.latitude.toFixed(5), lng: +coords.longitude.toFixed(5) },
          coords.accuracy,
        )
      },
      fail,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }
  return (
    <>
      <button type="button" className="text locateBtn" disabled={locating} onClick={locate}>
        <LocateFixed size={17} />
        {t('Use my location', 'मेरा स्थान इस्तेमाल करें')}
      </button>
      {status && <small role="status">{status}</small>}
    </>
  )
}
function range(m: number, h: number, t: ReturnType<typeof useText>) {
  return !Number.isFinite(m)
    ? t('Distance unavailable', 'दूरी नहीं मिली')
    : m < 1000
      ? m + (h ? ' मी' : ' m')
      : (m / 1000).toFixed(1) + (h ? ' किमी' : ' km')
}
function RouteFields({
  h,
  p,
  route,
  change,
  offers,
  editing,
}: {
  editing: (state: boolean) => void
  h: number
  p: Plan
  route: Route
  change: (r: Route) => void
  offers: Offer[]
}) {
  const t = useText(h)
  type Target = {
    key: 'from' | 'to'
    mode: 'map' | 'google' | 'gps'
    gps?: Point & { accuracy: number }
  }
  const [pick, setPick] = useState<Target>()
  function mark(next?: Target) {
    setPick(next)
    editing(!!next)
  }
  const stay = lodging(p, offers)
  const list = [...places[p.city]]
  const seen = new Set(list.map((l) => l.name))
  for (const o of [stay, ...offers]) {
    if (!o || !o.active || o.city !== p.city || !['meal', 'stay'].includes(o.category)) continue
    const name = o.category === 'meal' ? o.restaurant || o.name : o.name
    const { point } = locations(o, offers)
    if (point && !seen.has(name)) {
      seen.add(name)
      list.push({ name, point })
    }
  }
  return (
    <div className="routeEditor stack">
      <small>
        {t(
          'Choose a place from each list or set it on the map. Check both stops before choosing a ride.',
          'सूची या नक्शे से दोनों जगहें चुनें। सवारी चुनने से पहले दोनों जाँच लें।',
        )}
      </small>
      {(['from', 'to'] as const).map((key) => {
        const pickup = key === 'from'
        const title = pickup ? t('Pickup', 'कहाँ से') : t('Drop-off', 'कहाँ तक')
        const standard = list.some(
          (x) =>
            x.name === route[key].name && coordinates(x.point) === coordinates(route[key].point),
        )
        return (
          <div key={key} className="rideStop">
            <label>
              <span>
                <i className={key} />
                {title}
              </span>
              <select
                aria-label={title}
                value={standard ? route[key].name : ''}
                onChange={(e) => {
                  const item = list.find((x) => x.name === e.target.value)
                  if (item) {
                    change({ ...route, [key]: item })
                    mark()
                  } else if (e.target.value)
                    mark({ key, mode: e.target.value === 'google' ? 'google' : 'map' })
                }}
              >
                {!standard && <option value="">{route[key].name}</option>}
                {list.map((x) => (
                  <option key={x.name} value={x.name}>
                    {placeName(x.name, t)}
                  </option>
                ))}
                <option value="pin">{t('Choose a point on the map', 'नक्शे से चुनें')}</option>
                <option value="google">
                  {t('Paste a Google Maps link', 'Google Maps लिंक डालें')}
                </option>
              </select>
            </label>
            {!standard && !route[key].name.includes(coordinates(route[key].point)) && (
              <small dir="ltr">{coordinates(route[key].point)}</small>
            )}
            <div className="stopTools">
              {pickup ? (
                <Locate
                  h={h}
                  set={(q, accuracy) => mark({ key, mode: 'gps', gps: { ...q, accuracy } })}
                />
              ) : (
                <button
                  type="button"
                  className="text"
                  onClick={() => {
                    mark()
                    change({ ...route, from: route.to, to: route.from })
                  }}
                >
                  {t('Swap stops', 'जगह बदलें')}
                </button>
              )}
              <button
                type="button"
                className="text"
                onClick={() =>
                  mark(pick?.key === key && pick.mode === 'map' ? undefined : { key, mode: 'map' })
                }
              >
                <MapPinned size={15} />
                {pickup
                  ? t('Set pickup on map', 'नक्शे पर पिकअप चुनें')
                  : t('Set drop-off on map', 'नक्शे पर मंज़िल चुनें')}
              </button>
              <button
                type="button"
                className="text"
                aria-label={'Google Maps · ' + title}
                onClick={() =>
                  mark(
                    pick?.key === key && pick.mode === 'google'
                      ? undefined
                      : { key, mode: 'google' },
                  )
                }
              >
                Google Maps
              </button>
            </div>
            {pick?.key === key && (
              <RidePin
                key={key + pick.mode + JSON.stringify(pick.gps)}
                current={route[key]}
                city={p.city}
                h={h}
                pickup={pickup}
                mode={pick.mode}
                gps={pick.gps}
                close={() => mark()}
                onUse={(place) => {
                  change({ ...route, [key]: place })
                  mark()
                }}
              />
            )}
          </div>
        )
      })}
      <div className="pair">
        {[false, true].map((v) => (
          <button
            type="button"
            className={'chip ' + (route.returnTrip === v ? 'picked' : '')}
            aria-pressed={route.returnTrip === v}
            key={String(v)}
            onClick={() => change({ ...route, returnTrip: v })}
          >
            {v ? t('Round trip', 'आना-जाना') : t('One way', 'एक तरफ़')}
          </button>
        ))}
      </div>
      {!pick && validRoute(route) && (
        <div className="flex">
          <b aria-live="polite">
            {t(group(p, h), group(p, h))} · ≈ {km(route).toFixed(1)} km
          </b>
          <a className="text" href={googleRoute(route)} rel="noreferrer" target="_blank">
            <Navigation size={15} />
            {t('See route in Google Maps', 'Google Maps में रास्ता देखें')}
          </a>
        </div>
      )}
      <small>
        {t(
          'We add 30% to the direct distance to estimate the route. Road distance and fare may change. Sending a request shares your pins with the ride team.',
          'हम सीधी दूरी में 30% जोड़कर रास्ते का अंदाज़ा लगाते हैं। सड़क की दूरी और किराया बदल सकते हैं। अनुरोध भेजने पर सवारी टीम आपकी चुनी जगहें देखेगी।',
        )}
      </small>
    </div>
  )
}
export function ServiceBuilder({
  p,
  h,
  offers,
  original,
  demo,
  commit,
  inspect,
  openDemo,
  hotel,
  mode,
  action,
  localRide,
}: Props) {
  const t = useText(h)
  const cat = original.category
  const all = offers.filter((o) => o.category === cat && o.city === p.city && o.active)
  const booked = lodging(p, offers)
  const [atHotel, checkIn] = useState(hotel || original.choice?.existingHotel || '')
  const stay =
    booked ||
    offers.find((o) => o.id === atHotel && o.category === 'stay' && o.city === p.city && o.active)
  const size = p.adults + p.children
  const [stayDates, changeDates] = useState({ start: p.start, end: p.end })
  const dates = { ...p, ...stayDates }
  const defaults = usualRoute(p.city)
  const [route, setRoute] = useState<Route>(
    () =>
      original.choice?.route || {
        ...defaults,
        ...(stay?.point ? { to: { name: stay.name, point: stay.point } } : {}),
      },
  )
  const [choice, update] = useState<Choice>(original.choice || {})
  const [selected, select] = useState(original.id)
  const [query, search] = useState('')
  const [filter, setFilter] = useState(hotel || original.choice?.dining === 'room' ? 'stay' : 'all')
  const [origin, setOrigin] = useState<Place>(() =>
    stay?.point ? { name: stay.name, point: stay.point } : places[p.city][0],
  )
  const [custom, customize] = useState(false)
  const [diningOnly, dining] = useState(false)
  const [notice, show] = useState('')
  const merge = (c: Choice) => update((old) => ({ ...old, ...c }))
  useEffect(() => {
    if (!mode && original.id && document.querySelector('.customEditor'))
      document.querySelector('.customEditor')?.scrollIntoView({ block: 'start' })
  }, [])
  const current = all.find((x) => x.id === selected)
  const ride = cat === 'ride',
    meal = cat === 'meal',
    guide = cat === 'guide',
    room = cat === 'stay'
  const [pinOpen, editing] = useState(false)
  const valid = !ride || (!pinOpen && validRoute(route))
  const eligible = !!(current?.roomService && stay && current.hotelId === stay.id)
  const rooms =
    current?.unit === 'night'
      ? Math.max(choice.rooms || 0, Math.ceil(size / current.capacity))
      : undefined
  const c: Choice = {
    ...choice,
    ...(ride ? { route } : {}),
    ...(room ? { rooms: current ? rooms : choice.rooms } : {}),
    ...(meal
      ? {
          plates: choice.plates || size,
          existingHotel: !booked && eligible && choice.dining === 'room' ? stay?.id : undefined,
          dining:
            choice.dining === 'room' && !eligible ? 'restaurant' : choice.dining || 'restaurant',
        }
      : {}),
    ...(guide
      ? {
          language: choice.language || current?.languages?.split(',')[0] || 'Hindi',
          hours: choice.hours || current?.duration || 1,
        }
      : {}),
  }
  const line: Item = {
    ...(current ? offerItem(current) : generic(cat === 'package' ? 'stay' : cat)),
    qty: original.qty,
    choice: c,
  }
  const cost = current ? lineCost(current, dates, line) : 0
  const nearby = near(offers, p.city, origin.point).filter(
    ({ o }) =>
      (filter !== 'stay' || (!!stay && o.hotelId === stay.id)) &&
      (filter !== 'outside' || !o.hotelId) &&
      [o.name, o.restaurant, o.info, offerDetails(o, t), o.location]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const kitchens = new Map<string, typeof nearby>()
  for (const row of nearby) {
    const key = [
      row.o.restaurant || row.hotel?.name,
      row.address,
      row.o.hotelId,
      row.point?.lat,
      row.point?.lng,
    ].join('|')
    kitchens.set(key, [...(kitchens.get(key) || []), row])
  }

  const hasMenu = (o: Offer) =>
    offers.some((d) => d.category === 'meal' && d.active && d.hotelId === o.id)
  function choose(o: Offer) {
    select(o.id)
    customize(false)
    show('')
    update({
      ...choice,
      rooms: undefined,
      language: undefined,
      hours: undefined,
      dining: meal && o.roomService && stay?.id === o.hotelId && stay ? 'room' : undefined,
    })
    requestAnimationFrame(() =>
      document.querySelector('.customEditor')?.scrollIntoView({ block: 'start' }),
    )
  }
  function save(more = false) {
    if (!valid) return
    const value =
      meal && current
        ? { ...line, name: current.name + (current.restaurant ? ' · ' + current.restaurant : '') }
        : line
    commit(value, room ? { start: dates.start, end: dates.end } : undefined, more)
    if (more) {
      document.querySelector('dialog')?.scrollTo({ top: 0 })
      show(
        (mode === 'step' ? t('Added to plan', 'योजना में जोड़ा') : t('Added to cart', 'कार्ट में जोड़ा')) +
          ' · ' +
          line.name,
      )
      select('')
      update({})
    }
  }
  const options = all
    .filter((x) => !diningOnly || hasMenu(x))
    .sort((a, b) => (ride ? ridePriceFor(a) - ridePriceFor(b) : 0))
  function ridePriceFor(o: Offer) {
    return lineCost(o, p, { ...offerItem(o), choice: { route } })
  }
  return (
    <div className="stack builder">
      {ride && localRide && (
        <button type="button" className="secondary" onClick={localRide}>
          {t('Just need a ride? Choose an auto or Toto', 'सिर्फ़ सवारी चाहिए? ऑटो या टोटो चुनें')}
          <ArrowRight size={17} />
        </button>
      )}
      {ride && (
        <RouteFields
          p={p}
          h={h}
          offers={offers}
          route={route}
          change={setRoute}
          editing={editing}
        />
      )}
      {ride && pinOpen && (
        <small role="status">
          {t('Confirm or cancel the pin to continue.', 'आगे बढ़ने के लिए जगह पक्की करें या रद्द करें।')}
        </small>
      )}
      {ride && !pinOpen && !valid && (
        <p role="alert">
          {t(
            'Change one stop. The two places must be 50 m to 200 km apart and in the service area.',
            'एक जगह बदलें। दोनों जगहें सेवा क्षेत्र में हों और दूरी 50 मीटर से 200 किमी हो।',
          )}
        </p>
      )}
      {room && (
        <>
          <Dates p={dates} h={h} change={(a) => changeDates((old) => ({ ...old, ...a }))} />
          {dates.start && dates.end && dates.end < dates.start && (
            <p role="alert">
              {t(
                'Check-out must be on or after check-in.',
                'जाने की तारीख आने की तारीख से पहले नहीं हो सकती।',
              )}
            </p>
          )}
          <div className="flex">
            <b>
              {t(group(p, h), group(p, h))} · {Math.max(nights(dates), 1)}{' '}
              {t(nights(dates) > 1 ? 'nights' : 'night', 'रात')}
            </b>
            <label className="check">
              <input
                type="checkbox"
                checked={diningOnly}
                onChange={(e) => dining(e.target.checked)}
              />
              {t('Has a restaurant', 'रेस्टोरेंट वाला होटल')}
            </label>
          </div>
        </>
      )}
      {meal && (
        <>
          <label>
            {t('Find food near', 'आसपास का भोजन')}
            <select
              value={origin.name}
              onChange={(e) => {
                const place = places[p.city].find((x) => x.name === e.target.value)
                if (place) setOrigin(place)
                else if (stay?.point) setOrigin({ name: stay.name, point: stay.point })
              }}
            >
              {stay?.point && (
                <option value={stay.name}>
                  {t('My stay', 'मेरा होटल')} · {stay.name}
                </option>
              )}
              {!places[p.city].some((x) => x.name === origin.name) &&
                origin.name !== stay?.name && <option value={origin.name}>{origin.name}</option>}
              {places[p.city].map((x) => (
                <option key={x.name} value={x.name}>
                  {placeName(x.name, t)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex">
            <Locate
              h={h}
              set={(point) => setOrigin({ name: t('My position', 'मेरा स्थान'), point })}
            />
            <small>
              {t(
                'Direct distance. The road may be longer.',
                'यह सीधी दूरी है। सड़क का रास्ता लंबा हो सकता है।',
              )}
            </small>
          </div>
          <input
            type="search"
            aria-label={t('Find a dish or restaurant', 'व्यंजन या रेस्टोरेंट खोजें')}
            placeholder={t('Find a dish or restaurant', 'व्यंजन या रेस्टोरेंट खोजें')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="chips">
            {[
              ['all', 'Nearest first', 'सबसे नज़दीक'],
              ['stay', 'From my stay', 'मेरे होटल से'],
              ['outside', 'Local restaurants', 'स्थानीय रेस्टोरेंट'],
            ].map(([k, en, hi]) => (
              <button
                type="button"
                key={k}
                onClick={() => setFilter(k)}
                className={'chip ' + (filter === k ? 'picked' : '')}
              >
                {t(en, hi)}
              </button>
            ))}
          </div>
          {filter === 'stay' && !booked && (
            <>
              <label>
                {t('Where are you staying?', 'कहाँ ठहरे हैं?')}
                <select
                  value={atHotel}
                  onChange={(e) => {
                    checkIn(e.target.value)
                    const place = offers.find((o) => o.id === e.target.value)
                    if (place?.point) setOrigin({ name: place.name, point: place.point })
                    select('')
                    update({})
                  }}
                >
                  <option value="">{t('Select your hotel', 'होटल चुनें')}</option>
                  {offers
                    .filter(
                      (o) => o.active && o.category === 'stay' && o.city === p.city && hasMenu(o),
                    )
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </select>
              </label>
              <small>
                {t(
                  'You’re adding food only. The hotel will check you’re staying there before delivery.',
                  'सिर्फ़ खाना जोड़ा जाएगा। भेजने से पहले होटल जाँचेगा कि आप वहाँ ठहरे हैं।',
                )}
              </small>
            </>
          )}
          {notice && <b role="status">{notice}</b>}
        </>
      )}
      {!all.length && !mode && (
        <div className="summary stack">
          <b>
            {t(
              'No options listed here yet. Tell us what you need below.',
              'अभी विकल्प नहीं हैं। नीचे अपनी ज़रूरत लिखें।',
            )}
          </b>
          {!demo && (
            <button className="secondary" onClick={openDemo}>
              {t('See demo choices and prices', 'डेमो में विकल्प और कीमतें देखें')}
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      )}
      {meal && all.length > 0 && (
        <>
          {!kitchens.size && (
            <p>
              {t(
                'No matches. Try another name or change the filter.',
                'कुछ नहीं मिला। दूसरा नाम खोजें या विकल्प बदलें।',
              )}
            </p>
          )}
          {[...kitchens].map(([key, rows]) => {
            const name =
              rows[0].o.restaurant ||
              rows[0].hotel?.name ||
              rows[0].address ||
              t('Local kitchen', 'स्थानीय रसोई')
            const { metres, address, point, hotel } = rows[0]
            return (
              <article key={key} className="menuCard">
                <div className="menuHeading">
                  <Utensils size={18} />
                  <div>
                    <strong>{name}</strong>
                    <small>
                      {hotel?.name || address} · {range(metres, h, t)}
                    </small>
                  </div>
                  {(point || address) && (
                    <a
                      className="round"
                      aria-label={t('Directions to ', 'रास्ता ') + name}
                      href={
                        point
                          ? 'https://www.google.com/maps/dir/?api=1&destination=' +
                            point.lat +
                            ',' +
                            point.lng
                          : directions(address!)
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Navigation size={17} />
                    </a>
                  )}
                </div>
                {rows.map(({ o }) => (
                  <button
                    className={'dish ' + (selected === o.id ? 'isChoice' : '')}
                    key={o.id}
                    onClick={() => choose(o)}
                  >
                    <span>
                      {o.name}
                      {o.roomService && stay && o.hotelId === stay.id && (
                        <small>{t('Room service available', 'कमरे में भोजन उपलब्ध')}</small>
                      )}
                    </span>
                    <b>{money(o.price)}</b>
                    {selected === o.id ? <Check size={16} /> : <ArrowRight size={16} />}
                  </button>
                ))}
              </article>
            )
          })}
        </>
      )}
      {!meal && diningOnly && !options.length && (
        <p>
          {t(
            'No menus found. Turn off the restaurant filter to see other stays.',
            'मेन्यू नहीं मिला। बाकी जगहें देखने के लिए रेस्टोरेंट का निशान हटाएँ।',
          )}
        </p>
      )}
      {ride && options.length > 0 && <h3>{t('Choose a vehicle', 'वाहन चुनें')}</h3>}
      {!meal &&
        options.map((o) => (
          <button
            key={o.id}
            className={'servicePick ' + (selected === o.id ? 'isChoice' : '')}
            disabled={ride && !valid}
            onClick={() => choose(o)}
          >
            {o.image ? (
              <img src={o.image} alt="" referrerPolicy="no-referrer" />
            ) : (
              <SymbolIcon kind={o.category} />
            )}
            <span>
              <strong>{o.name}</strong>
              {ride && o.vehicle === 'erickshaw' && !/toto/i.test(o.name) && (
                <small>{t('Toto · Electric rickshaw', 'टोटो · ई-रिक्शा')}</small>
              )}
              <small>
                {ride
                  ? o.capacity +
                    t(' seats', ' सीट') +
                    ' · ' +
                    money(o.price) +
                    (o.perKm
                      ? ' + ' + money(o.perKm) + '/km'
                      : ' ' + t(label[o.unit][0], label[o.unit][1]))
                  : guide
                    ? o.languages || offerDetails(o, t)
                    : offerDetails(o, t)}
              </small>
              {room && (
                <small>
                  {money(o.price)} {t(label[o.unit][0], label[o.unit][1])}
                  {o.unit === 'night' ? ' · ' + o.capacity + t(' per room', ' प्रति कमरा') : ''}
                </small>
              )}
              {room && hasMenu(o) && (
                <small className="hasFood">
                  <Utensils size={14} />
                  {o.restaurant || t('On-site dining', 'होटल में भोजन')}
                </small>
              )}
            </span>
            <span className="pickPrice">
              <b>
                {ride && !valid
                  ? '—'
                  : money(
                      lineCost(o, dates, { ...offerItem(o), choice: ride ? { route } : undefined }),
                    )}
              </b>
              <small>
                {ride
                  ? t('estimated fare', 'लगभग किराया')
                  : guide
                    ? (o.duration || 1) + ' h'
                    : t('stay total', 'कुल')}
              </small>
            </span>
          </button>
        ))}
      {mode !== 'local' && (!demo || !all.length) && (
        <button
          className="text"
          onClick={() => {
            customize(true)
            select('')
            update({})
          }}
        >
          {meal
            ? t('Request another dish', 'दूसरा व्यंजन माँगें')
            : t('Describe what you need', 'अपनी ज़रूरत बताएँ')}
        </button>
      )}
      {(current || custom || !all.length) && (
        <form
          className="customEditor stack"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="flex">
            <h3>{current?.name || t(label[cat][0], label[cat][1])}</h3>
            {current && !mode && (
              <button className="text" type="button" onClick={() => inspect(current)}>
                {t('See profile', 'विवरण देखें')}
              </button>
            )}
          </div>
          {current && <small>{offerDetails(current, t)}</small>}
          {room && (
            <>
              {current?.unit === 'bed' ? (
                <b>
                  {size} {t('beds', 'बेड')}
                </b>
              ) : (
                <Step
                  title={t('Rooms', 'कमरे')}
                  min={current ? Math.ceil(size / current.capacity) : 1}
                  max={90}
                  value={rooms || choice.rooms || 1}
                  onChange={(rooms) => merge({ rooms })}
                />
              )}
              <small>
                {Math.max(1, nights(dates))} {t(nights(dates) > 1 ? 'nights' : 'night', 'रात')} ·{' '}
                {t('Change your stay dates above.', 'ठहरने की तारीखें ऊपर बदलें।')}
              </small>
            </>
          )}
          {meal && (
            <>
              <Step
                title={t('Plates', 'प्लेट')}
                value={c.plates!}
                max={90}
                onChange={(plates) => merge({ plates })}
              />
              <label>
                {t('How will you get your food?', 'खाना कैसे लेंगे?')}
                <select
                  value={c.dining}
                  onChange={(e) => merge({ dining: e.target.value as Choice['dining'] })}
                >
                  <option value="restaurant">{t('Eat at the restaurant', 'रेस्टोरेंट में खाएँ')}</option>
                  <option value="pickup">{t('Pick up my food', 'खुद लेकर जाएँ')}</option>
                  {eligible && (
                    <option value="room">{t('Deliver to my room', 'कमरे में पहुँचाएँ')}</option>
                  )}
                </select>
              </label>
            </>
          )}
          {guide && (
            <>
              <label>
                {t('Guide language', 'गाइड की भाषा')}
                <select
                  aria-label={t('Guide language', 'गाइड की भाषा')}
                  value={c.language}
                  onChange={(e) => merge({ language: e.target.value })}
                >
                  {(current?.languages || 'Hindi, English, Bengali, Magahi').split(',').map((x) => (
                    <option key={x}>{x.trim()}</option>
                  ))}
                </select>
              </label>
              <Step
                title={t('Hours', 'घंटे')}
                min={current?.duration || 1}
                max={12}
                value={c.hours!}
                onChange={(hours) => merge({ hours })}
              />
              {current && (
                <small>
                  {money(current.price)} {t('per block of', 'प्रति')} {current.duration || 1}{' '}
                  {t('hour(s)', 'घंटे')}
                </small>
              )}
            </>
          )}
          {ride && current && (
            <b>
              {Math.ceil(size / current.capacity)} × {current.name}
            </b>
          )}
          {(!ride || mode !== 'local') && (
            <label>
              {room
                ? t('Arrival time', 'आगमन समय')
                : meal
                  ? t('Meal time', 'भोजन का समय')
                  : ride
                    ? t('Pickup time (optional)', 'पिकअप समय (वैकल्पिक)')
                    : t('Meeting time (optional)', 'मिलने का समय (वैकल्पिक)')}
              <input
                type="time"
                value={choice.time || ''}
                onChange={(e) => merge({ time: e.target.value })}
              />
            </label>
          )}
          {meal && <MealGuide p={{ ...p, items: [line] }} h={h} demo={demo} offers={offers} />}
          <label>
            {meal
              ? t('What would you like to eat? Any foods to avoid?', 'क्या खाना है? क्या नहीं खाना है?')
              : guide
                ? t('Places to visit & meeting point', 'दर्शनीय स्थल और मिलने की जगह')
                : ride
                  ? t('Pickup details or luggage', 'पिकअप या सामान की जानकारी')
                  : t('Room preferences', 'कमरे की पसंद')}
            <input
              value={choice.notes || ''}
              onChange={(e) => merge({ notes: e.target.value })}
              maxLength={180}
              required={meal && !current}
            />
          </label>
          <button
            className="primary"
            disabled={!valid || (room && !!dates.start && !!dates.end && dates.end < dates.start)}
          >
            {action || t('Save to cart', 'कार्ट में रखें')} ·{' '}
            {cost ? money(cost) : t('Price pending', 'कीमत बाकी है')}
            <ArrowRight size={18} />
          </button>
          {meal && current && (
            <button type="button" className="secondary" onClick={() => save(true)}>
              {t('Add & keep browsing', 'जोड़ें और मेन्यू देखें')}
            </button>
          )}
        </form>
      )}
    </div>
  )
}
