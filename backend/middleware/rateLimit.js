import crypto from 'node:crypto'
import { logger } from '../utils/logger.js'

const MAX_TRACKED_KEYS = 5000

const hashKey = (value) => crypto.createHash('sha256').update(String(value)).digest('hex')

const createLocalLimiter = ({ windowMs, max }) => {
  const entries = new Map()

  return (key, now = Date.now()) => {
    const current = entries.get(key)
    const entry = !current || current.resetAt <= now
      ? { count: 0, resetAt: now + windowMs }
      : current

    entry.count += 1
    entries.set(key, entry)

    if (entries.size > MAX_TRACKED_KEYS) {
      for (const [entryKey, value] of entries) {
        if (value.resetAt <= now) entries.delete(entryKey)
      }
      while (entries.size > MAX_TRACKED_KEYS) entries.delete(entries.keys().next().value)
    }

    return { count: entry.count, resetAt: entry.resetAt, backend: 'memory' }
  }
}

export const createFixedWindowRateLimit = ({
  windowMs,
  max,
  keyGenerator,
  redisClient = null,
  namespace = 'rate-limit',
  message = '请求过于频繁，请稍后再试',
}) => {
  const localConsume = createLocalLimiter({ windowMs, max })

  const consume = async (key) => {
    if (!redisClient) return localConsume(key)

    const redisKey = `${namespace}:${hashKey(key)}`
    const count = await redisClient.incr(redisKey)
    if (count === 1) await redisClient.pexpire(redisKey, windowMs)
    const ttl = await redisClient.pttl(redisKey)

    return {
      count,
      resetAt: Date.now() + Math.max(0, ttl),
      backend: 'redis',
    }
  }

  return async (req, res, next) => {
    const key = keyGenerator(req)
    let result

    try {
      result = await consume(key)
    } catch (error) {
      logger.warn('rate_limit.redis.degraded', { namespace, message: error.message })
      result = localConsume(key)
    }

    const now = Date.now()
    const remaining = Math.max(0, max - result.count)
    res.setHeader('RateLimit-Limit', String(max))
    res.setHeader('RateLimit-Remaining', String(remaining))
    res.setHeader('RateLimit-Reset', String(Math.ceil(result.resetAt / 1000)))
    res.setHeader('RateLimit-Policy', `${max};w=${Math.ceil(windowMs / 1000)}`)
    res.setHeader('RateLimit-Backend', result.backend)

    if (result.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((result.resetAt - now) / 1000))))
      res.status(429).json({
        code: 429,
        message,
        requestId: req.requestId,
      })
      return
    }

    next()
  }
}
