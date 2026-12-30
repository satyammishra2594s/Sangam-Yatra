'use client'
import { useState } from 'react'
import { ArrowUpRight, MapPin, Printer, Share2, Plus } from 'lucide-react'
import { cities, label, money, type City, type Plan, type Saved, type Offer } from '../lib/model'
import { directions, familyText, landmarks, orderedStops } from '../lib/itinerary'
import { TripSummary } from './ui'

export function Directions({ city, h }: { city: City; h: number }) {
  const [where, set] = useState(city)
  const [start, origin] = useState('')
  return (
    <>
      <div className="chips">
        {cities.map((c) => (
          <button
            key={c}
            className={'chip ' + (where === c ? 'picked' : '')}
            aria-pressed={where === c}
            onClick={() => set(c)}
          >
            {label[c][h]}
          </button>
        ))}
      </div>
      <label className="stack">
        {h ? 'कहाँ से चलना है' : 'Starting point'}
        <select value={start} onChange={(e) => origin(e.target.value)}>
          <option value="">{h ? 'Google Maps में चुनें' : 'Choose in Google Maps'}</option>
          {[...landmarks.gaya, ...landmarks.bodh].map((k) => (
            <option value={k[0]} key={k[0]}>
              {k[h]}
            </option>
          ))}
        </select>
      </label>
      <h3>{h ? 'मंज़िल चुनें' : 'Choose a destination'}</h3>
      {landmarks[where]
        .filter((k) => k[0] !== start)
        .map((k) => (
          <a
            className="row"
            href={directions(k[0], start)}
            key={k[0]}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin />
            {k[h]}
            <ArrowUpRight />
          </a>
        ))}
      <small>
        {h
          ? 'रास्ते Google Maps में खुलेंगे। भीड़ के समय मार्ग बदल सकते हैं। स्थानीय निर्देश मानें।'
          : 'Directions open in Google Maps. Crowds can change access routes. Follow local directions on arrival.'}
      </small>
    </>
  )
}
export function Itinerary({
  h,
  carts,
  trips,
  offers,
  plan,
  maps,
}: {
  h: number
  carts: Record<City, Plan>
  trips: Saved[]
  offers: Offer[]
  plan: (c: City) => void
  maps: () => void
}) {
  const t = (a: string, b: string) => (h ? b : a)
  const choices = (city: City) => {
    const unique: Plan[] = []
    for (const p of [carts[city], ...trips.map((s) => s.plan).filter((p) => p.city === city)]) {
      if (p.items.length && !unique.some((v) => JSON.stringify(v) === JSON.stringify(p)))
        unique.push(p)
    }
    return unique
  }
  const [selected, choose] = useState({ gaya: 0, bodh: 0 })
  const [copy, show] = useState('')
  const [copied, done] = useState(false)
  const stops = orderedStops(
    cities.flatMap((c) =>
      choices(c)
        .slice()
        .filter((_, i) => i === selected[c]),
    ),
  )
  const text = familyText(stops, h)
  const overlap = stops.length === 2 && stops[1].start && stops[0].end > stops[1].start
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ text })
        return
      }
      await navigator.clipboard.writeText(text)
      done(true)
    } catch (e) {
      if ((e as Error).name !== 'AbortError') show(text)
    }
  }
  return (
    <>
      <div className="stack noPrint">
        <p>
          {t(
            'Choose one plan per city from your carts or saved trips. The earliest arrival appears first.',
            'हर शहर के लिए कार्ट या सहेजी हुई यात्रा चुनें। पहले पहुँचने वाला शहर पहले दिखेगा।',
          )}
        </p>
        {cities.map((c) => {
          const list = choices(c)
          return list.length ? (
            <label key={c}>
              {label[c][h]}
              <select
                value={selected[c]}
                onChange={(e) => {
                  choose({ ...selected, [c]: Number(e.target.value) })
                  show('')
                  done(false)
                }}
              >
                <option value="-1">{t('Skip this city', 'शामिल न करें')}</option>
                {list.map((p, i) => (
                  <option key={i} value={i}>
                    {i + 1} · {p.start || t('Undated', 'तिथि तय नहीं')} · {p.adults + p.children}{' '}
                    {t('people', 'व्यक्ति')} · {p.items.length} {t('items', 'सेवाएँ')}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button key={c} className="secondary" onClick={() => plan(c)}>
              <Plus size={18} />
              {t('Plan for ', 'योजना बनाएं • ')}
              {label[c][h]}
            </button>
          )
        })}
      </div>
      {stops.length > 0 && (
        <>
          <div className="stack routeSheet">
            <h3>Sangam Yatra</h3>
            <p>
              {t(
                'Travel plan only. Confirm prices, availability and pickup points before leaving.',
                'यह यात्रा योजना है। निकलने से पहले दर, उपलब्धता और पिकअप स्थान की पुष्टि करें।',
              )}
            </p>
            {overlap && (
              <p role="alert">
                {t(
                  'Your travel dates overlap. Check both plans.',
                  'दोनों यात्राओं की तारीखें मिल रही हैं। कृपया जाँचें।',
                )}
              </p>
            )}
            {stops.map((p) => (
              <article key={p.city} className="block">
                <TripSummary p={p} h={h} />
                <b>{p.start ? p.start + ' – ' + p.end : t('Dates to decide', 'तिथि तय नहीं')}</b>
                {p.items
                  .map((i) => offers.find((o) => o.id === i.id && o.city === p.city))
                  .filter((o) => o?.location)
                  .map(
                    (o) =>
                      o && (
                        <a
                          className="row"
                          target="_blank"
                          rel="noreferrer"
                          key={o.id}
                          href={directions(o.location)}
                        >
                          {o.name} · {o.location}
                          <ArrowUpRight />
                        </a>
                      ),
                  )}
                <small>{t('Local landmarks', 'प्रमुख स्थान')}</small>
                {landmarks[p.city].map((k) => (
                  <a
                    className="maplink"
                    target="_blank"
                    rel="noreferrer"
                    href={directions(k[0])}
                    key={k[0]}
                  >
                    {k[h]}
                    <ArrowUpRight size={16} />
                  </a>
                ))}
              </article>
            ))}
            {stops.length === 2 && stops.every((p) => p.budget > 0) && (
              <b>
                {t('Approx. combined budget', 'अनुमानित संयुक्त बजट')} ·{' '}
                {money(stops[0].budget + stops[1].budget)}
              </b>
            )}
          </div>
          <div className="noPrint stack">
            <button className="primary" onClick={() => window.print()}>
              <Printer size={18} />
              {t('Print or save as PDF', 'प्रिंट करें या PDF सहेजें')}
            </button>
            <button className="secondary" onClick={share}>
              <Share2 size={18} />
              {t('Share itinerary', 'यात्रा साझा करें')}
            </button>
            {copied && <p role="status">{t('Itinerary copied', 'योजना कॉपी हुई')}</p>}
            {copy && <textarea value={copy} readOnly onFocus={(e) => e.target.select()} />}
          </div>
        </>
      )}
      <button className="secondary noPrint" onClick={maps}>
        <MapPin size={18} />
        {t('Get directions', 'रास्ता देखें')}
      </button>
    </>
  )
}
