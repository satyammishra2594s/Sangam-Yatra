'use client'
import { useText } from './i18n'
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
  const t = useText(h)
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
            'Demo only. No food will be prepared. Please don’t go to this address.',
            'सिर्फ़ डेमो है। खाना नहीं बनेगा। इस पते पर न जाएँ।',
          )}
        </small>
      )}
      {stops.map((s) => (
        <MealStep key={s.index} {...{ p, h, s, trip, demo }} />
      ))}
      {!demo && !ready && !complete && (
        <small>
          {t(
            'Wait for confirmation before you go. Check the place and meal time here first.',
            'पुष्टि होने के बाद ही जाएँ। पहले यहाँ जगह और खाने का समय जाँचें।',
          )}
        </small>
      )}
      {ask && !complete && (
        <button type="button" className="text noPrint" onClick={ask}>
          <MessageCircle size={17} />
          {t('Write a message about my meal', 'खाने के बारे में संदेश लिखें')}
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
  const t = useText(h)
  if (!item) return null
  const room = item.choice?.dining === 'room'
  const pickup = item.choice?.dining === 'pickup'
  const go = canGuide(item, s, trip)
  const here = p.city === 'gaya' ? t('Gaya', 'गया') : t('Bodh Gaya', 'बोधगया')
  const where = [s.address, here, t('Bihar', 'बिहार')].filter(Boolean).join(', ')
  const mode = room
    ? t('Room service', 'कमरे में सेवा')
    : pickup
      ? t('Pick up my food', 'खुद लेकर जाएँ')
      : item.category === 'package'
        ? t('Package meal', 'पैकेज का भोजन')
        : t('Eat at the restaurant', 'रेस्टोरेंट में खाएँ')
  const saved = trip && ['confirmed', 'completed', 'quoted', 'accepted'].includes(trip.status)
  const entrance =
    demo && s.entrance && !room
      ? t('Main entrance, ground floor, counter 2', 'मुख्य द्वार से अंदर, भूतल पर काउंटर २')
      : s.entrance
  const guide = room
    ? t(
        'Stay in your room. Confirm your room number privately with hotel reception and ask when to expect delivery.',
        'कमरे में रहें। होटल रिसेप्शन को निजी तौर पर कमरा नंबर बताएँ और खाना पहुँचने का समय पूछें।',
      )
    : pickup
      ? t(
          'Show your booking number at the pickup counter. Check your food before you leave.',
          'पार्सल काउंटर पर बुकिंग नंबर दिखाएँ। जाने से पहले खाना जाँच लें।',
        )
      : t(
          'Show your booking number at the entrance and ask where to sit.',
          'अंदर जाते समय बुकिंग नंबर दिखाएँ और पूछें कि कहाँ बैठना है।',
        )
  return (
    <article className="stack mealStep">
      <small>
        {mode} · {item.name.split(' · ')[0] || t('Requested meal', 'माँगा गया भोजन')}
      </small>
      <strong>{s.place || t('Restaurant details pending', 'रेस्टोरेंट की जानकारी बाकी है')}</strong>
      {(s.address || s.point) && <span>{where}</span>}
      {entrance && !room && <span>{entrance}</span>}
      {s.when && (
        <b>
          {trip && ['confirmed', 'completed'].includes(trip.status)
            ? t('Meal time', 'भोजन का समय')
            : t('Requested time', 'अनुरोधित समय')}{' '}
          · {s.when} IST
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
                'Place or time missing? Message us here before you leave.',
                'जगह या समय नहीं दिख रहा? निकलने से पहले यहीं संदेश भेजें।',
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
                  {t('Walking route', 'पैदल रास्ता')}
                </a>
                <a
                  className="chip"
                  rel="noreferrer"
                  target="_blank"
                  href={mealMap(s, p.city, 'driving')}
                >
                  <Car size={17} />
                  {t('Driving route', 'गाड़ी का रास्ता')}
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
                  : t('Show the driver this address in Hindi', 'ड्राइवर को हिंदी में पता दिखाएँ')}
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
