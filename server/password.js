import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const KEY_LEN = 64

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = scryptSync(String(password), salt, KEY_LEN)
  return `scrypt$${salt}$${derived.toString('hex')}`
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$')
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false
  const [, salt, hash] = parts
  let derived
  try {
    derived = scryptSync(String(password), salt, KEY_LEN)
  } catch {
    return false
  }
  const hashBuf = Buffer.from(hash, 'hex')
  if (hashBuf.length !== derived.length) return false
  return timingSafeEqual(hashBuf, derived)
}
