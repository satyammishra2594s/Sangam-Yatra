import {
  categories,
  label,
  lineCost,
  type AdminTrip,
  type Offer,
  type Plan,
  type City,
} from './model'
import { visitLabels, type Purpose } from './visit'
export const kinds = [...categories, 'package'] as const
export type Service = (typeof kinds)[number]
export type Journey = {
  city: City
  purposes: Purpose[]
  services: Service[]
  cart: boolean
  planning: boolean
  seen: number
}
export type Session = {
  device: string
  at: number
  last: number
  journeys: Journey[]
  country?: string
  region?: string
  town?: string
}
export type Allocation = {
  provider: string
  type: string
  category: Service
  promotion?: string
  saving?: number
  response?: 'accepted' | 'declined' | 'cancelled'
  rating?: number
  complaints?: number
  paid?: number
  cost?: number
  refund?: number
}
export type Cash = {
  received: number
  providerCost: number
  refund: number
  expenses: number
  commission?: number
}
export type Entry = Cash & { at: string }
export type BookingInfo = {
  declinedDrivers?: string[]
  legacy?: boolean
  session?: string
  purposes?: Purpose[]
  lines: Allocation[]
  commission?: number
  entries?: Entry[]
  mela?: boolean
}
export type Filter = {
  start: string
  end: string
  city: City | 'all'
  service: Service | 'all'
  purpose: Purpose | 'all'
  interval: 'day' | 'week' | 'month' | 'year'
}
const types = {
  stay: 'Lodging',
  meal: 'Restaurant',
  guide: 'Guide',
  ride: 'Transport',
  panda: 'Panda',
  kit: 'Puja supplies',
  package: 'Package',
}
function partner(o?: Offer) {
  return o?.partnerName || o?.restaurant || o?.name || 'Unassigned'
}
export function snapshot(plan: Plan, offers: Offer[]): Allocation[] {
  return plan.items.map((i) => {
    const o = offers.find((x) => x.id === i.id && x.city === plan.city && x.category === i.category)
    const bundle = i.category === 'package'
    return {
      category: i.category,
      provider: partner(o),
      type: (i.category === 'stay' && o?.lodgingType) || types[i.category],
      promotion:
        o?.promotion ||
        (bundle ? o?.name || 'Package' : o && o.individual > o.price ? o.name : undefined),
      saving:
        o && o.individual > o.price
          ? lineCost({ ...o, price: o.individual }, plan, i) - lineCost(o, plan, i)
          : undefined,
    }
  })
}
export function cashEntry(
  t: Cash,
  oldCommission: number | undefined,
  next: Cash,
  at: string,
): Entry | undefined {
  const delta = {
    at,
    received: next.received - t.received,
    refund: next.refund - t.refund,
    providerCost: next.providerCost - t.providerCost,
    expenses: next.expenses - t.expenses,
    commission: next.commission === undefined ? undefined : next.commission - (oldCommission ?? 0),
  }
  if (
    delta.received ||
    delta.refund ||
    delta.providerCost ||
    delta.expenses ||
    delta.commission ||
    oldCommission !== next.commission
  )
    return delta
}
export const day = (t: number | string) =>
  new Date((typeof t === 'string' ? Date.parse(t) : t) + 19800000).toISOString().slice(0, 10)
export const shift = (d: string, n: number) =>
  new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10)
export function previous(f: Filter) {
  const n = (Date.parse(f.end) - Date.parse(f.start)) / 86400000 + 1
  return { ...f, start: shift(f.start, -n), end: shift(f.start, -1) }
}
function period(d: string, i: Filter['interval']) {
  if (i === 'week') return shift(d, -((new Date(d).getUTCDay() + 6) % 7))
  return d.slice(0, i === 'month' ? 7 : i === 'year' ? 4 : 10)
}
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const total = (values: (number | undefined)[]) =>
  values.some((x) => x !== undefined) ? sum(values.map((x) => x ?? 0)) : null
