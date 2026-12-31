'use client'
import { Language, useText } from './i18n'
import { describe, group } from '../lib/travel'
import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  X,
  BedDouble,
  CarFront,
  ConciergeBell,
  MapPinned,
  ShoppingBasket,
  PackageOpen,
  ArrowLeft,
  Minus,
  Plus,
} from 'lucide-react'
import {
  preferences,
  type Plan,
  type City,
  today,
  timeLabel,
  hasStay,
  label,
  type Category,
  type Trip,
  money,
} from '../lib/model'
export function Mark() {
  return (
    <svg
      viewBox="0 0 58 52"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M29 34Q13 22 29 4Q45 22 29 34ZM29 34C15 34 9 24 9 12Q17 12 22 18M29 34C43 34 49 24 49 12Q41 12 36 18M2 22Q7 33 20 33M56 22Q51 33 38 33M3 41C20 30 36 51 55 39M3 48C21 38 35 57 55 46" />
    </svg>
  )
}
export function SymbolIcon({ kind }: { kind: Category | 'package' }) {
  if (kind === 'panda')
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M16 14C8 13 15 6 16 2C19 8 23 12 16 14M2 17H30C28 28 6 28 2 17ZM11 29H21M16 26V29" />
      </svg>
    )
  const Icon = {
    stay: BedDouble,
    ride: CarFront,
    meal: ConciergeBell,
    guide: MapPinned,
    kit: ShoppingBasket,
    package: PackageOpen,
  }[kind]
  return <Icon aria-hidden="true" />
}
export function Sheet({
  title,
  children,
  quick,
  onClose,
  onBack,
  h = 0,
}: {
  title: string
  children: ReactNode
  quick?: ReactNode
  onClose: () => void
  onBack?: () => void
  h?: number
}) {
  const t = useText(h)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      d?.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="sheet">
        <header className="sheethead">
          {onBack && (
            <button className="round" onClick={onBack} aria-label={t('Back', 'पीछे')}>
              <ArrowLeft />
            </button>
          )}
          <h2>{title}</h2>
          <button className="round" onClick={onClose} aria-label={t('Close', 'बंद करें')}>
            <X />
          </button>
        </header>
        {quick}
        <div className="sheetbody">{children}</div>
      </div>
    </dialog>
  )
}
export function Step({
  title,
  value,
  onChange,
  min = 1,
  max = 30,
}: {
  title: string
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
}) {
  return (
    <div className="flex step">
      <b>{title}</b>
      <div className="flex">
        <button
          type="button"
          disabled={value <= min}
          aria-label={'− ' + title}
          onClick={() => onChange(value - 1)}
          className="round"
        >
          <Minus size={17} />
        </button>
        <strong>{value}</strong>
        <button
          type="button"
          disabled={value >= max}
          aria-label={'+ ' + title}
          className="round"
          onClick={() => onChange(value + 1)}
        >
          <Plus size={17} />
        </button>
      </div>
    </div>
  )
}
export function Dates({
  p,
  change,
  h,
}: {
  p: Plan
  change: (a: Partial<Plan>) => void
  h: number
}) {
  const t = useText(h)
  return (
    <div className="pair">
      <label>
        {t('Check-in', 'चेक-इन')}
        <input
          required
          type="date"
          min={today()}
          max="2099-12-31"
          value={p.start}
          onChange={(e) => {
            const start = e.target.value
            const next =
              start && start < '2099-12-31'
                ? new Date(Date.parse(start) + 86400000).toISOString().slice(0, 10)
                : start
            change({ start, end: start && p.end > start ? p.end : next })
          }}
        />
      </label>
      <label>
        {t('Check-out', 'चेक-आउट')}
        <input
          required
          type="date"
          min={p.start || today()}
          max="2099-12-31"
          value={p.end}
          onChange={(e) => change({ end: e.target.value })}
        />
      </label>
    </div>
  )
}
export function People({
  p,
  change,
  h,
}: {
  p: Plan
  change: (a: Partial<Plan>) => void
  h: number
}) {
  const t = useText(h)
  return (
    <>
      <Step
        title={t('People', 'व्यक्ति')}
        value={p.adults + p.children}
        onChange={(n) => change({ adults: Math.min(50, n), children: Math.max(n - 50, 0) })}
        max={90}
      />
      <small>
        {t('Count everyone travelling, including children.', 'साथ आने वाले बच्चों को भी गिनें।')}
      </small>
    </>
  )
}
export function Budget({
  p,
  change,
  h,
  budgets = preferences.budgets,
}: {
  budgets?: number[]
  p: Plan
  change: (a: Partial<Plan>) => void
  h: number
}) {
  const t = useText(h)
  return (
    <>
      <label>
        {t('About how much for everyone (₹)?', 'सब मिलाकर लगभग कितने रुपये (₹)?')}
        <input
          type="number"
          min="0"
          max="10000000"
          placeholder={t('Skip budget', 'बजट छोड़ें')}
          value={p.budget || ''}
          onChange={(e) =>
            change({ budget: Math.min(1e7, Math.max(0, Math.floor(Number(e.target.value)))) })
          }
        />
      </label>
      <small>
        {t(
          'Leave it blank to skip. We can suggest options a little above or below this amount.',
          'चाहें तो खाली छोड़ें। हम इससे थोड़ा कम या ज़्यादा के विकल्प सुझा सकते हैं।',
        )}
      </small>
      <div className="chips">
        {[...budgets, 0].map((v) => (
          <button
            type="button"
            className={v === p.budget ? 'chip picked' : 'chip'}
            key={v}
            onClick={() => change({ budget: v })}
          >
            {v ? money(v) : t('Skip budget', 'बजट छोड़ें')}
          </button>
        ))}
      </div>
    </>
  )
}
export function TripSummary({ p, h }: { p: Plan; h: number }) {
  const t = useText(h)
  const locale = useContext(Language)
  return (
    <div className="summary">
      <b>{t(label[p.city][0], label[p.city][1])}</b> · {t(group(p, h), group(p, h))}
      {hasStay(p) && p.start && (
        <>
          {' '}
          · {t('Stay', 'ठहरना')} · {timeLabel(p, h, locale)}
        </>
      )}
      {p.budget ? ' · ' + t('Around ', 'लगभग ') + money(p.budget) : ''}
      <div>
        {p.items
          .map(
            (it) =>
              (it.name || t(label[it.category][0], label[it.category][1])) +
              (it.qty > 1 ? ' × ' + it.qty : '') +
              (describe(it, h, t) ? ' (' + describe(it, h, t) + ')' : ''),
          )
          .join(' · ')}
      </div>
    </div>
  )
}
export function Thread({
  trip,
  h,
  send,
  admin = false,
  demo = false,
}: {
  trip: Trip
  h: number
  send: (text: string) => Promise<boolean>
  admin?: boolean
  demo?: boolean
}) {
  const t = useText(h)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <>
      <div className="thread">
        {trip.notes.map((m, i) => (
          <div className={(m.author === 'owner') === admin ? 'bubble mine' : 'bubble'} key={i}>
            <small>
              {m.author === 'owner' ? 'Sangam Yatra' : t('Traveller', 'यात्री')} ·{' '}
              {new Date(m.at).toLocaleString(h ? 'hi-IN' : 'en-IN', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </small>
            <p>
              {demo && m.author === 'owner'
                ? t('Demo reply · Message received.', 'डेमो जवाब · संदेश मिला।')
                : m.text}
            </p>
          </div>
        ))}
      </div>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!draft.trim() || busy) return
          setBusy(true)
          try {
            if (await send(draft)) setDraft('')
          } finally {
            setBusy(false)
          }
        }}
      >
        <label>
          {admin ? 'Reply' : t('Message support', 'संदेश भेजें')}
          <textarea
            maxLength={1400}
            required
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button className="secondary" disabled={busy}>
          {t('Send message', 'भेजें')}
        </button>
      </form>
    </>
  )
}
export function CityButtons({
  city,
  h,
  select,
}: {
  city: City
  h: number
  select: (c: City) => void
}) {
  const t = useText(h)
  return (
    <div className="pair">
      {(['gaya', 'bodh'] as City[]).map((c) => (
        <button
          className={'tile ' + (c === city ? 'picked' : '')}
          aria-pressed={c === city}
          key={c}
          onClick={() => select(c)}
        >
          <span className={'photo ' + c} />
          <b>{t(label[c][0], label[c][1])}</b>
        </button>
      ))}
    </div>
  )
}
