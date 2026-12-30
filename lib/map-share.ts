import { googlePoint, shortMapUrl } from './google-maps'

// Only contact Google's short-link hosts. Parse Location locally without fetching the redirect.
export async function resolveMapShare(value: string) {
  const url = shortMapUrl(value)
  if (!url) return
  try {
    const reply = await fetch(url, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(4500),
    })
    await reply.body?.cancel()
    if (reply.status >= 300 && reply.status < 400)
      return googlePoint(reply.headers.get('location') || '')
  } catch {
    return
  }
}
