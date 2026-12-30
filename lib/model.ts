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
    'Station or airport pickup, local rides and return transfers. Include pickup details in your request.',
    'स्टेशन या एयरपोर्ट पिकअप, स्थानीय सवारी और वापसी। अनुरोध में स्थान लिखें।',
  ],
  meal: [
    'Vegetarian and satvik meals. Specify meal times and dietary needs when requesting.',
    'शाकाहारी और सात्विक भोजन। समय और विशेष ज़रूरतें अनुरोध में लिखें।',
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
export type Offer = {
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
export type Item = { category: Category | 'package'; id: string; name: string; qty: number }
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
export const nights = (p: Plan) =>
  p.start && p.end ? Math.max(0, (Date.parse(p.end) - Date.parse(p.start)) / 86400000) : 0
export const timeLabel = (p: Plan, h = 0) => {
  const fm = (s: string) =>
    new Intl.DateTimeFormat(h ? 'hi-IN' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(s))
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
  name: o.name,
  category: o.category,
  qty: 1,
})
export const generic = (category: Category): Item => ({ id: '', category, name: '', qty: 1 })
export function estimate(p: Plan, offers: Offer[]) {
  const lines = p.items.map((it) => {
    const o = offers.find(
      (v) => v.id === it.id && v.city === p.city && v.category === it.category && v.active,
    )
    return o ? units(o, p, it.qty) * o.price : 0
  })
  return {
    lines,
    total: lines.reduce((a, v) => a + v, 0),
    complete: lines.length > 0 && lines.every((v) => v > 0),
  }
}
export function options(city: City, h: number) {
  const choices: { title: string; parts: Category[]; text: string }[] = [
    {
      title: ['Arrival essentials', 'आगमन की व्यवस्था'][h],
      parts: ['stay', 'ride'],
      text: ['A place to stay and a pickup.', 'ठहरने और पिकअप की सुविधा।'][h],
    },
    {
      title:
        city === 'gaya'
          ? ['Pind Daan visit', 'पिंडदान यात्रा'][h]
          : ['Bodh Gaya visit', 'बोधगया दर्शन'][h],
      parts: city === 'gaya' ? ['panda', 'kit', 'ride'] : ['guide', 'ride', 'meal'],
      text:
        city === 'gaya'
          ? ['Coordinate the ceremony and transport.', 'पूजा और वाहन की व्यवस्था।'][h]
          : ['Explore at your pace with a local guide.', 'स्थानीय गाइड के साथ दर्शन।'][h],
    },
    {
      title: ['Family yatra', 'पारिवारिक यात्रा'][h],
      parts: city === 'gaya' ? [...mainCategories(city), 'kit'] : mainCategories(city),
      text: ['A full visit, from arrival to departure.', 'आगमन से वापसी तक पूरी व्यवस्था।'][h],
    },
  ]
  return choices
}
export function match(p: Plan, offers: Offer[]) {
  const selected: Item[] = []
  let spent = estimate({ ...p, items: p.items.filter((it) => it.id) }, offers).total
  const items = p.items.length ? p.items : options(p.city, 0)[2].parts.map(generic)
  for (const item of items) {
    const { category, qty } = item
    if (item.id || category === 'package') {
      selected.push(item)
      continue
    }
    const best = offers
      .filter((o) => o.active && o.city === p.city && o.category === category && o.unit !== 'km')
      .sort((a, b) => a.price * units(a, p, qty) - b.price * units(b, p, qty))[0]
    const price = best ? best.price * units(best, p, qty) : 0
    if (best && (!p.budget || spent + price <= p.budget)) {
      selected.push({ ...offerItem(best), qty })
      spent += price
    } else selected.push(item)
  }
  return selected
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
