import express from 'express'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { USER_ROLE_ADMIN, USER_ROLE_RESEARCHER } from '../services/userService.js'
import {
  createDevice,
  getDevice,
  getDeviceHistory,
  getDeviceRealtime,
  getDevices,
  removeDevice,
  restartDevice,
  sendDeviceCommand,
  syncDevices,
} from '../services/deviceService.js'
import { asyncHandler } from '../middleware/asyncHandler.js'
import { listDeviceCommands, updateDeviceCommandStatus } from '../services/deviceCommandService.js'

const router = express.Router()
const requireWriteAccess = requireAnyRole(USER_ROLE_ADMIN, USER_ROLE_RESEARCHER)

router.use(requireAuth)

router.get('/', asyncHandler(async (_req, res) => {
  res.json({ code: 0, data: await getDevices() })
}))

router.post('/sync', requireWriteAccess, asyncHandler(async (req, res) => {
  res.json({ code: 0, data: await syncDevices(req.currentUser.id) })
}))

router.post('/', requireWriteAccess, asyncHandler(async (req, res) => {
  res.status(201).json({ code: 0, data: await createDevice(req.body, req.currentUser.id) })
}))

router.get('/:deviceId/realtime', asyncHandler(async (req, res) => {
  res.json({ code: 0, data: await getDeviceRealtime(req.params.deviceId) })
}))

router.get('/:deviceId/history', asyncHandler(async (req, res) => {
  res.json({ code: 0, data: await getDeviceHistory(req.params.deviceId, { limit: req.query.limit }) })
}))

router.post('/:deviceId/restart', requireWriteAccess, asyncHandler(async (req, res) => {
  res.status(202).json({ code: 0, data: await restartDevice(req.params.deviceId, req.currentUser.id) })
}))

router.post('/:deviceId/commands', requireWriteAccess, asyncHandler(async (req, res) => {
  res.status(202).json({
    code: 0,
    data: await sendDeviceCommand(req.params.deviceId, req.body?.command, req.currentUser.id),
  })
}))

router.get('/:deviceId/commands', asyncHandler(async (req, res) => {
  await getDevice(req.params.deviceId)
  res.json({ code: 0, data: await listDeviceCommands(req.params.deviceId, { limit: req.query.limit }) })
}))

router.patch('/:deviceId/commands/:commandId', requireWriteAccess, asyncHandler(async (req, res) => {
  res.json({
    code: 0,
    data: await updateDeviceCommandStatus(
      req.params.deviceId,
      req.params.commandId,
      req.body?.status,
      req.body
    ),
  })
}))

router.delete('/:deviceId', requireWriteAccess, asyncHandler(async (req, res) => {
  res.json({ code: 0, data: await removeDevice(req.params.deviceId) })
}))

router.get('/:deviceId', asyncHandler(async (req, res) => {
  res.json({ code: 0, data: await getDevice(req.params.deviceId) })
}))

export default router
