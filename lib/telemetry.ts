import { z } from 'zod'
import { ApiError, rows, catalog, type RecordTrip } from './store'
import { type AdminTrip, today } from './model'
import {
  previous,
  report,
  kinds,
  snapshot,
  cashEntry,
  type Session,
  type BookingInfo,
} from './insights'
import { merge, parseHistory, forecast, type Statistic } from './tourism'
import { reasonsFor } from './visit'
const city = z.enum(['gaya', 'bodh'])
const purpose = z.enum(['pinddaan', 'tourism', 'local', 'temples'])
const identity = z.object({ session: z.uuidv4(), device: z.uuidv4(), consent: z.literal(true) })
const pulse = identity
  .extend({
    city,
    purposes: z.array(purpose).max(4),
    services: z.array(z.enum(kinds)).max(7),
    cart: z.boolean(),
    planning: z.enum(['start', 'finish', 'keep']),
    seq: z.number().int().positive().safe(),
  })
  .strict()
const filter = z
  .object({
    start: z.iso.date(),
    end: z.iso.date(),
    interval: z.enum(['day', 'week', 'month', 'year']),
    city: city.or(z.literal('all')),
    purpose: purpose.or(z.literal('all')),
    service: z.enum(kinds).or(z.literal('all')),
  })
  .refine(
    (f) =>
      f.start >= '1900-01-01' &&
      f.end >= f.start &&
      f.end <= today() &&
      Date.parse(f.end) - Date.parse(f.start) <= 3660 * 86400000,
  )
