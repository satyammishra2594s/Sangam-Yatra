import { record, link, dashboard, upload, account, usageAvailable } from '../../../lib/telemetry'
import { snapshot } from '../../../lib/insights'
import { resolveMapShare } from '../../../lib/map-share'
import { mealStops, savedMeals } from '../../../lib/meals'
import { validRoute } from '../../../lib/travel'
import { fleet, fleetOps } from '../../../lib/fleet'
import { dispatch, rideActions } from '../../../lib/dispatch'
import { NextRequest, NextResponse } from 'next/server'
import { adminUser, login, hasOwner, rotate, ownerStatus, activate } from '../../../lib/access'
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import {
  preferences,
  allowed,
  categories,
  services,
  hasStay,
  type Plan,
  today,
  type AdminTrip,
} from '../../../lib/model'
import {
  ApiError,
  catalog,
  configId,
  ready,
  rows,
  type Row,
  type RecordTrip,
  type Application,
  type Catalog,
} from '../../../lib/store'

export const runtime = 'nodejs'
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const equal = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
const number = z.number().int().min(0).max(10000000)
const name = z.string().trim().min(2).max(90)
const phone = z.string().regex(/^\+?[1-9][0-9]{7,14}$/)
const text = z.string().trim().min(1).max(1400)
const city = z.enum(['gaya', 'bodh'])
const category = z.enum([...categories, 'package'])
const point = z.object({ lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) })
const stop = z.object({ name, point })
const choice = z.object({
  existingHotel: z.uuid().optional(),
  rooms: z.number().int().min(1).max(90).optional(),
  plates: z.number().int().min(1).max(90).optional(),
  dining: z.enum(['restaurant', 'room', 'pickup']).optional(),
  time: z.string().max(8).optional(),
  notes: z.string().max(180).optional(),
  language: z.string().max(120).optional(),
  hours: z.number().int().min(1).max(12).optional(),
  route: z.object({ from: stop, to: stop, returnTrip: z.boolean() }).optional(),
})
const mealDetails = z.object({
  driverHi: z.string().trim().max(250).optional(),
  place: z.string().trim().min(2).max(210),
  address: z.string().trim().min(3).max(220),
  entrance: z.string().trim().min(2).max(220),
  when: z.string().trim().min(2).max(90),
  phone: z.union([phone, z.literal('')]).optional(),
})
const offer = z.object({
  partnerName: z.string().trim().max(90).optional(),
  promotion: z.string().trim().max(90).optional(),
  lodgingType: z.enum(['Hotel', 'Dharamshala', 'Other lodging']).optional(),
  entrance: z.string().trim().max(220).optional(),
  mealPhone: z.union([phone, z.literal('')]).optional(),
  point: point.optional(),
  restaurant: z.string().max(90).optional(),
  extraOnly: z.boolean().optional(),
  hotelId: z.uuid().optional(),
  roomService: z.boolean().optional(),
  vehicle: z.enum(['auto', 'cab', 'van', 'erickshaw']).optional(),
  perKm: number.max(10000).optional(),
  duration: z.number().int().min(1).max(12).optional(),
  languages: z.string().max(120).optional(),
  id: z.uuid(),
  city,
  category,
  name,
  info: text,
  price: number.min(1),
  capacity: z.number().int().min(1).max(100),
  unit: z.enum(['unit', 'night', 'person', 'vehicle', 'bed', 'km']),
  image: z.union([z.literal(''), z.string().max(750).url().startsWith('https://')]),
  location: z.string().trim().max(220),
  active: z.boolean(),
  parts: z.array(z.enum(categories)).max(6),
  individual: number,
})
const plan = z.object({
  city,
  start: z.union([z.literal(''), z.iso.date()]).default(''),
  end: z.union([z.literal(''), z.iso.date()]).default(''),
  adults: z.number().int().min(1).max(50),
  children: z.number().int().min(0).max(40),
  budget: number,
  items: z
    .array(
      z.object({
        category,
        id: z.union([z.uuid(), z.literal('')]),
        name: z.string().max(183),
        choice: choice.optional(),
        qty: z.number().int().min(1).max(30),
      }),
    )
    .min(1)
    .max(25),
})
const limits = new Map<string, { count: number; time: number }>()
function rate(r: NextRequest, group: string, max: number) {
  const address =
    r.headers.get('x-vercel-forwarded-for') ||
    r.headers.get('x-real-ip') ||
    r.headers.get('x-forwarded-for') ||
    'local'
  const k = group + hash(address)
  const now = Date.now()
  if (limits.size > 5000) for (const [key, x] of limits) if (x.time < now) limits.delete(key)
  let item = limits.get(k)
  if (!item || item.time < now) {
    item = { time: now + 60000, count: 0 }
    limits.set(k, item)
  }
  if (++item.count > max) throw new ApiError(429)
}
function publicTrip(r: Row<RecordTrip>, admin = false) {
  const {
    tokenHash,
    insights,
    dispatch: ride,
    bookingRevision,
    providerCost,
    received,
    expenses,
    refund,
    guest,
    traveller,
    contact,
    ...data
  } = r.payload
  return {
    id: r.id,
    version: bookingRevision ?? r.revision,
    ...data,
    ...(admin
      ? {
          providerCost,
          insights: insights ? { ...insights, session: undefined } : undefined,
          expenses,
          received,
          refund,
          guest,
          traveller,
          contact,
          driverSearch: ride
            ? [ride.driver, ride.vehicle, ride.dispatchPhone].join(' ')
            : undefined,
        }
      : {}),
  }
}
function fail(code: number): never {
  throw new ApiError(code)
}
function response(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
export async function POST(req: NextRequest) {
  try {
    if (!req.headers.get('content-type')?.startsWith('application/json')) fail(415)
    const origin = req.headers.get('origin')
    if (origin && new URL(origin).host !== req.headers.get('host')) fail(403)
    if (Number(req.headers.get('content-length')) > 2400000) fail(413)
    const raw = await req.text()
    if (raw.length > 2400000) fail(413)
    const data = z.record(z.string(), z.unknown()).parse(JSON.parse(raw))
    const op = z.string().parse(data.action)

    if (raw.length > 350000 && op !== 'updateCatalog') fail(413)
    const username = z.string().trim().min(3).max(96)
    if (op === 'activate') {
      rate(req, 'activate', 5)
      if (!ready()) fail(503)
      await activate(
        z.string().trim().max(128).parse(data.activation),
        username.parse(data.username),
        z.string().min(16).max(256).parse(data.password),
      )
      return response({ ok: true })
    }
    if (op === 'login' || op === 'logout') {
      rate(req, 'owner', 6)
      const cookie =
        op === 'login'
          ? await login(username.parse(data.username), z.string().max(256).parse(data.password))
          : ''
      const res = response({ ok: true })
      res.cookies.set('sy_owner', cookie, {
        httpOnly: true,
        secure: req.nextUrl.protocol === 'https:' || !!process.env.VERCEL,
        sameSite: 'strict',
        path: '/api/yatra',
        maxAge: op === 'logout' ? 0 : 28800,
      })
      return res
    }
    if (op === 'mapPin') {
      rate(req, 'mapPin', 20)
      const pin = await resolveMapShare(z.string().max(160).parse(data.url))
      if (!pin) fail(400)
      return response(pin)
    }
    if (op === 'config') {
      const offline = {
        ...preferences,
        phone: process.env.SY_SUPPORT_PHONE || '',
        connected: false,
        paused: false,
        offers: [],
      }
      try {
        if (!ready() || !(await hasOwner())) return response(offline)
        const c = await catalog()
        const { revision, offers, ...settings } = c
        return response({ ...settings, connected: true, offers: offers.filter((o) => o.active) })
      } catch {
        return response(offline)
      }
    }
    if (op === 'usageAvailable') {
      rate(req, 'usageAvailable', 100)
      return response({ available: await usageAvailable() })
    }
    if (op === 'pulse') {
      if ((!origin && req.headers.get('sec-fetch-site') !== 'same-origin') || raw.length > 1100)
        fail(403)
      rate(req, 'pulse', 100)
      if (
        req.headers.get('sec-gpc') !== '1' &&
        req.headers.get('dnt') !== '1' &&
        !/bot|spider|crawler/i.test(req.headers.get('user-agent') || '')
      )
        await record(data.visit, req.headers)
      return response({ ok: true })
    }
    const admin = await adminUser(req)
    if (op === 'analytics' || op === 'tourismImport') {
      if (!admin) fail(401)
      rate(req, 'reports', 40)
      if (op === 'analytics') return response(await dashboard(data.filter))
      await upload(data)
      return response({ ok: true })
    }
    if (op === 'status') return response({ admin, ...(await ownerStatus()) })
    if (!ready() || (!admin && !(await hasOwner()))) fail(503)
    if (
      ['dashboard', 'updateCatalog', 'manage', 'costs', 'reviewApplication', 'rotate'].includes(
        op,
      ) &&
      !admin
    )
      fail(401)
    if (fleetOps.includes(op)) {
      rate(req, 'fleet', 90)
      return response(await fleet(op, data, admin))
    }
    if (op === 'rotate') {
      rate(req, 'owner', 6)
      await rotate(
        z.string().max(256).parse(data.current),
        z.string().min(16).max(256).parse(data.replacement),
      )
      return response({ ok: true })
    }
    if (op === 'reviewApplication') {
      const id = z.uuid().parse(data.id)
      const [r] = await rows<Application>('application', id)
      if (!r) fail(404)
      const decision = z.enum(['pending', 'shortlisted', 'declined']).parse(data.decision)
      await rows<Application>(
        'application',
        id,
        { ...r.payload, decision },
        number.min(1).parse(data.version),
      )
      return response({ ok: true })
    }
    if (op === 'dashboard') {
      const offset = z
        .number()
        .int()
        .min(0)
        .max(999999)
        .parse(data.offset ?? 0)
      const [config, trips, apps] = await Promise.all([
        catalog(),
        rows<RecordTrip>('trip', '', undefined, 0, offset),
        rows<Application>('application', '', undefined, 0, offset),
      ])
      return response({
        config,
        trips: trips.map((r) => publicTrip(r, true)),
        apps: apps.map((a) => ({ ...a.payload, id: a.id, version: a.revision })),
      })
    }
    if (op === 'updateCatalog') {
      const entry = z
        .object({
          notice: z.string().max(240),
          noticeHi: z.string().max(240),
          hours: z.string().max(120),
          terms: z.string().max(1400),
          termsHi: z.string().max(1400),
          applications: z.boolean(),
          budgets: z.array(number.min(1)).min(1).max(5),
          revision: number,
          paused: z.boolean(),
          phone: z.union([phone, z.literal('')]),
          offers: z.array(offer).max(500),
        })
        .parse(data.config)
      const { revision, ...rest } = entry
      if (new Set(rest.offers.map((i) => i.id)).size !== rest.offers.length) fail(400)
      for (const o of rest.offers) {
        if (o.individual && o.individual < o.price) fail(400)
        if (o.category === 'package') {
          if (
            new Set(o.parts).size < 2 ||
            o.parts.some((k) => !services(o.city).includes(k)) ||
            o.unit !== 'unit' ||
            (o.individual && o.individual < o.price)
          )
            fail(400)
        } else if (!services(o.city).includes(o.category)) fail(400)
      }
      await rows<Catalog>('catalog', configId, rest, revision)
      return response({ ok: true })
    }
    if (op === 'apply') {
      rate(req, 'apply', 4)
      if (!(await catalog()).applications) fail(409)
      const details = z.object({ name, contact: phone, city, details: text }).parse(data)
      await rows<Application>('application', randomUUID(), {
        ...details,
        at: new Date().toISOString(),
      })
      return response({ ok: true })
    }
    if (op === 'submit') {
      if (!admin) rate(req, 'new', 6)
      const requested: Plan = plan.parse(data.plan)
      const c = await catalog()
      if (c.paused && !(admin && data.owner === true)) fail(409)
      for (const it of requested.items) {
        if (it.choice?.route && (it.category !== 'ride' || !validRoute(it.choice.route))) fail(400)
        if (!it.id) {
          if (it.category === 'package' || !services(requested.city).includes(it.category))
            fail(400)
          it.name = ''
        } else {
          const o = c.offers.find(
            (o) =>
              o.active && o.id === it.id && it.category === o.category && o.city === requested.city,
          )
          if (!o) fail(409)
          if (o.category === 'package') it.includesStay = o.parts.includes('stay')
          if (
            it.choice?.dining === 'room' &&
            (!o.roomService ||
              !o.hotelId ||
              !c.offers.some(
                (s) => s.id === o.hotelId && s.category === 'stay' && s.city === o.city && s.active,
              ) ||
              (!requested.items.some((i) => i.id === o.hotelId && i.category === 'stay') &&
                (requested.items.some((i) => i.category === 'stay') ||
                  it.choice.existingHotel !== o.hotelId)))
          )
            fail(409)
          it.name = o.name + (o.category === 'meal' && o.restaurant ? ' · ' + o.restaurant : '')
        }
      }
      if (hasStay(requested)) {
        if (
          !requested.start ||
          !requested.end ||
          requested.start < today() ||
          requested.end < requested.start
        )
          fail(400)
      } else {
        requested.start = ''
        requested.end = ''
      }
      const details = z
        .object({
          guest: name,
          traveller: z.string().trim().max(90),
          contact: phone,
          message: z.string().trim().max(900),
        })
        .parse(data)
      const { message, ...customer } = details
      const id = randomUUID(),
        key = randomBytes(32).toString('hex'),
        at = new Date().toISOString()
      const [result] = await rows<RecordTrip>('trip', id, {
        ...customer,
        tokenHash: hash(key),
        insights: {
          lines: snapshot(requested, c.offers),
          ...(admin && data.owner === true ? {} : link(data.visit, requested.city)),
        },
        at,
        status: 'requested',
        amount: 0,
        received: 0,
        providerCost: 0,
        expenses: 0,
        refund: 0,
        notes: message
          ? [{ text: message, author: admin && data.owner === true ? 'owner' : 'guest', at }]
          : [],
        ref: 'SY-' + id.split('-')[0].toUpperCase(),
        transport: requested.items.some(
          (i) =>
            i.category === 'ride' ||
            (i.category === 'package' &&
              c.offers.find((o) => o.id === i.id)?.parts.includes('ride')),
        ),
        plan: requested,
        meals: mealStops(requested, c.offers),
        terms: '',
      })
      return response({ trip: publicTrip(result), key })
    }
    rate(req, 'read', 150)
    const id = z.uuid().parse(data.id)
    const [row] = await rows<RecordTrip>('trip', id)
    if (!row) fail(404)
    const t = row.payload
    if (rideActions.includes(op))
      return response(await dispatch(op, data, row, admin && data.owner === true))
    if (op === 'verify') return response({ ref: t.ref, status: t.status, amount: t.amount })
    const asOwner = admin && data.owner === true
    if (!asOwner && !(typeof data.key === 'string' && equal(t.tokenHash, hash(data.key)))) fail(404)
    if (op === 'read') return response(publicTrip(row, asOwner))
    if (number.parse(data.version) !== (t.bookingRevision ?? row.revision)) fail(409)
    const at = new Date().toISOString()
    if (op === 'message') {
      if (!asOwner) rate(req, 'messages', 15)
      if (t.notes.length >= 150) fail(409)
      t.notes.push({ text: text.parse(data.text), author: asOwner ? 'owner' : 'guest', at })
    } else if (op === 'manage' && asOwner) {
      const next = z.enum(['quoted', 'confirmed', 'completed', 'cancelled']).parse(data.next)
      if (!allowed(t.status, next)) fail(409)
      if (next === 'quoted' && t.status === 'quoted') {
        if (t.notes.length >= 150) fail(409)
        t.notes.push({
          author: 'owner',
          at,
          text: 'Previous quote replaced / पिछला प्रस्ताव बदला गया · ₹' + t.amount + '\n' + t.terms,
        })
      }
      if (next === 'quoted') {
        t.amount = number.min(1).parse(data.amount)
        t.terms = text.parse(data.terms)
        const stops = savedMeals(t)
        if (stops.length) {
          const details = z.array(mealDetails).length(stops.length).parse(data.meals)
          t.meals = stops.map((stop, i) => {
            const change = details[i]
            // A new street address or restaurant invalidates the old map pin.
            const same = change.address === stop.address && change.place === stop.place
            return { ...change, index: stop.index, point: same ? stop.point : undefined }
          })
        }
      }
      t.status = next
      if (next === 'completed' || next === 'cancelled') delete t.dispatch
    } else if (op === 'costs' && asOwner) {
      account(t, data, at)
    } else if (op === 'accept' && !asOwner && t.status === 'quoted') {
      t.status = 'accepted'
    } else if (op === 'withdraw' && (t.status === 'requested' || t.status === 'quoted'))
      t.status = 'cancelled'
    else if (op === 'review' && t.status === 'completed' && !t.rating && !asOwner) {
      t.rating = z.number().int().min(1).max(5).parse(data.rating)
      t.review = text.parse(data.review)
    } else fail(409)
    t.bookingRevision = (t.bookingRevision ?? row.revision) + 1
    const [updated] = await rows<RecordTrip>('trip', id, t, row.revision)
    return response(publicTrip(updated, asOwner))
  } catch (err) {
    return response(
      { ok: false },
      err instanceof ApiError
        ? err.status
        : err instanceof z.ZodError || err instanceof SyntaxError
          ? 400
          : 503,
    )
  }
}
