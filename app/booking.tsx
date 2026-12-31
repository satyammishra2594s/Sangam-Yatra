'use client'
import { useText } from './i18n'
import { MealGuide } from './meal-guide'
import { useEffect, useState, useRef } from 'react'
import { DemoCheckout, Receipt } from './payment'
import { DemoMatch } from './matching'
import { GuestRide } from './ride-view'
import { includesRide } from '../lib/ride'
import type { Trip, Saved } from '../lib/model'
import { request, label, money } from '../lib/model'
import { TripSummary, Thread } from './ui'
export function Booking({
  saved,
  h,
  demo = false,
  orderFood,
}: {
  saved: Saved
  h: number
  demo?: boolean
  orderFood?: () => void
}) {
  const [trip, show] = useState<Trip>(),
    [err, warn] = useState(''),
    [qr, code] = useState(''),
    [busy, working] = useState(false)
  const head = useRef<HTMLDivElement>(null)
  const help = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (demo) head.current?.closest('dialog')?.scrollTo(0, 0)
  }, [demo, trip?.status])
  const say = useText(h)
  const payload = { id: saved.id, key: saved.key }
  async function act(action: string, body: object = {}) {
    if (busy) return false
    working(true)
    warn('')
    try {
      show(await request<Trip>(action, { ...payload, h, version: trip?.version, ...body }))
      return true
    } catch {
      warn(say('Could not update. Refresh to see the latest status.', 'बदलाव नहीं हुआ। फिर से जाँचें।'))
      return false
    } finally {
      working(false)
    }
  }
  useEffect(() => {
    act('read')
  }, [saved.id])
  useEffect(() => {
    if (!demo && trip && ['confirmed', 'completed'].includes(trip.status)) {
      import('qrcode')
        .then((q) => q.toDataURL(location.origin + '/verify?id=' + saved.id, { width: 184 }))
        .then(code)
        .catch(() => code(''))
    }
  }, [trip?.status, saved.id])
  return (
    <>
      <div ref={head} className="flex">
        <b>{trip?.ref || 'SY-' + saved.id.split('-')[0].toUpperCase()}</b>
        <button className="text" disabled={busy} onClick={() => act('read')}>
          {say('Refresh', 'फिर देखें')}
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      {trip && (
        <>
          {demo && trip.demoReceipt ? (
            <Receipt trip={trip} h={h} />
          ) : (
            <h3>{say(label[trip.status][0], label[trip.status][1])}</h3>
          )}
          <MealGuide
            p={trip.plan}
            h={h}
            trip={trip}
            demo={demo}
            ask={() => {
              help.current?.scrollIntoView({ block: 'center' })
              help.current?.querySelector('textarea')?.focus({ preventScroll: true })
            }}
          />
          <TripSummary p={trip.plan} h={h} />
          {trip.status === 'confirmed' && orderFood && (
            <button className="secondary noPrint" onClick={orderFood}>
              {say('Order from my stay', 'होटल से भोजन मँगाएँ')}
            </button>
          )}
          {trip.status === 'confirmed' &&
            saved.key &&
            includesRide(trip) &&
            (demo ? (
              <details className="noPrint trackPreview">
                <summary>{say('Track sample ride', 'नमूना सवारी देखें')}</summary>
                <div className="stack">
                  <DemoMatch trip={trip} h={h} />
                </div>
              </details>
            ) : (
              <GuestRide
                matchable={trip.plan.items.some(
                  (i) => i.category === 'ride' && !!i.choice?.route && !!i.id,
                )}
                id={saved.id}
                access={saved.key}
                h={h}
              />
            ))}
          {demo && trip.status === 'confirmed' && (
            <button className="primary noPrint" onClick={() => act('demoComplete')}>
              {say('Finish sample trip & review', 'यात्रा पूरी कर समीक्षा दें')}
            </button>
          )}
          {trip.status === 'requested' && (
            <p>
              {say(
                'Awaiting availability and pricing. Nothing has been booked yet.',
                'उपलब्धता और दर की प्रतीक्षा है। बुकिंग अभी नहीं हुई है।',
              )}
            </p>
          )}
          {demo && trip.status === 'quoted' && <DemoCheckout trip={trip} h={h} act={act} />}
          {trip.amount > 0 && !(demo && trip.status === 'quoted') && (
            <article className="block">
              <b>
                {say('Quoted total', 'कुल प्रस्ताव')} · {money(trip.amount)}
              </b>
              <p>{trip.terms}</p>
            </article>
          )}
          {!demo && trip.status === 'quoted' && (
            <button disabled={busy} className="primary" onClick={() => act('accept')}>
              {say('Accept quote and terms', 'दर और शर्तें स्वीकार करें')}
            </button>
          )}
          {trip.status === 'accepted' && (
            <p>
              {say(
                'Quote accepted. Awaiting final confirmation.',
                'प्रस्ताव स्वीकार हुआ। अंतिम पुष्टि की प्रतीक्षा है।',
              )}
            </p>
          )}
          {!demo && ['requested', 'quoted'].includes(trip.status) && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                if (confirm(say('Withdraw this request?', 'अनुरोध वापस लें?'))) act('withdraw')
              }}
            >
              {say('Withdraw request', 'अनुरोध वापस लें')}
            </button>
          )}
          {['confirmed', 'completed'].includes(trip.status) && (
            <>
              {!demo && (
                <p>
                  {say(
                    'Send any changes or cancellation requests below.',
                    'बदलाव या रद्द करने के लिए नीचे संदेश भेजें।',
                  )}
                </p>
              )}
              {qr && (
                <img
                  src={qr}
                  width="130"
                  height="130"
                  alt={say('Verify this trip', 'यात्रा सत्यापन')}
                />
              )}
              <button className="secondary noPrint" onClick={() => window.print()}>
                {demo
                  ? say('Print demo receipt', 'डेमो रसीद प्रिंट करें')
                  : say('Print or save confirmation', 'पुष्टि सहेजें या प्रिंट करें')}
              </button>
            </>
          )}
          {trip.status === 'completed' && !trip.rating && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                act('review', { rating: Number(f.get('stars')), review: f.get('review') })
              }}
            >
              <label>
                {say('Rate this trip', 'यात्रा की रेटिंग')}
                <select name="stars">
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option value={n} key={n}>
                      {'★'.repeat(n)}
                    </option>
                  ))}
                </select>
              </label>
              <textarea aria-label="Review" maxLength={1400} required name="review" />
              <button className="secondary">{say('Submit review', 'समीक्षा भेजें')}</button>
            </form>
          )}
          {trip.rating && (
            <p>
              {'★'.repeat(trip.rating)} {trip.review}
            </p>
          )}
          <div ref={help} className="noPrint stack">
            <Thread trip={trip} h={h} send={(text) => act('message', { text })} />
          </div>
        </>
      )}
    </>
  )
}
