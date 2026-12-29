'use client'
import { useEffect, useState } from 'react'
import type { Trip, Saved } from '../lib/model'
import { request, label, money } from '../lib/model'
import { TripSummary, Thread } from './ui'
export function Booking({ saved, h }: { saved: Saved; h: number }) {
  const [trip, show] = useState<Trip>(),
    [err, warn] = useState(''),
    [qr, code] = useState(''),
    [busy, working] = useState(false)
  const say = (a: string, b: string) => (h ? b : a)
  const payload = { id: saved.id, key: saved.key }
  async function act(action: string, body: object = {}) {
    if (busy) return false
    working(true)
    warn('')
    try {
      show(await request<Trip>(action, { ...payload, version: trip?.version, ...body }))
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
    if (trip && ['confirmed', 'completed'].includes(trip.status)) {
      import('qrcode')
        .then((q) => q.toDataURL(location.origin + '/verify?id=' + saved.id, { width: 184 }))
        .then(code)
        .catch(() => code(''))
    }
  }, [trip?.status, saved.id])
  return (
    <>
      <div className="flex">
        <b>{trip?.ref || 'SY-' + saved.id.split('-')[0].toUpperCase()}</b>
        <button className="text" disabled={busy} onClick={() => act('read')}>
          {say('Refresh', 'फिर देखें')}
        </button>
      </div>
      {err && <p role="alert">{err}</p>}
      {trip && (
        <>
          <h3>{label[trip.status][h]}</h3>
          <TripSummary p={trip.plan} h={h} />
          {trip.status === 'requested' && (
            <p>
              {say(
                'Awaiting availability and pricing. Nothing has been booked yet.',
                'उपलब्धता और दर की प्रतीक्षा है। बुकिंग अभी नहीं हुई है।',
              )}
            </p>
          )}
          {trip.amount > 0 && (
            <article className="block">
              <b>
                {say('Quoted total', 'कुल प्रस्ताव')} · {money(trip.amount)}
              </b>
              <p>{trip.terms}</p>
            </article>
          )}
          {trip.status === 'quoted' && (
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
          {['requested', 'quoted'].includes(trip.status) && (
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
              <p>
                {say(
                  'Send any date change or cancellation request below.',
                  'तारीख बदलने या रद्द करने के लिए नीचे संदेश भेजें।',
                )}
              </p>
              {qr && (
                <img
                  src={qr}
                  width="130"
                  height="130"
                  alt={say('Verify this trip', 'यात्रा सत्यापन')}
                />
              )}
              <button className="secondary noPrint" onClick={() => window.print()}>
                {say('Print or save confirmation', 'पुष्टि सहेजें या प्रिंट करें')}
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
          <div className="noPrint stack">
            <Thread trip={trip} h={h} send={(text) => act('message', { text })} />
          </div>
        </>
      )}
    </>
  )
}
