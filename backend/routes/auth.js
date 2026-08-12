import express from 'express'
import {
  USER_ROLE_ADMIN,
  registerUser,
  loginUser,
  revokeToken,
  updateOwnProfile,
  listUsers,
  adminUpdateUser,
} from '../services/userService.js'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { createFixedWindowRateLimit } from '../middleware/rateLimit.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { config } from '../config.js'
import { redis } from '../redis.js'

const router = express.Router()

const requireAdmin = requireAnyRole(USER_ROLE_ADMIN)
const loginRateLimit = createFixedWindowRateLimit({
  windowMs: config.auth.loginWindowMs,
  max: config.auth.loginMaxAttempts,
  redisClient: redis,
  namespace: 'auth-login',
  keyGenerator: (req) =>
    `${req.ip}:${String(req.body?.username || '').trim().toLowerCase() || 'anonymous'}`,
})

router.post('/register', asyncHandler(async (req, res) => {
  const data = await registerUser(req.body)
  res.json({ code: 0, data, message: '注册成功' })
}))

router.post('/login', loginRateLimit, asyncHandler(async (req, res) => {
  const data = await loginUser(req.body)
  res.json({ code: 0, data, message: '登录成功' })
}))

router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  await revokeToken(req.authToken)
  res.json({ code: 0, data: { ok: true }, message: '退出成功' })
}))

router.get('/me', requireAuth, async (req, res) => {
  res.json({ code: 0, data: req.currentUser })
})

router.put('/profile', requireAuth, asyncHandler(async (req, res) => {
  const data = await updateOwnProfile(req.currentUser.id, req.body)
  res.json({ code: 0, data, message: '资料更新成功' })
}))

router.get('/users', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  const data = await listUsers()
  res.json({ code: 0, data })
}))

router.put('/users/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const data = await adminUpdateUser(req.currentUser.id, req.params.id, req.body)
  res.json({ code: 0, data, message: '用户更新成功' })
}))

export default router
