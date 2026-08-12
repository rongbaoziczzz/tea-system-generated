import assert from 'node:assert/strict'
import test from 'node:test'
import { createApp } from '../app.js'
import { createFixedWindowRateLimit } from '../middleware/rateLimit.js'

const listen = async (app) => {
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, '127.0.0.1')
    instance.once('listening', () => resolve(instance))
    instance.once('error', reject)
  })
  const address = server.address()
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  }
}

test('health endpoint returns request tracing and security headers', async (t) => {
  const { server, baseUrl } = await listen(createApp())
  t.after(() => new Promise((resolve) => server.close(resolve)))

  const response = await fetch(`${baseUrl}/health`, {
    headers: { 'X-Request-Id': 'health-check-001' },
  })
  const payload = await response.json()

  assert.equal(response.status, 200)
  assert.equal(payload.status, 'ok')
  assert.equal(response.headers.get('x-request-id'), 'health-check-001')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
})

test('invalid request IDs are replaced and readiness reflects dependencies', async (t) => {
  const app = createApp({
    readinessCheck: async () => ({
      ready: false,
      dependencies: { mysql: 'down', redis: 'degraded' },
    }),
  })
  const { server, baseUrl } = await listen(app)
  t.after(() => new Promise((resolve) => server.close(resolve)))

  const response = await fetch(`${baseUrl}/ready`, {
    headers: { 'X-Request-Id': 'invalid request id with spaces' },
  })
  const payload = await response.json()

  assert.equal(response.status, 503)
  assert.equal(payload.ready, false)
  assert.match(response.headers.get('x-request-id'), /^[0-9a-f-]{36}$/)
})

test('invalid JSON is a 400 response with a request ID', async (t) => {
  const { server, baseUrl } = await listen(createApp())
  t.after(() => new Promise((resolve) => server.close(resolve)))

  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid',
  })
  const payload = await response.json()

  assert.equal(response.status, 400)
  assert.equal(payload.code, 400)
  assert.equal(payload.requestId, response.headers.get('x-request-id'))
})

test('fixed-window limiter blocks requests beyond its configured maximum', async () => {
  const middleware = createFixedWindowRateLimit({
    windowMs: 60_000,
    max: 2,
    keyGenerator: () => 'same-client',
  })
  const response = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
  let allowed = 0

  await middleware({}, response, () => { allowed += 1 })
  await middleware({}, response, () => { allowed += 1 })
  await middleware({}, response, () => { allowed += 1 })

  assert.equal(allowed, 2)
  assert.equal(response.statusCode, 429)
  assert.equal(response.headers['RateLimit-Remaining'], '0')
  assert.equal(response.headers['RateLimit-Backend'], 'memory')
  assert.ok(Number(response.headers['Retry-After']) >= 1)
})

test('fixed-window limiter uses Redis counters when configured', async () => {
  const counters = new Map()
  const redisCalls = []
  const fakeRedis = {
    async incr(key) {
      redisCalls.push(['incr', key])
      const count = (counters.get(key) || 0) + 1
      counters.set(key, count)
      return count
    },
    async pexpire(key, ttl) {
      redisCalls.push(['pexpire', key, ttl])
    },
    async pttl() {
      return 60_000
    },
  }
  const middleware = createFixedWindowRateLimit({
    windowMs: 60_000,
    max: 1,
    keyGenerator: () => 'shared-client',
    redisClient: fakeRedis,
    namespace: 'test-login',
  })
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
  let allowed = 0

  await middleware({}, response, () => { allowed += 1 })
  await middleware({}, response, () => { allowed += 1 })

  assert.equal(allowed, 1)
  assert.equal(response.statusCode, 429)
  assert.equal(response.headers['RateLimit-Backend'], 'redis')
  assert.equal(redisCalls.filter(([operation]) => operation === 'incr').length, 2)
  assert.equal(redisCalls.filter(([operation]) => operation === 'pexpire').length, 1)
})
