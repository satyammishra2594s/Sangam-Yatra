import { snapshot } from './insights'
import { randomBytes, randomUUID, createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { ApiError, catalog, rows, type RecordTrip } from './store'
import { distance, type Point } from './ride'
import { dispatch } from './dispatch'
const id = '00000000-0000-4000-8000-000000000003'
const person = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().regex(/^\+?[1-9]\d{7,14}$/),
  vehicle: z.enum(['auto', 'cab', 'erickshaw', 'van']),
  plate: z.string().trim().min(2).max(32),
  seats: z.number().int().min(1).max(20),
  city: z.enum(['gaya', 'bodh']),
  verified: z.literal(true),
})
type Partner = z.infer<typeof person> & {
  id: string
  hash: string
  until: number
  point?: Point
  at?: number
  occupied?: string
  reservedAt?: number
}
type Job = {
  trip: string
  token: string
  driver: string
  until: number
  passed: string[]
  started: number
}
type Pool = { partners: Partner[]; jobs: Job[] }
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
function verify(secret: unknown, hash: string) {
  return (
    typeof secret === 'string' &&
    secret.length === 64 &&
    timingSafeEqual(Buffer.from(digest(secret)), Buffer.from(hash))
  )
}
export const fleetOps = [
  'fleetList',
  'fleetInvite',
  'fleetRemove',
  'fleetAvailable',
  'fleetOffline',
  'fleetCheck',
  'fleetAnswer',
  'fleetFind',
  'fleetCancel',
]
export async function fleet(op: string, data: Record<string, unknown>, owner: boolean) {
  const now = Date.now()
  const [record] = await rows<Pool>('fleet', id)
  const pool = record?.payload ?? { partners: [], jobs: [] }
  const save = async () => {
    await rows<Pool>('fleet', id, pool, record?.revision || 0)
  }
  pool.partners = pool.partners.filter((p) => p.until > now)
  for (const p of pool.partners) if (p.at && now - p.at >= 75000) delete p.point
  pool.jobs = pool.jobs.filter((j) => now - j.started < 180000)
  if (['fleetList', 'fleetInvite', 'fleetRemove'].includes(op)) {
    if (!owner) throw new ApiError(401)
    if (op === 'fleetInvite') {
      const profile = person.parse(data)
      if (
        pool.partners.length >= 60 ||
        pool.partners.some(
          (p) => p.phone === profile.phone || p.plate.toUpperCase() === profile.plate.toUpperCase(),
        )
      )
        throw new ApiError(409)
      const invite = randomBytes(32).toString('hex')
      pool.partners.push({
        ...profile,
        id: randomUUID(),
        until: now + 12 * 3600000,
        hash: digest(invite),
      })
      await save()
      return { invite }
    }
    if (op === 'fleetRemove') {
      pool.partners = pool.partners.filter((p) => p.id !== data.partner)
      await save()
    }
    return {
      partners: pool.partners.map(
        ({ id, name, plate, city, vehicle, seats, point, occupied, until }) => ({
          id,
          name,
          plate,
          city,
          vehicle,
          seats,
          until,
          status: occupied ? 'On trip' : point ? 'Online' : 'Offline',
        }),
      ),
    }
  }
  const seeking = op === 'fleetFind' || op === 'fleetCancel'
  const partner = pool.partners.find((p) => verify(data.invite, p.hash) && p.until > now)
  if (!seeking && !partner) throw new ApiError(401)
  if (partner && !seeking) {
    if (op === 'fleetOffline') {
      delete partner.point
      delete partner.at
      await save()
      return { offline: true }
    }
    if (op === 'fleetAvailable') {
      if (partner.occupied) {
        if (partner.reservedAt && now - partner.reservedAt < 15000) throw new ApiError(409)
        const [t] = await rows<RecordTrip>('trip', partner.occupied)
        const r = t?.payload.dispatch
        if (r && r.dispatchPhone === partner.phone && r.phase !== 'finished' && r.expires > now)
          throw new ApiError(409)
        delete partner.occupied
      }
      if (data.consent !== true) throw new ApiError(400)
      partner.point = z
        .object({ lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) })
        .parse(data.point)
      partner.at = now
      await save()
      return { online: true }
    }
  }
  const job = seeking
    ? pool.jobs.find((j) => j.trip === data.id)
    : pool.jobs.find((j) => j.driver === partner?.id && j.until > now)
  if (!seeking && (!job || job.until <= now || !partner?.point)) {
    if (op === 'fleetAnswer') throw new ApiError(409)
    return { online: !!partner?.point }
  }
  const tripId = z.uuid().parse(seeking ? data.id : job?.trip)
  const [row] = await rows<RecordTrip>('trip', tripId)
  if (!row || (seeking && !verify(data.key, row.payload.tokenHash))) throw new ApiError(404)
  const trip = row.payload
  const item = trip.plan.items.find((i) => i.category === 'ride')
  const route = item?.choice?.route
  if (trip.status !== 'confirmed' || trip.dispatch || !route || !item) throw new ApiError(409)
  const people = trip.plan.adults + trip.plan.children
  const profile = pool.partners.find((p) => p.id === job?.driver)
  if (seeking) {
    if (op === 'fleetCancel') {
      if (job) {
        pool.jobs = pool.jobs.filter((j) => j !== job)
        await save()
      }
      return { state: 'cancelled' }
    }
    if (job && profile?.point && profile.until > now && job.until > now)
      return { state: 'sent', remaining: Math.ceil((job.until - now) / 1000) }
    const vehicle = (await catalog()).offers.find(
      (o) => o.id === item.id && o.category === 'ride' && o.city === trip.plan.city && o.active,
    )?.vehicle
    const passed = job ? [...job.passed, job.driver] : []
    const nearest = pool.partners
      .filter(
        (d) =>
          vehicle &&
          d.vehicle === vehicle &&
          d.city === trip.plan.city &&
          d.point &&
          d.seats >= people &&
          !d.occupied &&
          !passed.includes(d.id) &&
          d.until > now &&
          !pool.jobs.some((j) => j.driver === d.id && j.until > now),
      )
      .map((d) => ({ d, meters: distance(d.point!, route.from.point) }))
      .filter((x) => x.meters <= 10000)
      .sort((a, b) => a.meters - b.meters)[0]
    if (job) pool.jobs = pool.jobs.filter((j) => j !== job)
    if (!nearest) {
      if (job) await save()
      return { state: 'none' }
    }
    pool.jobs.push({
      trip: tripId,
      driver: nearest.d.id,
      until: now + 35000,
      started: job?.started || now,
      passed,
      token: randomUUID(),
    })
    await save()
    return { state: 'sent', remaining: 35 }
  }
  if (!partner || !job || job.driver !== partner.id || partner.occupied) throw new ApiError(409)
  if (op === 'fleetCheck') {
    return {
      online: true,
      offer: {
        token: job.token,
        from: route.from.name,
        to: route.to.name,
        returnTrip: route.returnTrip,
        people,
        remaining: Math.ceil((job.until - now) / 1000),
      },
    }
  }
  if (op !== 'fleetAnswer' || job.token !== data.token || typeof data.accept !== 'boolean')
    throw new ApiError(409)
  if (!data.accept) {
    job.until = 0
    await save()
    // The driver decision is private. Never expose it through the ride response.
    trip.insights ??= { lines: snapshot(trip.plan, []) }
    trip.insights.declinedDrivers = [...(trip.insights.declinedDrivers || []), partner.name]
    trip.bookingRevision ??= row.revision
    await rows('trip', row.id, trip, row.revision)
    return { declined: true }
  }
  // Reserve the driver first using a compare-and-swap. The trip write also
  // checks its revision, so a manual assignment cannot be overwritten.
  partner.occupied = tripId
  partner.reservedAt = now
  delete partner.point
  pool.jobs = pool.jobs.filter((j) => j !== job)
  await save()
  trip.insights ??= { lines: snapshot(trip.plan, []) }
  const line = trip.insights.lines[trip.plan.items.indexOf(item)]
  if (line) {
    line.provider = partner.name
    line.response = 'accepted'
  }
  const result = await dispatch(
    'rideAssign',
    {
      assignment: null,
      driver: partner.name,
      vehicle: partner.vehicle + ' · ' + partner.plate,
      dispatchPhone: partner.phone,
      mode: 'gps',
      allowCalls: false,
      consent: true,
      pickup: route.from.name,
      pickupPin: route.from.point,
      drop: route.to.name,
      dropPin: route.to.point,
    },
    row,
    true,
  )
  return { trip: tripId, assignment: result.ride?.id, driverKey: result.driverKey }
}
