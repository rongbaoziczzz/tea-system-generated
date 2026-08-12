const readPositiveInteger = (value, fallback) => {
  const parsed = Number.parseInt(value, 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export const runtimeConfig = Object.freeze({
  apiBaseUrl: String(import.meta.env.VITE_API_BASE_URL || '/api').trim() || '/api',
  apiTimeoutMs: readPositiveInteger(import.meta.env.VITE_API_TIMEOUT_MS, 10000),
})
