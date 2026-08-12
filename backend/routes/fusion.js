import express from 'express'
import path from 'path'
import { listFusionFiles, resolveFusionFile } from '../services/fusionService.js'
import { requireAnyRole, requireAuth } from '../middleware/auth.js'
import { USER_ROLE_ADMIN, USER_ROLE_RESEARCHER } from '../services/userService.js'
import { asyncHandler } from '../middleware/asyncHandler.js'

const router = express.Router()

router.use(requireAuth, requireAnyRole(USER_ROLE_ADMIN, USER_ROLE_RESEARCHER))

router.get('/files', asyncHandler(async (req, res) => {
  const data = await listFusionFiles(req.query.dir)
  res.json({ code: 0, data, message: 'Fusion files loaded' })
}))

router.get('/file', asyncHandler(async (req, res) => {
  const target = await resolveFusionFile({
    inputDir: req.query.dir,
    fileName: req.query.name,
  })

  if (target.fileType === 'image') {
    res.sendFile(target.absolutePath)
    return
  }

  res.download(target.absolutePath, path.basename(target.fileName))
}))

export default router
