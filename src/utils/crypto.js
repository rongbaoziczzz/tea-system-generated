import CryptoJS from 'crypto-js'

const PASSWORD_PREFIX = 'sha256:'
const LEGACY_SECRET_KEY = 'tea-system-demo-key'

export function hashPassword(plainText) {
  const digest = CryptoJS.SHA256(String(plainText)).toString()
  return `${PASSWORD_PREFIX}${digest}`
}

export function isLegacyPassword(cipherText) {
  return Boolean(cipherText) && !String(cipherText).startsWith(PASSWORD_PREFIX)
}

export function verifyPassword(plainText, storedValue) {
  const normalizedValue = String(storedValue || '')
  if (!normalizedValue) return false

  if (normalizedValue.startsWith(PASSWORD_PREFIX)) {
    return hashPassword(plainText) === normalizedValue
  }

  const bytes = CryptoJS.AES.decrypt(normalizedValue, LEGACY_SECRET_KEY)
  return bytes.toString(CryptoJS.enc.Utf8) === String(plainText)
}