const avg = (v: number[]) => (v.length ? sum(v) / v.length : null)
const rate = (a: number, b: number) => (b ? (100 * a) / b : null)
const booked = (t: AdminTrip) => ['confirmed', 'completed'].includes(t.status)
const revenue = (e: Cash) => e.received - e.refund - e.providerCost
const unique = <T>(v: T[]) => [...new Set(v)]
const cohort = (ts: AdminTrip[]) => {
  const b = ts.filter(booked)
  return {
    requests: ts.length,
    bookings: b.length,
    completed: b.filter((t) => t.status === 'completed').length,
    cancelled: ts.filter((t) => t.status === 'cancelled').length,
    pending: ts.filter((t) => ['requested', 'quoted', 'accepted'].includes(t.status)).length,
    gross: total(b.map((t) => t.amount)),
    average: avg(b.map((t) => t.amount)),
  }
}
function ledger(entries: Entry[]) {
  return {
    receipts: total(entries.map((x) => x.received)),
    revenue: total(entries.map(revenue)),
    commissions: total(entries.map((x) => x.commission)),
    refunds: total(entries.map((x) => x.refund)),
    expenses: total(entries.map((x) => x.expenses)),
    providerCosts: total(entries.map((x) => x.providerCost)),
    net: total(entries.map((x) => revenue(x) - x.expenses)),
  }
}
type VisitRow = Session & { id: string }
export function report(
  input: AdminTrip[],
  visits: VisitRow[],
  offers: Offer[],
  f: Filter,
  now = Date.now(),
) {
  const inRange = (d: string) => d >= f.start && d <= f.end
  const city = (c: City) => f.city === 'all' || f.city === c
  const category = (c: Service) => f.service === 'all' || f.service === c
  const reason = (p: Purpose[] = []) => f.purpose === 'all' || p.includes(f.purpose)
  const original = Array.from(
    new Map(input.filter((t) => !t.demoReceipt).map((t) => [t.id, t])).values(),
  )
  const all = original.filter(
    (t) =>
      city(t.plan.city) &&
      reason(t.insights?.purposes) &&
      t.plan.items.some((i) => category(i.category)),
  )
  const trips = all.filter((t) => inRange(day(t.at)))
  const first = new Map<string, number>()
  const sessions = Array.from(new Map(visits.map((s) => [s.id, s])).values())
  for (const s of sessions) first.set(s.device, Math.min(first.get(s.device) ?? Infinity, s.at))
  const matches = (j: Journey) =>
    city(j.city) && reason(j.purposes) && (f.service === 'all' || j.services.includes(f.service))
  const matching = sessions.filter((s) => s.journeys.some(matches))
  const active = new Set(
    matching
      .filter((s) => s.journeys.some((j) => matches(j) && j.seen >= now - 120000))
      .map((s) => s.device),
  ).size
  const traffic = matching.filter((s) => inRange(day(s.at)))
  const devices = unique(traffic.map((s) => s.device))
  const newDevices = devices.filter((d) => inRange(day(first.get(d)!))).length
  const hit = new Set(all.filter(booked).map((t) => t.insights?.session))
  const submitted = new Set(original.map((t) => t.insights?.session + '|' + t.plan.city))
  const idle = (field: 'cart' | 'planning') =>
    traffic.filter((s) =>
      s.journeys.some(
        (j) =>
          matches(j) && j[field] && now - j.seen >= 1800000 && !submitted.has(s.id + '|' + j.city),
      ),
    ).length
  const cash = all.flatMap((t) => t.insights?.entries || []).filter((e) => inRange(day(e.at)))
  const legacy = trips.filter(
    (t) =>
      t.insights?.legacy ||
      (!t.insights?.entries?.length && (t.received || t.expenses || t.providerCost || t.refund)),
  )
  // Only aggregate booking contacts here. Never send contact values or hashes in a report.
  const contactKey = (t: AdminTrip) => t.contact?.replace(/^\+/, '')
  const contacts = unique(trips.filter(booked).map(contactKey).filter(Boolean))
  const known = new Set(original.filter((t) => booked(t) && day(t.at) < f.start).map(contactKey))
  const returningContacts = contacts.filter((x) => known.has(x)).length
  const bySession = new Map<string, Set<string>>()
  for (const t of trips)
    if (booked(t) && t.insights?.session && contactKey(t)) {
      const id = t.insights.session
      if (!bySession.has(id)) bySession.set(id, new Set())
      bySession.get(id)!.add(contactKey(t))
    }
  const stats = {
    contacts: contacts.length,
    newContacts: contacts.length - returningContacts,
    returningContacts,
    ...cohort(trips),
    ...ledger(cash),
    visits: traffic.length,
    unique: devices.length,
    newDevices,
    returning: devices.length - newDevices,
    conversion: rate(traffic.filter((s) => hit.has(s.id)).length, traffic.length),
    abandoned: idle('cart'),
    incomplete: idle('planning'),
    domestic: traffic.filter((s) => s.country === 'IN').length,
    international: traffic.filter((s) => s.country && s.country !== 'IN').length,
    unknown: traffic.filter((s) => !s.country).length,
  }
  function geo(field: 'country' | 'region' | 'town') {
    const groups = new Map<string, VisitRow[]>()
    for (const s of traffic) {
      const area = (
        field === 'country'
          ? [s.country]
          : field === 'region'
            ? [s.country, s.region]
            : [s.country, s.region, s.town]
      )
        .map((x) => x || 'Unknown')
        .join(' · ')
      if (!groups.has(area)) groups.set(area, [])
      groups.get(area)!.push(s)
    }
    return [...groups]
      .map(([area, v]) => ({
        area,
        visits: v.length,
        devices: new Set(v.map((x) => x.device)).size,
        linkedContacts: new Set(v.flatMap((s) => [...(bySession.get(s.id) || [])])).size,
      }))
      .sort((a, b) => b.visits - a.visits)
  }
  const buckets = new Map<string, { trips: AdminTrip[]; cash: Entry[]; traffic: VisitRow[] }>()
  for (let d = f.start; d <= f.end; d = shift(d, 1)) {
    const k = period(d, f.interval)
    if (!buckets.has(k)) buckets.set(k, { trips: [], cash: [], traffic: [] })
  }
  for (const t of trips) buckets.get(period(day(t.at), f.interval))!.trips.push(t)
  for (const e of cash) buckets.get(period(day(e.at), f.interval))!.cash.push(e)
  for (const s of traffic) buckets.get(period(day(s.at), f.interval))!.traffic.push(s)
  const trends = [...buckets].map(([date, b]) => ({
    date,
    visits: b.traffic.length,
    devices: new Set(b.traffic.map((s) => s.device)).size,
    contacts: unique(b.trips.filter(booked).map(contactKey).filter(Boolean)).length,
    domestic: b.traffic.filter((s) => s.country === 'IN').length,
    international: b.traffic.filter((s) => s.country && s.country !== 'IN').length,
    ...cohort(b.trips),
    ...ledger(b.cash),
  }))
  const lines = trips.flatMap((t) => {
    const a = t.insights?.lines || snapshot(t.plan, [])
    return a
      .filter((l) => category(l.category))
      .map((l) => {
        const paid =
          a.length === 1 && (t.insights?.entries?.length || t.received) ? t.received : l.paid
        const cost = a.length === 1 && paid !== undefined ? t.providerCost : l.cost
        const refund = a.length === 1 && paid !== undefined ? t.refund : l.refund
        return {
          ...l,
          paid,
          cost,
          refund,
          t,
          rating: l.rating ?? (a.length === 1 ? t.rating : undefined),
          income:
            paid !== undefined && cost !== undefined && refund !== undefined
              ? paid - cost - refund
              : undefined,
        }
      })
  })
  const demand = (ls: typeof lines) => {
    const { gross, average, ...counts } = cohort(unique(ls.map((l) => l.t)))
    return {
      ...counts,
      allocatedRevenue: total(ls.map((l) => l.income)),
      providerCost: total(ls.map((l) => l.cost)),
      unallocated: ls.filter((l) => l.income === undefined && l.t.received).length,
    }
  }
  const services = kinds
    .filter(category)
    .map((c) => ({ service: label[c][0], ...demand(lines.filter((l) => l.category === c)) }))
    .sort((a, b) => b.bookings - a.bookings)
  const providers = new Map<string, { provider: string; type: string; lines: typeof lines }>()
  function include(provider: string, type: string, line?: (typeof lines)[number]) {
    const k = JSON.stringify([provider, type])
    if (!providers.has(k)) providers.set(k, { provider, type, lines: [] })
    if (line) providers.get(k)!.lines.push(line)
  }
  for (const o of offers)
    if (o.active && city(o.city) && category(o.category))
      include(partner(o), (o.category === 'stay' && o.lodgingType) || types[o.category])
  for (const l of lines) include(l.provider, l.type, l)
  const declines = new Map<string, number>()
  if (category('ride'))
    for (const t of trips)
      for (const driver of t.insights?.declinedDrivers || []) {
        include(driver, 'Transport')
        declines.set(driver, (declines.get(driver) || 0) + 1)
      }
  const partners = [...providers.values()]
    .map(({ provider, type, lines: ls }) => {
      const decisions = ls.filter((l) => l.response)
      const count = decisions.length + (type === 'Transport' ? declines.get(provider) || 0 : 0)
      return {
        provider,
        type,
        ...demand(ls),
        decisions: count,
        acceptance: rate(decisions.filter((l) => l.response === 'accepted').length, count),
        cancellation: rate(decisions.filter((l) => l.response === 'cancelled').length, count),
        rating: avg(ls.flatMap((l) => (l.rating ? [l.rating] : []))),
        complaints: total(ls.map((l) => l.complaints)),
      }
    })
    .sort((a, b) => b.bookings - a.bookings)
  const deals = unique(lines.flatMap((l) => (l.promotion ? [l.promotion] : []))).map((offer) => {
    const ls = lines.filter((l) => l.promotion === offer)
    return {
      offer,
      ...demand(ls),
      gross: cohort(unique(ls.map((l) => l.t))).gross,
      listedSavings: total(ls.filter((l) => booked(l.t)).map((l) => l.saving)),
    }
  })
  const cities = (['gaya', 'bodh'] as const).filter(city).map((c) => ({
    destination: label[c][0],
    visits: traffic.filter((s) => s.journeys.some((j) => matches(j) && j.city === c)).length,
    ...cohort(trips.filter((t) => t.plan.city === c)),
  }))
  const purposes = (Object.keys(visitLabels) as Purpose[]).map((p) => ({
    purpose: visitLabels[p][0],
    visits: traffic.filter((s) => s.journeys.some((j) => matches(j) && j.purposes.includes(p)))
      .length,
    ...cohort(trips.filter((t) => t.insights?.purposes?.includes(p))),
  }))
  const monthly = unique(trips.map((t) => day(t.at).slice(0, 7)))
    .sort()
    .flatMap((month) =>
      (['gaya', 'bodh', 'mela'] as const).flatMap((destination) => {
        const selected = trips.filter(
          (t) =>
            day(t.at).startsWith(month) &&
            (destination === 'mela' ? t.insights?.mela : t.plan.city === destination),
        )
        return selected.length ? [{ month, destination, ...cohort(selected) }] : []
      }),
    )
  return {
    stats,
    active,
    trends,
    countries: geo('country'),
    states: geo('region'),
    towns: geo('town'),
    partners,
    deals,
    services,
    cities,
    purposes,
    monthly,
    legacy: legacy.length,
    mela: cohort(trips.filter((t) => t.insights?.mela)),
  }
}
