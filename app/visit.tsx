'use client'
import { useText } from './i18n'
import { ArrowRight } from 'lucide-react'
import { label, services, type Category, type City, type Plan } from '../lib/model'
import { reasonsFor, visitFor, visitLabels, type Purpose, type Visit } from '../lib/visit'
import { SymbolIcon } from './ui'
import './visit.css'

export function PurposeChecks({
  city,
  h,
  value,
  change,
  full = false,
}: {
  city: City
  h: number
  value: Visit
  change: (visit: Visit) => void
  full?: boolean
}) {
  const t = useText(h)
  const hints: Record<Purpose, string> = {
    pinddaan: t(
      'Arrange a family ritual with a priest and puja supplies.',
      'पंडा जी और पूजा सामग्री के साथ पिंडदान की व्यवस्था।',
    ),
    tourism: t(
      'Explore local sights with an optional guide.',
      'दर्शनीय स्थल देखें। गाइड अपनी इच्छा से चुनें।',
    ),
    local: t(
      'Take an auto or Toto between any two local stops.',
      'किसी भी दो स्थानीय जगहों के बीच ऑटो या टोटो लें।',
    ),
    temples: t(
      'Visit the Mahabodhi Temple and nearby monasteries.',
      'महाबोधि मंदिर और आसपास के मठों में दर्शन करें।',
    ),
  }
  return (
    <fieldset className={'visitChecks ' + (full ? 'full' : 'compact')}>
      <legend>{t('What brings you here?', 'आप क्यों आए हैं?')}</legend>
      <p>{t('Select all that apply', 'एक से ज़्यादा चुन सकते हैं')}</p>
      <div>
        {reasonsFor(city).map((r) => {
          const checked = value.reasons.includes(r)
          return (
            <label key={r} className={'pickVisit ' + (checked ? 'on' : '')}>
              <input
                type="checkbox"
                aria-label={t(visitLabels[r][0], visitLabels[r][1])}
                checked={checked}
                onChange={() => {
                  const reasons = checked
                    ? value.reasons.filter((x) => x !== r)
                    : [...value.reasons, r]
                  change(visitFor(city, reasons))
                }}
              />
              <span>
                {t(visitLabels[r][0], visitLabels[r][1])}
                {full && <small>{hints[r]}</small>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
export function ChooseVisit({
  p,
  h,
  value,
  change,
  begin,
}: {
  p: Plan
  h: number
  value: Visit
  change: (v: Visit) => void
  begin: () => void
}) {
  const t = useText(h)
  const { cards } = value
  const removed = p.items
    .filter((i) => i.category !== 'package' && !cards.includes(i.category))
    .map((i) => i.name || t(label[i.category][0], label[i.category][1]))
  const names: Record<Category, string> = {
    stay: t('Accommodation', 'ठहरना'),
    panda: t('Panda (priest)', 'पंडा जी'),
    ride: t(label.ride[0], label.ride[1]),
    meal: t(label.meal[0], label.meal[1]),
    guide: t(label.guide[0], label.guide[1]),
    kit: t(label.kit[0], label.kit[1]),
  }
  return (
    <div className="visitIntro stack">
      <PurposeChecks full city={p.city} h={h} value={value} change={change} />
      <fieldset className="chooseServices">
        <legend>{t('Which services do you need?', 'कौन सी सेवाएँ चाहिए?')}</legend>
        <small>
          {t(
            'Choose any combination. You can skip a service later.',
            'अपनी पसंद की सेवाएँ चुनें। बाद में भी छोड़ सकते हैं।',
          )}
        </small>
        <div>
          {services(p.city).map((c) => (
            <label key={c} className={'pickVisit ' + (cards.includes(c) ? 'on' : '')}>
              <input
                type="checkbox"
                aria-label={names[c]}
                checked={cards.includes(c)}
                onChange={() =>
                  change(
                    visitFor(
                      p.city,
                      value.reasons,
                      cards.includes(c) ? cards.filter((x) => x !== c) : [...cards, c],
                    ),
                  )
                }
              />
              <SymbolIcon kind={c} />
              <span>{names[c]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {removed.length > 0 && (
        <small role="status">
          {t('Left out of this plan', 'इस योजना से बाहर')} · {removed.join(', ')}.{' '}
          {t(
            'Your cart changes only when you choose Review cart.',
            'कार्ट तभी बदलेगा जब आप कार्ट देखें चुनेंगे।',
          )}
        </small>
      )}
      {p.items.some((i) => i.category === 'package') && (
        <small>{t('Existing packages stay in your cart.', 'पहले से चुने पैकेज कार्ट में रहेंगे।')}</small>
      )}
      <button className="primary" disabled={!cards.length} onClick={begin}>
        {t('Continue', 'आगे बढ़ें')}{' '}
        {cards.length > 0 &&
          '· ' + cards.length + t(cards.length === 1 ? ' service' : ' services', ' सेवाएँ')}{' '}
        <ArrowRight size={18} />
      </button>
    </div>
  )
}
