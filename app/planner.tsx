'use client'
import { offerDetails } from './languages'
import { useText } from './i18n'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowLeft, Check, ChevronDown, ShoppingBag } from 'lucide-react'
import {
  type Category,
  type Offer,
  type Plan,
  type Item,
  label,
  estimate,
  generic,
  offerItem,
  money,
  match,
  stayDatesOnly,
} from '../lib/model'
import { group, lodging, describe } from '../lib/travel'
import { People, Budget, SymbolIcon, Step } from './ui'
import { ServiceBuilder } from './services'
import { demoPlan } from '../lib/demo'

function Ceremony({
  kind,
  h,
  offers,
  current,
  save,
}: {
  kind: 'panda' | 'kit'
  h: number
  offers: Offer[]
  current?: Item
  save: (item: Item) => void
}) {
  const t = useText(h)
  const [item, pick] = useState<Item | undefined>(
    current || (!offers.length ? generic(kind) : undefined),
  )
  const [notes, write] = useState(current?.choice?.notes || '')
  return (
    <>
      {offers.map((o) => (
        <button
          key={o.id}
          className={'servicePick ' + (o.id === item?.id ? 'isChoice' : '')}
          aria-pressed={item?.id === o.id}
          onClick={() => {
            pick(offerItem(o))
            requestAnimationFrame(() =>
              document.querySelector('.ceremonyDetails')?.scrollIntoView({ block: 'nearest' }),
            )
          }}
        >
          {o.image ? (
            <img src={o.image} alt="" referrerPolicy="no-referrer" />
          ) : (
            <SymbolIcon kind={kind} />
          )}
          <span>
            <strong>{o.name}</strong>
            <small>{offerDetails(o, t)}</small>
            {o.location && <small>{o.location}</small>}
          </span>
          <span className="pickPrice">
            <b>{money(o.price)}</b>
            <small>{t(label[o.unit][0], label[o.unit][1])}</small>
          </span>
        </button>
      ))}
      {!offers.length && (
        <small>
          {t(
            'No options listed yet. Tell us what you need below.',
            'अभी कोई विकल्प नहीं है। नीचे अपनी ज़रूरत लिखें।',
          )}
        </small>
      )}
      {item && (
        <div className="stack block ceremonyDetails">
          <Step
            title={kind === 'panda' ? t('Ceremonies', 'पूजा') : t('Kits', 'किट')}
            value={item.qty}
            onChange={(qty) => pick({ ...item, qty })}
          />
          <label>
            {kind === 'panda'
              ? t(
                  'Preferred language or ritual details (optional)',
                  'भाषा या पूजा की जानकारी (वैकल्पिक)',
                )
              : t('Items you need (optional)', 'ज़रूरी सामग्री (वैकल्पिक)')}
            <input value={notes} onChange={(e) => write(e.target.value)} maxLength={180} />
          </label>
          <button
            className="primary"
            onClick={() =>
              save({ ...item, choice: notes.trim() ? { notes: notes.trim() } : undefined })
            }
          >
            {t('Save & continue', 'सहेजें और आगे बढ़ें')}
            <ArrowRight size={18} />
          </button>
        </div>
      )}
    </>
  )
}
export function PlanDeck({
  p,
  h,
  offers,
  demo,
  budgets,
  steps,
  step,
  flip,
  edit,
  finish,
  preview,
  addStep,
}: {
  p: Plan
  h: number
  offers: Offer[]
  demo: boolean
  budgets: number[]
  steps: Category[]
  step: number
  addStep: (kind: Category) => void
  flip: (n: number) => void
  edit: (p: Plan) => void
  finish: (p: Plan) => void
  preview: () => void
}) {
  const t = useText(h)
  const [direction, turn] = useState(1)
  const [error, warn] = useState('')
  const [settings, expand] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    head.current?.closest('dialog')?.scrollTo({ top: 0 })
    head.current?.focus({ preventScroll: true })
    warn('')
  }, [step])
  const kind = steps[step] as Category | undefined
  const hotel = lodging(p, offers)
  const options = offers.filter((o) => o.city === p.city && o.active && o.category === kind)
  const picked = p.items.filter((i) => i.category === kind)
  const cost = estimate(p, offers)
  const title = (c?: Category) =>
    c === 'panda'
      ? t('Pinddaan with a priest', 'पंडा जी से पिंडदान')
      : c === 'stay'
        ? t('Places to stay', 'ठहरने की जगह')
        : c === 'ride'
          ? t('Your ride', 'आपकी सवारी')
          : c
            ? t(label[c][0], label[c][1])
            : t('Review your choices', 'योजना जाँचें')
  const hints: Record<Category, string> = {
    stay: t(
      'Choose a hotel or a dharamshala (guest house for pilgrims). Only your stay needs dates.',
      'होटल या धर्मशाला चुनें। तारीखें सिर्फ़ ठहरने के लिए हैं।',
    ),
    panda: t(
      'A Panda is a local priest who helps families perform Pinddaan, a Hindu ritual to honour ancestors. Any extra offering is voluntary.',
      'पंडा जी पूर्वजों के लिए पिंडदान कराने में सहायता करते हैं। अतिरिक्त दक्षिणा आपकी इच्छा पर है।',
    ),
    ride: t(
      'Choose a pickup and destination, then compare fares in Indian rupees. A Toto is an electric rickshaw.',
      'पिकअप और मंज़िल चुनें, फिर किराया देखें। टोटो एक ई-रिक्शा है।',
    ),
    meal: hotel
      ? hotel.name +
        ' · ' +
        t(
          'Find food nearby or choose “From my stay” if your hotel has a menu.',
          'आसपास खाना खोजें। होटल का मेन्यू हो तो “मेरे होटल से” चुनें।',
        )
      : t(
          'Find nearby restaurants or order from a hotel where you already have a room.',
          'आसपास भोजन खोजें या जिस होटल में ठहरे हैं वहाँ से मँगाएँ।',
        ),
    kit: t(
      'Ask your priest what they bring before you choose supplies.',
      'सामग्री चुनने से पहले पंडा जी से पूछें कि वे क्या लाएँगे।',
    ),
    guide: t(
      'Choose a guide if you want help exploring the area.',
      'स्थानीय जानकारी के लिए गाइड चुन सकते हैं।',
    ),
  }
  function move(next: number) {
    turn(next < step ? -1 : 1)
    expand(false)
    flip(next)
  }
  function keep(item?: Item, patch: Partial<Plan> = {}, more = false) {
    let items = p.items.filter(
      (i) =>
        i.category !== kind ||
        (kind === 'meal' && item && i.id !== item.id && !i.suggested && i.id),
    )
    if (item) items.push(item)
    if (items.length > 25) {
      warn(
        t(
          'The cart holds up to 25 choices. Remove one before adding another.',
          'कार्ट की सीमा 25 है। पहले कोई सेवा हटाएँ।',
        ),
      )
      return
    }
    edit(stayDatesOnly({ ...p, ...patch, items }, offers))
    if (!more) move(step + 1)
  }
  const updated = (v: Partial<Plan>) => edit({ ...p, ...v })
  const current = picked[0]
  const sampleDates = demo && kind === 'stay' && !p.start ? demoPlan(p.city) : null
  const plan = sampleDates ? { ...p, start: sampleDates.start, end: sampleDates.end } : p
  const suggest = () => {
    const list = steps
      .slice(step)
      .filter((c) => !p.items.some((it) => it.category === c))
      .map(generic)
    const next = { ...plan, items: [...p.items, ...list] }
    if (!next.items.length || next.items.length > 25) {
      warn(t('The cart holds up to 25 choices.', 'कार्ट की सीमा 25 है।'))
      return
    }
    edit({ ...next, items: match(next, offers) })
    move(steps.length)
  }
  return (
    <div className="deck stack">
      <div className="deckTools">
        <button type="button" onClick={() => expand(!settings)} aria-expanded={settings}>
          {t(group(p, h), group(p, h))} ·{' '}
          {p.budget ? t('Around ', 'लगभग ') + money(p.budget) : t('No budget set', 'बजट नहीं चुना')}
          <ChevronDown size={16} />
        </button>
        <strong>
          {cost.total > 0 ? '≈ ' + money(cost.total) : t(label[p.city][0], label[p.city][1])}
        </strong>
      </div>
      {settings && (
        <div className="block stack">
          <People p={p} h={h} change={updated} />
          <Budget p={p} h={h} change={updated} budgets={budgets} />
          {kind && (
            <button className="secondary" onClick={suggest}>
              {t('Suggest options near my budget', 'बजट के आसपास के विकल्प दिखाएँ')}
            </button>
          )}
          <button className="text" onClick={() => expand(false)}>
            {t('Done', 'हो गया')}
          </button>
        </div>
      )}
      <div className="deckProgress" aria-hidden="true">
        {[...steps, 'review'].map((c, i) => (
          <span key={c} className={i === step ? 'now' : i < step ? 'past' : ''} />
        ))}
      </div>
      <section className={'deckFace stack builder ' + (direction < 0 ? 'reverse' : '')} key={step}>
        <div className="deckHead">
          <span className="deckIcon">{kind ? <SymbolIcon kind={kind} /> : <Check />}</span>
          <div>
            <small>
              {t('Step ', 'चरण ')}
              {step + 1} / {steps.length + 1}
            </small>
            <h3 tabIndex={-1} ref={head}>
              {title(kind)}
            </h3>
          </div>
        </div>
        {kind ? (
          <>
            <p className="soft">{hints[kind]}</p>
            <div className="deckNav">
              <button className="text" onClick={() => move(step - 1)}>
                <ArrowLeft size={16} />
                {step === 0 ? t('Change services', 'सेवाएँ बदलें') : t('Previous', 'पिछला')}
              </button>
              <button className="chip" onClick={() => keep()}>
                {picked.length ? t('Remove and skip', 'हटाकर छोड़ें') : t('Skip for now', 'अभी छोड़ें')}
                <ArrowRight size={16} />
              </button>
            </div>
            {!demo && !options.length && (
              <button className="secondary" onClick={preview}>
                {t('Try this with demo options', 'डेमो के विकल्प देखें')}
              </button>
            )}
            {picked.length > 0 && (
              <div className="summary">
                {picked.map((i) => (
                  <p key={i.id}>
                    {i.name || title(kind)} {describe(i, h, t)}
                  </p>
                ))}
                <button className="text" onClick={() => move(step + 1)}>
                  {t('Keep this and continue', 'इसे रखकर आगे बढ़ें')}
                </button>
              </div>
            )}
            {kind === 'panda' || kind === 'kit' ? (
              <Ceremony
                kind={kind}
                h={h}
                offers={options}
                current={current}
                save={(it) => keep(it)}
              />
            ) : (
              <ServiceBuilder
                p={plan}
                h={h}
                offers={offers}
                original={kind === 'meal' ? generic(kind) : current || generic(kind)}
                mode="step"
                action={t('Save & continue', 'सहेजें और आगे बढ़ें')}
                demo={demo}
                commit={keep}
                openDemo={preview}
                inspect={() => {}}
              />
            )}
          </>
        ) : (
          <>
            <p className="soft">
              {t(
                'Tap a step to change it. Tap Update cart to keep your choices. Prices are in Indian rupees (₹).',
                'बदलने के लिए कोई भी कदम दबाएँ। अपनी पसंद रखने के लिए कार्ट बदलें दबाएँ। कीमतें भारतीय रुपये (₹) में हैं।',
              )}
            </p>
            {steps.map((c, i) => {
              const choices = p.items.filter((it) => it.category === c)
              return (
                <button className="row" key={c} onClick={() => move(i)}>
                  <SymbolIcon kind={c} />
                  <span>
                    <b>{title(c)}</b>
                    <small>
                      {choices.length
                        ? choices
                            .map((it) =>
                              [it.name || t('Price needed', 'कीमत पूछनी है'), describe(it, h, t)]
                                .filter(Boolean)
                                .join(' · '),
                            )
                            .join(', ')
                        : t('Skipped · Add', 'छोड़ा · जोड़ें')}
                    </small>
                  </span>
                  <ArrowRight size={16} />
                </button>
              )
            })}
            <div className="chips">
              {(['kit', 'guide'] as const).map(
                (c) =>
                  !steps.includes(c) &&
                  !(c === 'kit' && !steps.includes('panda')) &&
                  !(c === 'guide' && steps.length === 1 && steps[0] === 'ride') && (
                    <button className="chip" key={c} onClick={() => addStep(c)}>
                      + {t(label[c][0], label[c][1])}
                    </button>
                  ),
              )}
            </div>
            {p.items.some((i) => i.category === 'package' || !steps.includes(i.category)) && (
              <small>
                {t('Your other cart items are included.', 'कार्ट की बाकी सेवाएँ भी शामिल हैं।')}
              </small>
            )}
            <b>
              {cost.complete
                ? t('Estimated total', 'अनुमानित राशि')
                : t('Priced items', 'तय दर वाली सेवाएँ')}{' '}
              · {money(cost.total)}
            </b>
            {p.items.length ? (
              <button className="primary" onClick={() => finish(p)}>
                {t('Update cart', 'कार्ट बदलें')}
                <ShoppingBag size={18} />
              </button>
            ) : (
              <button className="primary" onClick={() => move(0)}>
                {t('Choose a service', 'सेवा चुनें')}
              </button>
            )}
            <button className="text" onClick={() => move(step - 1)}>
              {t('Previous', 'पिछला')}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  )
}
