import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { type NextRequest } from 'next/server'
import { ApiError, rows, ready } from './store'

const derive = promisify(scrypt)
const bootstrap = () => process.env.SY_ADMIN_PASSWORD || ''
export const hasOwner = () => bootstrap().length >= 16 && bootstrap().length <= 256
const id = '00000000-0000-4000-8000-000000000002'
type Access = { salt: string; digest: string }
const hash = (s: string) => createHash('sha256').update(s).digest()
const equal = (a: string, b: string) => timingSafeEqual(hash(a), hash(b))
const sign = (s: string) =>
  createHmac('sha256', bootstrap())
    .update('owner-session:' + s)
    .digest('base64url')
async function access() {
  const [r] = await rows<Access>('access', id)
  return { revision: r?.revision || 0, record: r?.payload }
}
async function passwordMatches(input: string, record: Access | undefined) {
  if (!record) return equal(bootstrap(), input)
  const digest = (await derive(input, record.salt, 64)) as Buffer
  return equal(record.digest, digest.toString('base64'))
}
export async function login(input: string) {
  if (!hasOwner() || !ready()) throw new ApiError(401)
  const { revision, record } = await access()
  if (!(await passwordMatches(input, record))) throw new ApiError(401)
  const body = [Date.now() + 8 * 3600000, revision, randomBytes(18).toString('base64url')].join('.')
  return body + '.' + sign(body)
}
export async function adminUser(req: NextRequest) {
  const [end, rev, nonce, sig] = (req.cookies.get('sy_owner')?.value || '').split('.')
  if (
    !hasOwner() ||
    !ready() ||
    !(Number(end) > Date.now()) ||
    !sig ||
    !equal(sig, sign([end, rev, nonce].join('.')))
  )
    return false
  return Number(rev) === (await access()).revision
}
export async function rotate(input: string, replacement: string) {
  const { revision, record } = await access()
  if (!(await passwordMatches(input, record))) throw new ApiError(401)
  if (input === replacement || replacement === bootstrap()) throw new ApiError(400)
  const salt = randomBytes(24).toString('base64')
  const digest = (await derive(replacement, salt, 64)) as Buffer
  await rows<Access>('access', id, { salt, digest: digest.toString('base64') }, revision)
}
