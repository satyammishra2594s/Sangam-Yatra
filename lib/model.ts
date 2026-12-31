import { usualRoute, ridePrice, type Choice, type Venue } from './travel'
export type City = 'gaya' | 'bodh'
export const categories = ['stay', 'panda', 'guide', 'ride', 'meal', 'kit'] as const
export type Category = (typeof categories)[number]
export const label = {
  gaya: ['Gaya Ji', 'गया जी'],
  bodh: ['Bodh Gaya', 'बोधगया'],
  stay: ['Stays', 'ठहरना'],
  panda: ['Pandas', 'पंडा जी'],
  ride: ['Rides', 'वाहन'],
  meal: ['Meals', 'भोजन'],
  guide: ['Guides', 'गाइड'],
  kit: ['Puja kits', 'पूजा सामग्री'],
  package: ['Packages', 'पैकेज'],
  unit: ['per trip', 'प्रति यात्रा'],
  night: ['per room / night', 'प्रति कमरा / रात'],
  bed: ['per bed / night', 'प्रति बिस्तर / रात'],
  person: ['per person', 'प्रति व्यक्ति'],
  vehicle: ['per vehicle', 'प्रति वाहन'],
  km: ['per km', 'प्रति किमी'],
  requested: ['Request sent', 'अनुरोध भेजा'],
  quoted: ['Quote received', 'प्रस्ताव मिला'],
  accepted: ['Quote accepted', 'प्रस्ताव स्वीकार किया'],
  confirmed: ['Confirmed', 'पुष्टि हुई'],
  cancelled: ['Cancelled', 'रद्द हुआ'],
  completed: ['Completed', 'पूरा हुआ'],
}
export const desc: Record<Category, string[]> = {
  stay: [
    'Hotel or dharamshala, with room or bed preferences and early check-in requests.',
    'होटल या धर्मशाला, कमरे या बेड और जल्दी चेक-इन का अनुरोध।',
  ],
  panda: [
    'Pind Daan and Shraddha coordination. Any voluntary dakshina is separate.',
    'पिंडदान और श्राद्ध की व्यवस्था। स्वैच्छिक दक्षिणा अलग है।',
  ],
  guide: [
    'Local sightseeing and monastery visits with a guide in your preferred language.',
    'अपनी भाषा में स्थानीय दर्शन और मठों के लिए गाइड।',
  ],
  ride: [
    'Choose an auto or Toto for a local ride. Set both stops using landmarks, pins or Google Maps.',
    'स्थानीय सवारी के लिए ऑटो या टोटो चुनें। जगह, पिन या Google Maps से दोनों स्थान तय करें।',
  ],
  meal: [
    'Choose a restaurant, order from your stay or request a dish.',
    'आसपास के रेस्टोरेंट या अपने होटल से भोजन चुनें।',
  ],
  kit: [
    'Ritual materials for the family. Confirm what your Panda provides before ordering.',
    'परिवार के लिए पूजा सामग्री। पहले पंडा जी से पता करें कि क्या शामिल है।',
  ],
}
export const cities: City[] = ['gaya', 'bodh']
export function mainCategories(city: City): Category[] {
  return ['stay', city === 'gaya' ? 'panda' : 'guide', 'ride', 'meal']
}
export function services(city: City): Category[] {
  return city === 'gaya' ? [...mainCategories(city), 'kit', 'guide'] : mainCategories(city)
}
export type Unit = 'unit' | 'night' | 'bed' | 'person' | 'vehicle' | 'km'
export type Offer = Venue & {
  partnerName?: string
  lodgingType?: 'Hotel' | 'Dharamshala' | 'Other lodging'
  promotion?: string
  id: string
  city: City
  category: Category | 'package'
  name: string
  info: string
  price: number
  unit: Unit
  capacity: number
  image: string
  location: string
  active: boolean
  parts: Category[]
  individual: number
}
export type Item = {
  category: Category | 'package'
  id: string
  name: string
  qty: number
  choice?: Choice
  suggested?: boolean
  includesStay?: boolean
}
export type Plan = {
  city: City
  start: string
  end: string
  adults: number
  children: number
  budget: number
  items: Item[]
}
export const preferences = {
  notice: '',
  noticeHi: '',
  hours: '',
  terms: '',
  termsHi: '',
  applications: true,
  budgets: [2000, 5000, 10000, 20000],
}
export type Settings = typeof preferences & { paused: boolean; phone: string; connected: boolean }
export type Config = Settings & { offers: Offer[] }
export const empty: Config = {
  ...preferences,
  offers: [],
  paused: false,
  phone: '',
  connected: false,
}
export const initial: Plan = {
  city: 'gaya',
  start: '',
  end: '',
  adults: 2,
  children: 0,
  budget: 0,
  items: [],
}
export type Stage = 'requested' | 'quoted' | 'accepted' | 'confirmed' | 'cancelled' | 'completed'
export type Note = { author: 'owner' | 'guest'; text: string; at: string }
export type Trip = {
  meals?: import('./meals').MealStop[]
  transport?: boolean
  demoReceipt?: { method: string; reference: string; at: string }
  id: string
  version: number
  plan: Plan
  status: Stage
  at: string
  notes: Note[]
  amount: number
  terms: string
  ref: string
  rating?: number
  review?: string
}
export type AdminTrip = Trip & {
  insights?: import('./insights').BookingInfo
  driverSearch?: string
  contact: string
  guest: string
  traveller: string
  providerCost: number
  expenses: number
  refund: number
  received: number
}
export type Saved = { id: string; plan: Plan; at: string; key?: string }
export const money = (n: number) => '₹' + n.toLocaleString('en-IN')
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date())
// Package composition is captured at booking so old receipts survive catalogue edits.
export function hasStay(p: Plan, offers: Offer[] = []) {
  return p.items.some(
    (i) =>
      i.category === 'stay' ||
      (i.category === 'package' &&
        (offers
          .find((o) => o.id === i.id && o.city === p.city && o.category === 'package')
          ?.parts.includes('stay') ??
          i.includesStay)),
  )
}
export function stayDatesOnly(p: Plan, offers: Offer[] = []): Plan {
  return hasStay(p, offers) || (!p.start && !p.end) ? p : { ...p, start: '', end: '' }
}
export const nights = (p: Plan) =>
  p.start && p.end ? Math.max(0, (Date.parse(p.end) - Date.parse(p.start)) / 86400000) : 0