const historyId = '00000000-0000-4000-8000-000000000005'
type History = { history: Statistic[]; updated: string }
function area(headers: Headers) {
  if (!process.env.VERCEL) return {}
  const geo = (suffix: string) => {
    try {
      const s = decodeURIComponent(headers.get('x-vercel-ip-' + suffix) || '').trim()
      return /^[\p{L}\p{M} .’'\d-]{1,65}$/u.test(s) ? s : undefined
    } catch {
      return
    }
  }
  const country = geo('country')
  if (!country || !/^[A-Z]{2}$/.test(country) || ['XX', 'ZZ'].includes(country)) return {}
  return { country, region: geo('country-region'), town: geo('city') }
}
type RowSession = Session & { seq: number }
export async function record(input: unknown, headers: Headers) {
  const p = pulse.parse(input)
  for (let attempt = 0; attempt < 3; attempt++) {
    const [old] = await rows<RowSession>('visits', p.session)
    const now = Date.now()
    const s = old?.payload ?? {
      device: p.device,
      at: now,
      last: now,
      journeys: [],
      seq: 0,
      ...area(headers),
    }
    if (s.device !== p.device || p.seq <= s.seq || now - s.last > 1800000) return
    const prior = s.journeys.find((j) => j.city === p.city)
    s.journeys = s.journeys.filter((j) => j !== prior)
    s.journeys.push({
      city: p.city,
      seen: now,
      services: [...new Set([...(prior?.services || []), ...p.services])],
      purposes: reasonsFor(p.city).filter((r) => p.purposes.includes(r)),
      cart: p.cart,
      planning: p.planning === 'keep' ? !!prior?.planning : p.planning === 'start',
    })
    s.last = now
    s.seq = p.seq
    try {
      await rows('visits', p.session, s, old?.revision)
      return
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409) || attempt === 2) throw e
    }
  }
}
// Link only a consented session. Booking writes remain independent of the reporting store.
export function link(
  input: unknown,
  where: 'gaya' | 'bodh',
): Pick<BookingInfo, 'session' | 'purposes'> {
  const result = identity.extend({ purposes: z.array(purpose).max(4) }).safeParse(input)
  return result.success
    ? {
        session: result.data.session,
        purposes: reasonsFor(where).filter((p) => result.data.purposes.includes(p)),
      }
    : {}
}
export async function upload(data: Record<string, unknown>) {
  const source = z.string().trim().min(3).max(160).parse(data.source)
  const csv = z.string().max(100000).parse(data.csv)
  const version = z.number().int().nonnegative().parse(data.version)
  const [row] = await rows<History>('tourism', historyId)
  if ((row?.revision || 0) !== version) throw new ApiError(409)
  let history: Statistic[]
  try {
    history = merge(row?.payload.history || [], parseHistory(csv, source, today()))
  } catch {
    throw new ApiError(400)
  }
  if (history.length > 1600 || Buffer.byteLength(JSON.stringify(history)) > 460000)
    throw new ApiError(413)
  await rows('tourism', historyId, { history, updated: new Date().toISOString() }, version)
}
async function all<T>(kind: string) {
  const found = new Map<string, T>()
  for (let i = 0; ; i += 100) {
    const page = await rows<T>(kind, '', undefined, 0, i)
    for (const r of page) found.set(r.id, r.payload)
    if (page.length < 100) return Array.from(found, ([id, payload]) => ({ ...payload, id }))
  }
}
export async function dashboard(input: unknown) {
  const f = filter.parse(input)
  const [orders, analytics, c] = await Promise.all([
    all<RecordTrip>('trip'),
    Promise.all([all<Session>('visits'), rows<History>('tourism', historyId)]).catch(() => null),
    catalog(),
  ])
  const trips: AdminTrip[] = orders.map((t) => ({ ...t, version: 0 }))
  const [sessions, [r]] = analytics || [[], []]
  const history = r?.payload.history || []
  const before = previous(f)
  const current = report(trips, sessions, c.offers, f)
  return {
    current,
    previous: report(trips, sessions, c.offers, before).stats,
    before,
    filter: f,
    connected: !!analytics,
    history,
    version: r?.revision || 0,
    updated: r?.payload.updated,
    predicted: forecast(history, today()),
    asOf: new Date().toISOString(),
  }
}
export type DashboardData = Awaited<ReturnType<typeof dashboard>>
const value = z.number().int().nonnegative().max(10000000)
const line = z.object({
  provider: z.string().trim().min(1).max(90),
  response: z.enum(['accepted', 'declined', 'cancelled']).optional(),
  rating: value.min(1).max(5).optional(),
  complaints: value.optional(),
  paid: value.optional(),
  refund: value.optional(),
  cost: value.optional(),
})
export function account(t: RecordTrip, data: Record<string, unknown>, at: string) {
  const info: BookingInfo = t.insights ?? { lines: snapshot(t.plan, []) }
  const stats = z
    .object({
      received: value,
      providerCost: value,
      expenses: value,
      refund: value,
      commission: value.optional(),
      mela: z.boolean().optional(),
      lines: z.array(line).length(info.lines.length).optional(),
    })
    .parse(data)
  if (
    stats.refund > stats.received ||
    stats.received > t.amount ||
    (stats.commission ?? 0) > stats.received
  )
    throw new ApiError(400)
  const { commission = info.commission, lines, mela, ...cash } = stats
  if ((commission ?? 0) > cash.received) throw new ApiError(400)
  if (
    !lines &&
    info.lines.length > 1 &&
    info.lines.some((l) => l.paid !== undefined) &&
    (t.received !== cash.received ||
      t.refund !== cash.refund ||
      t.providerCost !== cash.providerCost)
  )
    throw new ApiError(400)
  if (lines) {
    if (
      lines.length > 1 &&
      lines.some((l) => l.paid !== undefined || l.cost !== undefined || l.refund !== undefined)
    ) {
      if (
        lines.some(
          (l) =>
            l.paid === undefined ||
            l.cost === undefined ||
            l.refund === undefined ||
            l.refund > l.paid,
        )
      )
        throw new ApiError(400)
      for (const [field, amount] of [
        ['paid', cash.received],
        ['cost', cash.providerCost],
        ['refund', cash.refund],
      ] as const)
        if (lines.reduce((sum, l) => sum + l[field]!, 0) !== amount) throw new ApiError(400)
    }
    info.lines = info.lines.map((l, i) => ({
      category: l.category,
      type: l.type,
      promotion: l.promotion,
      saving: l.saving,
      ...lines[i],
    }))
  }
  const change = cashEntry(t, info.commission, { ...cash, commission }, at)
  // Keep pre-ledger receipts undated. Later corrections are dated separately.
  if (!info.entries && (t.received || t.providerCost || t.refund || t.expenses)) info.legacy = true
  if (change) info.entries = [...(info.entries || []), change]
  info.commission = commission
  info.mela = t.plan.city === 'gaya' && (mela ?? info.mela)
  Object.assign(t, cash, { insights: info })
}

// Probe a reserved, non-session UUID. A failed measurement store must never disable bookings.
let available: Promise<boolean> | undefined,
  expires = 0
export function usageAvailable() {
  if (!available || Date.now() >= expires) {
    expires = Date.now() + 60000
    available = rows('visits', '00000000-0000-0000-0000-000000000000').then(
      () => true,
      () => false,
    )
  }
  return available
}
