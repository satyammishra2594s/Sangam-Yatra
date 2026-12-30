'use client'
import { useState } from 'react'
import { Utensils, Footprints, Car, Languages, Phone, MessageCircle } from 'lucide-react'
import { canGuide, mealMap, mealStops, savedMeals, type MealStop } from '../lib/meals'
import type { Trip, Plan, Offer } from '../lib/model'
import './meal-guide.css'

export function MealGuide({
  p,
  h,
  offers,
  trip,
  demo,
  ask,
}: {
  p: Plan
  h: number
  offers?: Offer[]
  trip?: Trip
  demo: boolean
  ask?: () => void
}) {
  const t = (en: string, hi: string) => (h ? hi : en)
  const stops = trip ? savedMeals(trip) : mealStops(p, offers || [])
  if (!stops.length || trip?.status === 'cancelled') return null
  const ready = trip?.status === 'confirmed'
  const complete = trip?.status === 'completed'
  return (
    <section className="mealGuide stack">
      <h3>
        <Utensils size={21} />
        {t('Where do I get my meal?', 'खाना कहाँ मिलेगा?')}
      </h3>
      {demo && (
        <small>
          {t(
            'Sample locations only. No food will be prepared.',
            'नमूना स्थान हैं। असली भोजन तैयार नहीं होगा।',
          )}
        </small>
      )}
      {stops.map((s) => (
        <MealStep key={s.index} {...{ p, h, s, trip, demo }} />
      ))}
      {!ready && !complete && (
        <small>
          {t(
            'Wait for booking confirmation before leaving. Check the address and serving time in your quote.',
            'निकलने से पहले बुकिंग की पुष्टि का इंतज़ार करें। प्रस्ताव में पता और समय जाँचें।',
          )}
        </small>
      )}
      {ask && !complete && (
        <button type="button" className="text noPrint" onClick={ask}>
          <MessageCircle size={17} />
          {t('Ask about my meal', 'भोजन के बारे में पूछें')}
        </button>
      )}
      {ready && (
        <small>
          {t(
            'Find this again in My trips → Status & messages. Save a screenshot for offline use.',
            'दोबारा देखने के लिए मेरी यात्राएँ → स्थिति व संदेश खोलें। ऑफलाइन के लिए स्क्रीनशॉट रख लें।',
          )}
        </small>
      )}
    </section>
  )
}
function MealStep({
  p,
  h,
  s,
  trip,
  demo,
}: {
  p: Plan
  h: number
  s: MealStop
  trip?: Trip
  demo: boolean
}) {
  const [show, toggle] = useState(false)
  const item = p.items[s.index]
  if (!item) return null
  const t = (en: string, hi: string) => (h ? hi : en)
  const room = item.choice?.dining === 'room'
  const pickup = item.choice?.dining === 'pickup'
  const go = canGuide(item, s, trip)
  const here = p.city === 'gaya' ? t('Gaya', 'गया') : t('Bodh Gaya', 'बोधगया')
  const where = [s.address, here, t('Bihar', 'बिहार')].filter(Boolean).join(', ')
  const mode = room
    ? t('Room service', 'कमरे में सेवा')
    : pickup
      ? t('Takeaway', 'पैक कराएँ')
      : item.category === 'package'
        ? t('Package meal', 'पैकेज का भोजन')
        : t('Dine in', 'रेस्टोरेंट में')
  const saved = trip && ['confirmed', 'completed', 'quoted', 'accepted'].includes(trip.status)
  const guide = room
    ? t(
        'Stay in your room. Confirm your room number privately with hotel reception and ask when to expect delivery.',
        'कमरे में रहें। होटल रिसेप्शन को निजी तौर पर कमरा नंबर बताएँ और खाना पहुँचने का समय पूछें।',
      )
    : pickup
      ? t(
          'Go to the takeaway counter. Show your reference and check the dishes before leaving.',
          'पार्सल काउंटर पर बुकिंग नंबर दिखाएँ। जाने से पहले व्यंजन जाँच लें।',
        )
      : t(
          'Show your booking reference at the entrance and ask where to sit.',
          'प्रवेश पर बुकिंग नंबर दिखाकर बैठने की जगह पूछें।',
        )
  return (
    <article className="stack mealStep">
      <small>
        {mode} · {item.name.split(' · ')[0] || t('Requested meal', 'माँगा गया भोजन')}
      </small>
      <strong>{s.place || t('Kitchen to be confirmed', 'रेस्टोरेंट की पुष्टि बाकी है')}</strong>
      {(s.address || s.point) && <span>{where}</span>}
      {s.entrance && !room && <span>{s.entrance}</span>}
      {s.when && (
        <b>
          {saved ? t('Meal time', 'भोजन का समय') : t('Requested time', 'अनुरोधित समय')} · {s.when}{' '}
          IST
        </b>
      )}
      {room && s.entrance && saved && !demo && (
        <small>
          {t('Hotel instructions', 'होटल के निर्देश')} · {s.entrance}
        </small>
      )}
      {trip?.status === 'confirmed' && (
        <>
          <b>
            {t('Booking reference', 'बुकिंग नंबर')} · {trip.ref}
          </b>
          {(!s.place || (!room && !go) || !s.when) && (
            <strong>
              {t(
                'Missing details? Ask support to confirm the exact place and time first.',
                'जानकारी अधूरी है। पहले सहायता टीम से जगह और समय की पुष्टि करें।',
              )}
            </strong>
          )}
          {(room || go) && <p>{guide}</p>}
          {go && (
            <>
              <div className="chips noPrint">
                <a
                  className="chip"
                  rel="noreferrer"
                  target="_blank"
                  href={mealMap(s, p.city, 'walking')}
                >
                  <Footprints size={17} />
                  {t('Walk', 'पैदल')}
                </a>
                <a
                  className="chip"
                  rel="noreferrer"
                  target="_blank"
                  href={mealMap(s, p.city, 'driving')}
                >
                  <Car size={17} />
                  {t('By road', 'सड़क मार्ग')}
                </a>
              </div>
              <small>
                {demo
                  ? t(
                      'Google Maps preview only. Do not travel to this sample address.',
                      'यह Google Maps का नमूना है। यहाँ न जाएँ।',
                    )
                  : t(
                      'Google Maps opens with your destination. Choose your starting point and check the route.',
                      'Google Maps पर मंज़िल खुलेगी। अपना शुरुआती स्थान चुनकर रास्ता जाँचें।',
                    )}
              </small>
              <button
                type="button"
                className="secondary noPrint"
                aria-expanded={show}
                onClick={() => toggle(!show)}
              >
                <Languages size={19} />
                {show
                  ? t('Hide destination card', 'कार्ड छिपाएँ')
                  : t('Show driver in Hindi', 'ड्राइवर को दिखाएँ')}
              </button>
              {show && (
                <div lang="hi" className="mealDriver">
                  <small>{demo ? 'सिर्फ़ डेमो · यहाँ न जाएँ' : 'कृपया मुझे यहाँ पहुँचा दीजिए।'}</small>
                  <b>
                    {s.driverHi || [s.place, s.address, s.entrance].filter(Boolean).join(' · ')}
                  </b>
                  <div>{p.city === 'gaya' ? 'गया' : 'बोधगया'}, बिहार</div>
                  {s.driverHi && <small>{s.place}</small>}
                </div>
              )}
            </>
          )}
          {s.phone && !demo && (
            <a className="text noPrint" href={'tel:' + s.phone}>
              <Phone size={15} />
              {t('Call the kitchen', 'रेस्टोरेंट को कॉल करें')} · {s.phone}
            </a>
          )}
        </>
      )}
      {!trip && (
        <small>
          {room
            ? t(
                'Delivery to your hotel room. Confirm the room with reception.',
                'कमरे में भोजन मिलेगा। रिसेप्शन से कमरा तय करें।',
              )
            : pickup
              ? t('Collect at the takeaway counter.', 'पार्सल काउंटर से लें।')
              : t('Eat at the venue.', 'रेस्टोरेंट में भोजन करें।')}
        </small>
      )}
    </article>
  )
}
