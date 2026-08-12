import { db } from '../db.js'
import { ConflictError, RequestValidationError } from '../errors.js'

const BUSINESS_STATE_KEY = 'platform'
const MAX_STATE_BYTES = 240 * 1024
const REQUIRED_COLLECTIONS = [
  'plans',
  'workOrders',
  'strategies',
  'bases',
  'utilizationStats',
  'utilizationProjects',
  'economicsSegments',
  'knowledgeItems',
]

export class BusinessStateValidationError extends RequestValidationError {
  constructor(message) {
    super(message)
    this.name = 'BusinessStateValidationError'
  }
}

export class BusinessStateConflictError extends ConflictError {
  constructor(currentVersion) {
    super('业务数据已被其他用户更新，请刷新后重试', { currentVersion })
    this.name = 'BusinessStateConflictError'
    this.currentVersion = currentVersion
  }
}

export const validateBusinessState = (state) => {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw new BusinessStateValidationError('业务状态必须是对象')
  }

  for (const key of REQUIRED_COLLECTIONS) {
    if (!Array.isArray(state[key])) {
      throw new BusinessStateValidationError(`业务状态字段 ${key} 必须是数组`)
    }
  }

  let serialized
  try {
    serialized = JSON.stringify(state)
  } catch {
    throw new BusinessStateValidationError('业务状态必须是可序列化的数据')
  }
  if (Buffer.byteLength(serialized, 'utf8') > MAX_STATE_BYTES) {
    throw new BusinessStateValidationError('业务状态超过允许的最大容量')
  }

  return serialized
}

const parsePayload = (payload) => {
  if (payload && typeof payload === 'object') return payload
  return JSON.parse(String(payload || '{}'))
}

export const getBusinessState = async () => {
  const [rows] = await db.query(
    `
    SELECT payload, version, updated_by AS updatedBy, updated_at AS updatedAt
    FROM platform_business_state
    WHERE state_key = ?
    LIMIT 1
    `,
    [BUSINESS_STATE_KEY]
  )

  if (!rows[0]) return null
  return {
    state: parsePayload(rows[0].payload),
    version: Number(rows[0].version || 1),
    updatedBy: rows[0].updatedBy || null,
    updatedAt: rows[0].updatedAt || null,
  }
}

export const saveBusinessState = async (state, userId, expectedVersion = null) => {
  const serialized = validateBusinessState(state)
  const connection = await db.getConnection()

  try {
    await connection.beginTransaction()
    const [rows] = await connection.query(
      'SELECT version FROM platform_business_state WHERE state_key = ? FOR UPDATE',
      [BUSINESS_STATE_KEY]
    )
    const currentVersion = rows[0] ? Number(rows[0].version) : null

    if (currentVersion !== null) {
      const normalizedExpectedVersion = Number(expectedVersion)
      if (!Number.isInteger(normalizedExpectedVersion) || normalizedExpectedVersion !== currentVersion) {
        throw new BusinessStateConflictError(currentVersion)
      }

      await connection.query(
        `
        UPDATE platform_business_state
        SET payload = ?, version = version + 1, updated_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE state_key = ?
        `,
        [serialized, userId, BUSINESS_STATE_KEY]
      )
    } else {
      await connection.query(
        `
        INSERT INTO platform_business_state (state_key, payload, version, updated_by)
        VALUES (?, ?, 1, ?)
        `,
        [BUSINESS_STATE_KEY, serialized, userId]
      )
    }

    await connection.commit()
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }

  return getBusinessState()
}
