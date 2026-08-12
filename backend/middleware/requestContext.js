import crypto from 'node:crypto'
import { logger } from '../utils/logger.js'

const normalizeRequestId = (value) => {
  const candidate = String(value || '').trim()
  return /^[a-zA-Z0-9_.:-]{1,128}$/.test(candidate) ? candidate : crypto.randomUUID()
}

export const requestContext = (req, res, next) => {
  const requestId = normalizeRequestId(req.headers['x-request-id'])
  const startedAt = process.hrtime.bigint()

  req.requestId = requestId
  res.setHeader('X-Request-Id', requestId)
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000
    logger.info('http.request.completed', {
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    })
  })

  next()
}
