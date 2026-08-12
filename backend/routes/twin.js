import express from 'express'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { USER_ROLE_ADMIN, USER_ROLE_RESEARCHER } from '../services/userService.js'
import {
  getTwinForecast,
  getTwinOverview,
  getTwinPlotDetail,
  getTwinPlots,
  getTwinTimeline,
  runTwinPrediction,
} from '../services/twinService.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { NotFoundError } from '../errors.js'

const router = express.Router()
const requireWriteAccess = requireAnyRole(USER_ROLE_ADMIN, USER_ROLE_RESEARCHER)
router.use(requireAuth)

router.get('/overview', asyncHandler(async (_req, res) => {
  res.json({ code: 0, data: await getTwinOverview() })
}))

router.get('/plots', asyncHandler(async (_req, res) => {
  res.json({ code: 0, data: await getTwinPlots() })
}))

router.get('/timeline', asyncHandler(async (_req, res) => {
  res.json({ code: 0, data: await getTwinTimeline() })
}))

router.get('/plots/:plotId', asyncHandler(async (req, res) => {
  const data = await getTwinPlotDetail(req.params.plotId)
  if (!data) throw new NotFoundError('数字孪生地块不存在')
  res.json({ code: 0, data })
}))

router.get('/forecast/:plotId', asyncHandler(async (req, res) => {
  const data = await getTwinForecast(req.params.plotId, req.query.days)
  if (!data) throw new NotFoundError('数字孪生地块不存在')
  res.json({ code: 0, data })
}))

router.post('/predict', requireWriteAccess, asyncHandler(async (req, res) => {
  const data = await runTwinPrediction(req.body || {})
  if (!data) throw new NotFoundError('数字孪生地块不存在')
  res.json({ code: 0, data })
}))

export default router
