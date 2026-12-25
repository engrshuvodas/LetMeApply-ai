import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
const derive = promisify(scrypt)
export const validUsername = (name) =>
  typeof name === 'string' &&
  name.length <= 100 &&
  (/^[a-z0-9][a-z0-9_-]{2,39}$/.test(name) ||
    /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(name))
const key = (password, salt) =>
  derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
export async function encode(password) {
  const salt = randomBytes(32).toString('hex')
  return { salt, hash: (await key(password, salt)).toString('hex') }
}
export async function verify(password, record) {
  return (
    typeof password === 'string' &&
    password.length <= 256 &&
    timingSafeEqual(
      await key(password, record.salt),
      Buffer.from(record.hash, 'hex'),
    )
  )
}
