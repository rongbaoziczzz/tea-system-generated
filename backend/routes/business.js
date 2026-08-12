import express from 'express'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { USER_ROLE_ADMIN, USER_ROLE_RESEARCHER } from '../services/userService.js'
import {
  getBusinessState,
  saveBusinessState,
} from '../services/businessStateService.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const router = express.Router()

router.use(requireAuth)

router.get('/state', asyncHandler(async (_req, res) => {
  const data = await getBusinessState()
  res.json({ code: 0, data })
}))

router.put(
  '/state',
  requireAnyRole(USER_ROLE_ADMIN, USER_ROLE_RESEARCHER),
  asyncHandler(async (req, res) => {
    const data = await saveBusinessState(
      req.body?.state,
      req.currentUser.id,
      req.body?.expectedVersion
    )
    res.json({ code: 0, data, message: 'Business state saved' })
  })
)

export default router
