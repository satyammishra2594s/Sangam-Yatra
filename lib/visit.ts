import {
  type City,
  type Category,
  type Plan,
  type Offer,
  services,
  mainCategories,
  stayDatesOnly,
} from './model'

export const visitLabels = {
  pinddaan: ['Pinddaan', 'पिंडदान'],
  tourism: ['Sightseeing', 'घूमना'],
  local: ['Local travel', 'स्थानीय सफ़र'],
  temples: ['Temple visits', 'मंदिर दर्शन'],
}
export type Purpose = keyof typeof visitLabels
export type Visit = { reasons: Purpose[]; cards: Category[] }
export const reasonsFor = (city: City): Purpose[] => [
  city === 'gaya' ? 'pinddaan' : 'temples',
  'tourism',
  'local',
]
const recommended: Record<Purpose, Category[]> = {
  pinddaan: ['stay', 'panda', 'kit', 'ride', 'meal'],
  tourism: ['stay', 'ride', 'meal', 'guide'],
  local: ['ride'],
  temples: ['stay', 'ride', 'meal'],
}
export function visitFor(city: City, reasons: Purpose[], cards?: Category[]): Visit {
  const valid = reasonsFor(city).filter((r) => reasons.includes(r))
  const choices = cards ?? valid.flatMap((r) => recommended[r])
  return { reasons: valid, cards: services(city).filter((c) => choices.includes(c)) }
}
export function homeServices(city: City, visit: Visit) {
  if (!visit.reasons.length) return mainCategories(city)
  const priority: Category[] = []
  if (visit.reasons.includes('local')) priority.push('ride')
  if (visit.reasons.includes('pinddaan')) priority.push('panda')
  if (visit.reasons.includes('tourism')) priority.push('guide')
  return [...new Set([...priority, ...visit.cards, ...mainCategories(city)])]
    .filter((c) => c !== 'kit' && (c !== 'panda' || visit.reasons.includes('pinddaan')))
    .slice(0, 4)
}
// Reconcile the editable draft only. The original cart stays intact until Update cart.
export function planForCards(p: Plan, cards: Category[], offers: Offer[]) {
  return stayDatesOnly(
    { ...p, items: p.items.filter((i) => i.category === 'package' || cards.includes(i.category)) },
    offers,
  )
}
