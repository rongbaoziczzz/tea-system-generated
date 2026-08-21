import express from 'express'
import {
  clearHistoryData,
  getNodeOptions,
  ingestHistoryRecord,
  queryHistoryDailySummary,
  queryHistoryHead,
  queryHistoryPage,
  queryHistoryTimeline,
} from '../services/historyService.js'
import { collectHistoryRecords } from '../services/historyCollectorService.js'
import { getZhenjiangWeatherBaseline } from '../services/weatherBaselineService.js'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { USER_ROLE_ADMIN, USER_ROLE_RESEARCHER } from '../services/userService.js'
import { historyCollectorScheduler } from '../services/historyCollectorScheduler.js'
import { ingestSensorPushPayload, getSensorIngestStatus } from '../services/sensorIngestService.js'
import { requireSensorIngestAuth } from '../middleware/sensorIngestAuth.js'
import { createFixedWindowRateLimit } from '../middleware/rateLimit.js'
import { config } from '../config.js'
import { redis } from '../redis.js'
import { serialSensorService } from '../services/serialSensorService.js'

const router = express.Router()
const requireWriteAccess = requireAnyRole(USER_ROLE_ADMIN, USER_ROLE_RESEARCHER)
const sensorIngestRateLimit = createFixedWindowRateLimit({
  windowMs: 60_000,
  max: config.sensor.ingestRateLimitPerMinute,
  keyGenerator: (req) => req.ip || req.socket?.remoteAddress || 'unknown-sensor-client',
  redisClient: redis,
  namespace: 'sensor-ingest',
  message: '传感器上传频率过高，请降低请求频率或使用批量上传',
})

router.post(
  '/sensor-ingest',
  sensorIngestRateLimit,
  requireSensorIngestAuth,
  asyncHandler(async (req, res) => {
    const data = await ingestSensorPushPayload(req.body)
    res.status(201).json({ code: 0, data, message: '传感器数据已写入历史记录' })
  })
)

router.use(requireAuth)

router.post(
  '/ingest',
  requireWriteAccess,
  asyncHandler(async (req, res) => {
    const data = await ingestHistoryRecord(req.body)
    res.json({ code: 0, data, message: 'History record inserted' })
  })
)

router.post(
  '/collect',
  requireWriteAccess,
  asyncHandler(async (req, res) => {
    const data = await collectHistoryRecords(req.body)
    const messages = {
      sensor: 'Sensor records collected and inserted',
      current: 'Current monitoring snapshot inserted',
      mock: 'Explicit local records inserted',
    }
    res.json({ code: 0, data, message: messages[data.source] || 'History records inserted' })
  })
)

router.get(
  '/collector-status',
  asyncHandler(async (_req, res) => {
    res.json({
      code: 0,
      data: {
        ...historyCollectorScheduler.getStatus(),
        push: getSensorIngestStatus(),
        serial: serialSensorService.getStatus(),
      },
    })
  })
)

router.get(
  '/head',
  asyncHandler(async (req, res) => {
    res.json({ code: 0, data: await queryHistoryHead(req.query) })
  })
)

router.get(
  '/query',
  asyncHandler(async (req, res) => {
    res.json({ code: 0, data: await queryHistoryPage(req.query) })
  })
)

router.get(
  '/timeline',
  asyncHandler(async (req, res) => {
    res.json({ code: 0, data: await queryHistoryTimeline(req.query) })
  })
)

router.get(
  '/daily-summary',
  asyncHandler(async (req, res) => {
    res.json({ code: 0, data: await queryHistoryDailySummary(req.query) })
  })
)

router.get(
  '/weather-baseline',
  asyncHandler(async (_req, res) => {
    const data = await getZhenjiangWeatherBaseline(new Date())
    res.json({
      code: 0,
      data,
      message: data ? 'Weather baseline loaded' : 'Weather provider disabled',
    })
  })
)

router.get(
  '/nodes',
  asyncHandler(async (_req, res) => {
    res.json({ code: 0, data: await getNodeOptions() })
  })
)

router.delete(
  '/clear',
  requireAnyRole(USER_ROLE_ADMIN),
  asyncHandler(async (req, res) => {
    const data = await clearHistoryData(req.query)
    res.json({ code: 0, data, message: 'History cleared' })
  })
)

export default router
