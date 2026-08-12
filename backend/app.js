import express from 'express'
import cors from 'cors'
import authRouter from './routes/auth.js'
import businessRouter from './routes/business.js'
import devicesRouter from './routes/devices.js'
import fusionRouter from './routes/fusion.js'
import historyRouter from './routes/history.js'
import twinRouter from './routes/twin.js'
import { config } from './config.js'
import { db } from './db.js'
import { redis } from './redis.js'
import { requestContext } from './middleware/requestContext.js'
import { logger } from './utils/logger.js'

const checkDependencies = async () => {
  const dependencies = { mysql: 'up', redis: 'up' }

  try {
    await db.query('SELECT 1')
  } catch (error) {
    dependencies.mysql = 'down'
    logger.error('readiness.mysql.failed', error)
  }

  try {
    await redis.ping()
  } catch (error) {
    dependencies.redis = 'degraded'
    logger.warn('readiness.redis.degraded', { message: error.message })
  }

  return { ready: dependencies.mysql === 'up', dependencies }
}

export const createApp = ({ readinessCheck = checkDependencies } = {}) => {
  const app = express()

  app.disable('x-powered-by')
  app.use(requestContext)
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.server.allowedOrigins.includes(origin)) {
          callback(null, true)
          return
        }
        const error = new Error('Origin not allowed')
        error.code = 'CORS_ORIGIN_DENIED'
        callback(error)
      },
    })
  )
  app.use(express.json({ limit: config.server.requestBodyLimit }))

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'tea-platform-api', timestamp: new Date().toISOString() })
  })
  app.get('/ready', async (_req, res, next) => {
    try {
      const result = await readinessCheck()
      res.status(result.ready ? 200 : 503).json(result)
    } catch (error) {
      next(error)
    }
  })

  app.use('/api/auth', authRouter)
  app.use('/api/history', historyRouter)
  app.use('/api/fusion', fusionRouter)
  app.use('/api/business', businessRouter)
  app.use('/api/devices', devicesRouter)
  app.use('/api/twin', twinRouter)

  app.use('/api', (req, res) => {
    res.status(404).json({ code: 404, message: 'API endpoint not found', requestId: req.requestId })
  })

  app.use((error, req, res, _next) => {
    if (error?.code === 'CORS_ORIGIN_DENIED') {
      res.status(403).json({ code: 403, message: 'Origin not allowed', requestId: req.requestId })
      return
    }
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ code: 400, message: '请求内容不是有效的 JSON', requestId: req.requestId })
      return
    }
    if (Number.isInteger(error?.statusCode)) {
      if (error.statusCode >= 500) {
        logger.error('http.request.failed', error, {
          requestId: req.requestId,
          path: req.originalUrl,
        })
      }
      const payload = {
        code: error.code || error.statusCode,
        message: error.message,
        requestId: req.requestId,
      }
      if (error.details !== undefined) payload.data = error.details
      res.status(error.statusCode).json(payload)
      return
    }

    logger.error('http.request.failed', error, { requestId: req.requestId, path: req.originalUrl })
    res.status(500).json({ code: 500, message: 'Internal server error', requestId: req.requestId })
  })

  return app
}
