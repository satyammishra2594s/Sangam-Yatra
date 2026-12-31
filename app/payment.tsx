'use client'
import { useText } from './i18n'
import { useEffect, useRef, useState } from 'react'
import {
  CreditCard,
  Landmark,
  Smartphone,
  ShieldCheck,
  CircleCheck,
  ArrowRight,
  LoaderCircle,
} from 'lucide-react'
import { money, type Trip } from '../lib/model'

const methods = [
  {
    id: 'UPI',
    title: ['UPI', 'यूपीआई'],
    Icon: Smartphone,
    hint: ['Demo UPI account • No PIN needed', 'डेमो यूपीआई खाता • पिन की ज़रूरत नहीं'],
  },
  {
    id: 'Card',
    title: ['Debit / credit card', 'डेबिट / क्रेडिट कार्ड'],
    Icon: CreditCard,
    hint: ['Test card •••• 4242', 'टेस्ट कार्ड •••• 4242'],
  },
  {
    id: 'Net banking',
    title: ['Net banking', 'नेट बैंकिंग'],
    Icon: Landmark,
    hint: ['Sample bank • No sign-in needed', 'डेमो बैंक • लॉगिन की ज़रूरत नहीं'],
  },
]
export type DemoReceipt = { method: string; reference: string; at: string }
export function DemoCheckout({
  trip,
  h,
  act,
}: {
  trip: Trip
  h: number
  act: (a: string, b?: object) => Promise<boolean>
}) {
  const [choice, pick] = useState('UPI')
  const [stage, set] = useState<'review' | 'pay' | 'processing' | 'failed'>('review')
  const [fail, simulate] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const t = useText(h)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )
  const method = methods.find((m) => m.id === choice) ?? methods[0]
  function pay() {
    if (timer.current) return
    set('processing')
    timer.current = setTimeout(async () => {
      timer.current = null
      if (fail) {
        simulate(false)
        set('failed')
        return
      }
      if (!(await act('accept', { method: method.id }))) set('failed')
    }, 1200)
  }
  return (
    <div className="stack">
      {stage === 'review' ? (
        <>
          <div className="summary">
            <b>{t('Purchase summary', 'खरीद विवरण')}</b>
            <p>{trip.terms}</p>
          </div>
          <button className="primary" onClick={() => set('pay')}>
            {t('Continue to payment', 'भुगतान करें')} <ArrowRight size={18} />
          </button>
          <button className="text" onClick={() => act('withdraw')}>
            {t('Cancel sample purchase', 'नमूना खरीद रद्द करें')}
          </button>
        </>
      ) : stage === 'processing' ? (
        <div className="paymentResult" role="status">
          <LoaderCircle className="spinDemo" size={44} />
          <h3>{t('Simulating payment…', 'डेमो भुगतान हो रहा है…')}</h3>
          <p>{t('No money will be taken.', 'कोई राशि नहीं कटेगी।')}</p>
        </div>
      ) : (
        <>
          {stage === 'failed' && (
            <p role="alert">
              {t(
                'Simulated payment failed. Nothing was charged. Try again or choose another method.',
                'डेमो भुगतान विफल हुआ। कोई राशि नहीं कटी। फिर से प्रयास करें या दूसरा तरीका चुनें।',
              )}
            </p>
          )}
          <div className="flex">
            <b>{t('Sample total', 'नमूना राशि')}</b>
            <h3>{money(trip.amount)}</h3>
          </div>
          {methods.map(({ id, title, hint, Icon }) => (
            <button
              key={id}
              className={'paymentOption ' + (choice === id ? 'picked' : '')}
              aria-pressed={choice === id}
              onClick={() => pick(id)}
            >
              <Icon />
              <span>
                <b>{t(title[0], title[1])}</b>
                {id === 'UPI' && <span className="preferredPay">{t('Preferred', 'पहली पसंद')}</span>}
                <small>{t(hint[0], hint[1])}</small>
              </span>
              {choice === id && <CircleCheck size={19} />}
            </button>
          ))}
          <div className="paymentNote">
            <ShieldCheck size={21} />
            {t(
              'Simulation only. No bank, payment app or card details needed.',
              'केवल डेमो। बैंक, पेमेंट ऐप या कार्ड विवरण की ज़रूरत नहीं।',
            )}
          </div>
          <button className="primary" onClick={pay}>
            {t('Simulate payment', 'डेमो भुगतान')} ·{' '}
            {method.id === 'UPI' ? t('UPI', 'यूपीआई') : method.id} · {money(trip.amount)}
          </button>
          <button className="text" onClick={() => set('review')}>
            {t('Back to summary', 'विवरण पर वापस जाएँ')}
          </button>
          <label className="check">
            <input type="checkbox" checked={fail} onChange={(e) => simulate(e.target.checked)} />
            {t('Show a failed payment and retry', 'विफल भुगतान का उदाहरण दिखाएँ')}
          </label>
        </>
      )}
    </div>
  )
}
export function Receipt({ trip, h }: { trip: Trip; h: number }) {
  const t = useText(h)
  const r = trip.demoReceipt
  if (!r) return null
  return (
    <div className="paymentResult">
      <CircleCheck size={43} />
      <h3>{t('Demo payment successful', 'डेमो भुगतान सफल')}</h3>
      <b>{t('₹0 charged · No real reservation', '₹0 कटे • वास्तविक बुकिंग नहीं')}</b>
      <div className="block stack">
        <div className="flex">
          <small>{t('Sample amount', 'नमूना राशि')}</small>
          <strong>{money(trip.amount)}</strong>
        </div>
        <div className="flex">
          <small>{t('Method', 'माध्यम')}</small>
          {r.method}
        </div>
        <div className="flex">
          <small>{t('Demo reference', 'डेमो संदर्भ')}</small>
          {r.reference}
        </div>
        <small>
          {new Date(r.at).toLocaleString(h ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })} IST
        </small>
      </div>
    </div>
  )
}
