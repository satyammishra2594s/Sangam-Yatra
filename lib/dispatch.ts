import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { ApiError, rows, type RecordTrip, type Row } from './store'
import { hideAfter, phases, nextPhase, includesRide, type Ride, type RideView } from './ride'
export type Dispatch = Ride & { keyHash: string; dispatchPhone: string; allowCalls: boolean }
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const point = z.object({ lat: z.number().min(-85).max(85), lng: z.number().min(-180).max(180) })
const words = z.string().trim().min(2).max(120)
const assignment = z.object({
  driver: words,
  vehicle: words,
  pickup: words,
  drop: words,
  pickupPin: point.optional(),
  dropPin: point.optional(),
  mode: z.enum(['gps', 'phone']),
  dispatchPhone: z.string().regex(/^\+?[1-9][0-9]{7,14}$/),
  allowCalls: z.boolean(),
  consent: z.literal(true),
})
const match = (key: unknown, hash: string) =>
  typeof key === 'string' &&
  key.length === 64 &&
  !!hash &&
  timingSafeEqual(Buffer.from(digest(key)), Buffer.from(hash))
export const rideActions = [
  'rideRead',
  'rideAssign',
  'rideRevoke',
  'ridePhone',
  'rideStage',
  'rideFix',
  'rideStop',
]
const fail = (code: number): never => {
  throw new ApiError(code)
}
const visible = (r: Dispatch | undefined, now: number, owner: boolean): Ride | null => {
  if (!r) return null
  const { keyHash, dispatchPhone, allowCalls, ...safe } = r
  const closed = safe.phase === 'finished' || now >= safe.expires
  if (closed || (safe.fix && now - safe.fix.at >= hideAfter)) delete safe.fix
  if (closed) delete safe.reportedPin
  return { ...safe, phone: owner ? dispatchPhone : allowCalls && !closed ? dispatchPhone : '' }
}
export function clearLocation(r: Dispatch) {
  delete r.fix
  delete r.reportedPin
  r.epoch++
}
export async function dispatch(
  op: string,
  data: Record<string, unknown>,
  row: Row<RecordTrip>,
  owner: boolean,
): Promise<RideView> {
  const now = Date.now()
  const trip = row.payload
  let r = trip.dispatch
  const guest = match(data.key, trip.tokenHash)
  const driver = r && match(data.driverKey, r.keyHash) && r.expires > now && r.phase !== 'finished'
  if (!owner && !guest && !driver) fail(404)
  if (trip.status !== 'confirmed' || !includesRide(trip)) fail(409)
  const view = () => ({ ride: visible(r, now, owner), now })
  if (op === 'rideRead') {
    // Expired positions disappear even if the driver's last connection was interrupted.
    if (r?.fix && now - r.fix.at >= hideAfter) {
      delete r.fix
      try {
        await save()
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 409)) throw e
      }
    }
    return view()
  }
  // Reject edits from stale assignment screens, including a former driver after reassignment.
  if ((r?.id ?? null) !== data.assignment) fail(409)
  if (op === 'rideAssign') {
    if (!owner) fail(403)
    const { consent, ...info } = assignment.parse(data)
    const driverKey = info.mode === 'gps' ? randomBytes(32).toString('hex') : undefined
    r = {
      ...info,
      city: trip.plan.city,
      id: randomUUID(),
      phase: 'assigned',
      source: 'dispatch',
      landmark: '',
      reported: now,
      marks: { assigned: now },
      phone: '',
      epoch: 0,
      keyHash: driverKey ? digest(driverKey) : '',
      expires: now + 12 * 3600000,
    }
    trip.dispatch = r
    await save()
    return { ...view(), driverKey }
  }
  if (!r) throw new ApiError(409)
  if (op === 'rideRevoke') {
    if (!owner) fail(403)
    delete trip.dispatch
    await save()
    return { ride: null, now }
  }
  if (r.expires <= now || r.phase === 'finished') fail(409)
  if (op === 'ridePhone' || op === 'rideStage') {
    const phone = op === 'ridePhone'
    if (phone ? !owner : !driver) fail(403)
    if (data.previous !== r.phase || data.reported !== r.reported) fail(409)
    const phase = z.enum(phases).parse(data.phase)
    if (phone) {
      if (data.verified !== true) fail(400)
      if (phases.indexOf(phase) < phases.indexOf(r.phase)) fail(409)
    } else if (nextPhase(r.phase) !== phase) fail(409)
    if (phone) {
      clearLocation(r)
      r.landmark = words.parse(data.landmark)
      r.reportedPin = point.optional().parse(data.reportedPin)
    } else {
      r.landmark = ''
      delete r.reportedPin
    }
    r.marks[phase] ??= now
    r.phase = phase
    r.reported = now
    r.source = phone ? 'phone' : 'driver'
    if (phase === 'finished') {
      clearLocation(r)
      r.keyHash = ''
    }
  } else {
    if (!driver) fail(403)
    if (data.epoch !== r.epoch) fail(409)
    if (op === 'rideStop') {
      clearLocation(r)
    } else if (op === 'rideFix') {
      const fix = point
        .extend({
          accuracy: z.number().min(0).max(5000),
          age: z.number().int().min(0).max(30000),
          consent: z.literal(true),
        })
        .parse(data.fix)
      const at = now - fix.age
      if (r.fix && at <= r.fix.at) fail(409)
      r.fix = { lat: fix.lat, lng: fix.lng, accuracy: Math.ceil(fix.accuracy), at }
      delete r.reportedPin
    } else fail(400)
  }
  await save()
  return view()

  async function save() {
    // A GPS ping must not invalidate a traveller's quote or chat form.
    trip.bookingRevision ??= row.revision
    await rows<RecordTrip>('trip', row.id, trip, row.revision)
  }
}