export const timeLabel = (p: Plan, h = 0, locale = 'en') => {
  const fm = (s: string) =>
    new Intl.DateTimeFormat(
      h ? 'hi-IN' : locale === 'th' ? 'th-TH' : locale === 'zh' ? 'zh-CN' : 'en-GB',
      {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
      },
    ).format(new Date(s))
  return p.start
    ? fm(p.start) + (p.end && p.start !== p.end ? ' – ' + fm(p.end) : '')
    : labelDate[h]
}
const labelDate = ['Select dates', 'तिथियाँ चुनें']
export function units(o: Offer, p: Plan, qty: number) {
  const size = p.adults + p.children
  switch (o.unit) {
    case 'person':
      return size * qty
    case 'night':
      return Math.ceil(size / o.capacity) * Math.max(nights(p), 1) * qty
    case 'bed':
      return size * Math.max(nights(p), 1) * qty
    case 'vehicle':
      return Math.ceil(size / o.capacity) * qty
    case 'km':
      return 0
    default:
      return qty
  }
}
export const offerItem = (o: Offer): Item => ({
  id: o.id,
  ...(o.category === 'package' ? { includesStay: o.parts.includes('stay') } : {}),
  name: o.name,
  category: o.category,
  qty: 1,
})
export const generic = (category: Category): Item => ({ id: '', category, name: '', qty: 1 })
export function lineCost(o: Offer, p: Plan, it: Item) {
  const size = p.adults + p.children,
    c = it.choice
  if (o.category === 'stay' && o.unit === 'night')
    return o.price * Math.max(nights(p), 1) * Math.max(Math.ceil(size / o.capacity), c?.rooms || 0)
  if (o.category === 'stay' && o.unit === 'bed') return o.price * Math.max(nights(p), 1) * size
  if (o.category === 'meal' && c?.plates) return o.price * c.plates
  if (o.category === 'ride' && c?.route) return ridePrice(o, c.route, size) * it.qty
  if (o.category === 'guide' && o.duration)
    return (
      o.price *
      Math.ceil((c?.hours || o.duration) / o.duration) *
      (o.unit === 'person' ? size : Math.ceil(size / o.capacity))
    )
  return units(o, p, it.qty) * o.price
}
export function estimate(p: Plan, offers: Offer[]) {
  const lines = p.items.map((it) => {
    const o = offers.find(
      (v) => v.id === it.id && v.city === p.city && v.category === it.category && v.active,
    )
    return o ? lineCost(o, p, it) : 0
  })
  return {
    lines,
    total: lines.reduce((a, v) => a + v, 0),
    complete: lines.length > 0 && lines.every((v) => v > 0),
  }
}
export function options(city: City, h: number, t = (en: string, hi: string) => (h ? hi : en)) {
  const choices: { title: string; parts: Category[]; text: string }[] = [
    {
      title: t('Stay and pickup', 'ठहरना और पिकअप'),
      parts: ['stay', 'ride'],
      text: t('Choose a place to stay and a ride there.', 'ठहरने की जगह और वहाँ तक की सवारी चुनें।'),
    },
    {
      title:
        city === 'gaya' ? t('Pinddaan visit', 'पिंडदान यात्रा') : t('Bodh Gaya visit', 'बोधगया दर्शन'),
      parts: city === 'gaya' ? ['panda', 'kit', 'ride'] : ['guide', 'ride', 'meal'],
      text:
        city === 'gaya'
          ? t('Choose a priest, puja supplies and a ride.', 'पंडा जी, पूजा सामग्री और सवारी चुनें।')
          : t('Choose a local guide, a ride and meals.', 'स्थानीय गाइड, सवारी और खाना चुनें।'),
    },
    {
      title: t('Family trip', 'परिवार की यात्रा'),
      parts: city === 'gaya' ? [...mainCategories(city), 'kit'] : mainCategories(city),
      text: t('Choose the services your family needs.', 'परिवार के लिए ज़रूरी सेवाएँ चुनें।'),
    },
  ]
  return choices
}
// Compare whole plans. Preserve choices made by the traveller and prefer the
// lower total when two plans are equally close. Bound work for large menus.
export function match(p: Plan, offers: Offer[]) {
  const items = p.items.length ? p.items : options(p.city, 0)[2].parts.map(generic)
  const choices = items.map((i) => {
    if ((i.id && !i.suggested) || i.category === 'package' || (i.choice && !i.suggested)) return [i]
    const prices = new Map<number, Item>()
    for (const o of offers) {
      if (
        o.city !== p.city ||
        !o.active ||
        o.category !== i.category ||
        (o.unit === 'km' && o.category !== 'ride') ||
        (o.category === 'meal' && o.extraOnly)
      )
        continue
      const it = {
        ...offerItem(o),
        qty: i.qty,
        suggested: true,
        ...(o.category === 'ride' ? { choice: { route: usualRoute(p.city) } } : {}),
      }
      const cost = lineCost(o, p, it)
      if (!prices.has(cost)) prices.set(cost, it)
    }
    if (!prices.size) return [i]
    const ranked = Array.from(prices).sort((a, b) => a[0] - b[0])
    return (p.budget ? ranked : ranked.slice(0, 1)).map((x) => x[1])
  })
  const lookup = new Map(offers.map((o) => [o.id, o]))
  const costs = choices.map((opts) =>
    opts.map((it) => {
      const o = lookup.get(it.id)
      return o ? lineCost(o, p, it) : 0
    }),
  )
  let minimum = costs.reduce((a, c) => a + Math.min(...c), 0)
  let states = new Map<number, Item[]>([[0, []]])
  for (const [index, opts] of choices.entries()) {
    const next = new Map<number, Item[]>()
    minimum -= Math.min(...costs[index])
    let above = Infinity
    for (const [total, seq] of states) {
      for (let j = 0; j < opts.length; j++) {
        const sum = total + costs[index][j]
        if (sum + minimum >= p.budget) {
          if (sum < above) {
            next.delete(above)
            above = sum
          }
          if (!next.has(above)) next.set(above, [...seq, opts[j]])
          break
        }
        if (!next.has(sum)) next.set(sum, [...seq, opts[j]])
      }
    }
    if (next.size > 4096) {
      const sorted = [...next.keys()].sort((a, b) => a - b)
      states = new Map(
        Array.from({ length: 4096 }, (_, i) => {
          const k = sorted[Math.round((i * (sorted.length - 1)) / 4095)]
          return [k, next.get(k)!]
        }),
      )
    } else states = next
  }
  return [...states].sort(
    ([a], [b]) => Math.abs(a - p.budget) - Math.abs(b - p.budget) || a - b,
  )[0][1]
}
export function allowed(from: Stage, to: Stage) {
  const choices: Record<Stage, Stage[]> = {
    requested: ['quoted', 'cancelled'],
    quoted: ['quoted', 'accepted', 'cancelled'],
    accepted: ['confirmed', 'cancelled'],
    confirmed: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
  }
  return choices[from].includes(to)
}
export async function request<T>(action: string, data: object = {}): Promise<T> {
  if (typeof window !== 'undefined' && window.location.pathname.replace(/\/$/, '') === '/demo')
    return (await import('./demo')).sampleRequest(action, data) as T
  const r = await fetch('/api/yatra', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...data }),
    cache: 'no-store',
  })
  if (!r.ok) throw Error(String(r.status))
  return r.json()
}
