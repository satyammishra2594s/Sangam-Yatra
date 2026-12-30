import { get, put, BlobPreconditionFailedError } from '@vercel/blob'
import type { Row } from './store'

// This store is for a small pilot. Split owner credentials, catalog and the
// pilot queues. Each save compares the version and the storage ETag.
export class Conflict extends Error {}
export async function privateRows<T>(
  kind: string,
  id: string,
  payload: T | undefined,
  revision: number,
  offset: number,
): Promise<Row<T>[]> {
  const path = 'pilot/' + kind + '.json'
  const file = await get(path, { access: 'private', useCache: false })
  if (file && file.statusCode !== 200) throw Error('Storage read failed')
  const data: Row<T>[] = file ? await new Response(file.stream).json() : []
  if (!Array.isArray(data) || data.some((r) => r.kind !== kind))
    throw Error('Invalid storage record')
  const hits = id ? data.filter((r) => r.id === id) : data
  if (!payload) return hits.slice(offset, offset + 100)
  if (revision ? hits[0]?.revision !== revision : hits.length > 0) throw new Conflict()
  const updated = { id, kind, payload, revision: revision + 1 }
  const body = JSON.stringify(
    revision ? data.map((r) => (r.id === id ? updated : r)) : [updated, ...data],
  )
  if (Buffer.byteLength(body) > 4000000) throw Error('Pilot capacity reached')
  if (file && !file.blob.etag) throw Error('Missing storage revision')
  try {
    await put(path, body, {
      access: 'private',
      addRandomSuffix: false,
      contentType: 'application/json',
      allowOverwrite: !!file,
      ...(file ? { ifMatch: file.blob.etag } : {}),
    })
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError) throw new Conflict()
    throw e
  }
  return [updated]
}
