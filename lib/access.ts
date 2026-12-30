import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { type NextRequest } from 'next/server'
import { ApiError, rows, ready } from './store'
const id = '00000000-0000-4000-8000-000000000002'
type Pending = { activation: string }
type Access = { usernameHash: string; salt: string; digest: string; sessionKey: string }
const secret = () => randomBytes(32).toString('base64url')
const hash = (s: string) => createHash('sha256').update(s).digest('base64url')
const equal = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
const sign = (s: string, key: string) =>
  createHmac('sha256', key)
    .update('owner-session:' + s)
    .digest('base64url')
const nameHash = (username: string, key: string) =>
  createHmac('sha256', key)
    .update('owner-name:' + username)
    .digest('base64url')
const derive = (password: string, salt: string) =>
  new Promise<string>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (err, buf) =>
      err ? reject(err) : resolve(buf.toString('base64url')),
    )
  })
async function access() {
  const [row] = await rows<Access | Pending>('access', id)
  return row
}
export async function hasOwner() {
  if (!ready()) return false
  const row = await access()
  return !!row && 'sessionKey' in row.payload
}
// One pending record is created by the server. Its random activation code
// can only be read by the project owner in private storage. The site never
// returns the code. Activation atomically replaces it with the verifier.
export async function ownerStatus() {
  if (!ready()) return { configured: false, active: false }
  const row = await access()
  if (!row) {
    try {
      await rows<Pending>('access', id, { activation: secret() })
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) throw e
    }
  }
  return { configured: true, active: !!row && 'sessionKey' in row.payload }
}
async function credentials(username: string, password: string): Promise<Access> {
  const salt = secret(),
    sessionKey = secret()
  return {
    salt,
    digest: await derive(password, salt),
    sessionKey,
    usernameHash: nameHash(username, sessionKey),
  }
}
export async function activate(code: string, username: string, password: string) {
  const row = await access()
  if (!row || !('activation' in row.payload) || !equal(code, row.payload.activation))
    throw new ApiError(401)
  await rows<Access>('access', id, await credentials(username, password), row.revision)
}
export async function login(username: string, password: string) {
  if (!ready()) throw new ApiError(401)
  const row = await access()
  if (!row || !('digest' in row.payload)) throw new ApiError(401)
  const a = row.payload
  const proof = await derive(password, a.salt)
  if (!equal(a.digest, proof) || !equal(a.usernameHash, nameHash(username, a.sessionKey)))
    throw new ApiError(401)
  const body = [Date.now() + 8 * 3600000, row.revision, secret()].join('.')
  return body + '.' + sign(body, a.sessionKey)
}
export async function adminUser(req: NextRequest) {
  const [end, rev, nonce, sig, extra] = (req.cookies.get('sy_owner')?.value || '').split('.')
  if (!ready() || !(Number(end) > Date.now()) || !sig || extra !== undefined) return false
  const r = await access()
  if (!r || r.revision !== Number(rev) || !('sessionKey' in r.payload)) return false
  return equal(sig, sign([end, rev, nonce].join('.'), r.payload.sessionKey))
}
export async function rotate(input: string, replacement: string) {
  const r = await access()
  if (
    !r ||
    !('digest' in r.payload) ||
    !equal(await derive(input, r.payload.salt), r.payload.digest)
  )
    throw new ApiError(401)
  if (input === replacement) throw new ApiError(400)
  const salt = secret()
  await rows<Access>(
    'access',
    id,
    { ...r.payload, salt, digest: await derive(replacement, salt) },
    r.revision,
  )
}
