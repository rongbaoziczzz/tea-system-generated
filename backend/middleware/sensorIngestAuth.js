import crypto from 'node:crypto'
import { config } from '../config.js'

const hashCredential = (value) => crypto.createHash('sha256').update(String(value)).digest()

const getCredential = (req) => {
  const direct = String(req.headers['x-sensor-api-key'] || '').trim()
  if (direct) return direct

  const authorization = String(req.headers.authorization || '').trim()
  if (!authorization.startsWith('Bearer ')) return ''
  return authorization.slice('Bearer '.length).trim()
}

export const createSensorIngestAuth = ({ apiKeys = config.sensor.ingestApiKeys } = {}) => {
  const credentialHashes = apiKeys.filter(Boolean).map(hashCredential)

  return (req, res, next) => {
    if (credentialHashes.length === 0) {
      res.status(503).json({
        code: 'SENSOR_INGEST_DISABLED',
        message: '传感器推送接口尚未配置密钥',
        requestId: req.requestId,
      })
      return
    }

    const credential = getCredential(req)
    const candidateHash = hashCredential(credential)
    const accepted = credentialHashes.some((expectedHash) =>
      crypto.timingSafeEqual(candidateHash, expectedHash)
    )

    if (!accepted) {
      res.status(401).json({
        code: 'SENSOR_AUTHENTICATION_FAILED',
        message: '传感器凭证无效',
        requestId: req.requestId,
      })
      return
    }

    req.sensorCredentialId = candidateHash.toString('hex').slice(0, 16)
    next()
  }
}

export const requireSensorIngestAuth = createSensorIngestAuth()
