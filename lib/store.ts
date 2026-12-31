import { preferences, type AdminTrip, type Offer } from './model'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Dispatch } from './dispatch'
export type RecordTrip = Omit<AdminTrip, 'id' | 'version'> & {
  tokenHash: string
  bookingRevision?: number
  dispatch?: Dispatch
}
export type Catalog = typeof preferences & { offers: Offer[]; paused: boolean; phone: string }
export type Application = {
  decision?: 'shortlisted' | 'declined' | 'pending'
  name: string
  contact: string
  details: string
  at: string
  city: string
}
export type Row<T> = { id: string; kind: string; revision: number; payload: T }
export const configId = '00000000-0000-4000-8000-000000000001'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
const local = process.env.SY_TEST_STORE === 'fictional-only' && !process.env.VERCEL && !url && !key
const privatePilot = process.env.VERCEL_ENV === 'production' && !!process.env.BLOB_STORE_ID
const folder = join(process.cwd(), '.local-data')
const filename = join(folder, 'test.json')
export const ready = () => Boolean(local || privatePilot || (url?.startsWith('https://') && key))
export class ApiError extends Error {
  constructor(public status: number) {
    super(String(status))
  }
}
export async function rows<T>(
  kind: string,
  id = '',
  payload?: T,
  revision = 0,
  offset = 0,
): Promise<Row<T>[]> {
  if (!ready()) throw new ApiError(503)
  const analytics = kind === 'visits' || kind === 'tourism'
  if (analytics && !local && process.env.SY_ANALYTICS_URL) {
    const {
      SY_ANALYTICS_KEY: token,
      SY_ANALYTICS_PUBLIC: apikey,
      SY_ANALYTICS_URL: base,
    } = process.env
    if (!token || !apikey || !base.startsWith('https://')) throw new ApiError(503)
    const r = await fetch(new URL('/rest/v1/rpc/sy_metrics_bridge', base), {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(9000),
      headers: { apikey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        bucket: kind,
        record_id: id || null,
        body: payload ?? null,
        expected: revision,
        skip_rows: offset,
      }),
    })
    if (!r.ok) throw new ApiError(r.status === 409 ? 409 : 503)
    const data = await r.json()
    if (!Array.isArray(data)) throw new ApiError(503)
    if (payload && !data.length) throw new ApiError(409)
    return data
  }
  if (analytics && !local && (!url || !key)) throw new ApiError(503)
  if (privatePilot && !analytics) {
    const { privateRows, Conflict } = await import('./private-store')
    try {
      return await privateRows(kind, id, payload, revision, offset)
    } catch (e) {
      throw new ApiError(e instanceof Conflict ? 409 : 503)
    }
  }
  const method = payload ? (revision ? 'PATCH' : 'POST') : 'GET'
  if (local) {
    const data: Row<T>[] = existsSync(filename) ? JSON.parse(readFileSync(filename, 'utf8')) : []
    const hits = data.filter((a) => a.kind === kind && (!id || a.id === id))
    if (!payload) return hits.slice(offset, offset + 100)
    if (revision ? hits[0]?.revision !== revision : hits.length > 0) throw new ApiError(409)
    const updated = { id, kind, payload, revision: revision + 1 }
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    const temp = join(folder, randomUUID())
    writeFileSync(temp, JSON.stringify([updated, ...data.filter((a) => a.id !== id)]), {
      mode: 0o600,
    })
    renameSync(temp, filename)
    return [updated]
  }
  const path = new URL(analytics ? '/rest/v1/sy_analytics' : '/rest/v1/sy_records', url)
  if (method !== 'POST') {
    path.searchParams.set('kind', 'eq.' + kind)
    if (id) path.searchParams.set('id', 'eq.' + id)
    if (revision) path.searchParams.set('revision', 'eq.' + revision)
    if (!id) {
      path.searchParams.set('order', 'created_at.desc,id.desc')
      path.searchParams.set('offset', String(offset))
      path.searchParams.set('limit', '100')
    }
  }
  const res = await fetch(path, {
    method,
    cache: 'no-store',
    signal: AbortSignal.timeout(9000),
    headers: {
      apikey: key!,
      ...(key?.startsWith('sb_secret_') ? {} : { authorization: 'Bearer ' + key }),
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: payload ? JSON.stringify({ id, kind, payload, revision: revision + 1 }) : undefined,
  })
  if (!res.ok) throw new ApiError(res.status === 409 ? 409 : 503)
  const result = await res.json()
  if (!Array.isArray(result)) throw new ApiError(503)
  if (payload && !result.length) throw new ApiError(409)
  return result
}
export async function catalog() {
  const [r] = await rows<Catalog>('catalog', configId)
  return r
    ? { ...r.payload, revision: r.revision }
    : {
        ...preferences,
        offers: [] as Offer[],
        phone: process.env.SY_SUPPORT_PHONE ?? '',
        paused: !local,
        applications: local,
        revision: 0,
      }
}
