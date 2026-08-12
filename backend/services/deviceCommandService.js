import { db } from '../db.js'
import { config } from '../config.js'
import { NotFoundError, RequestValidationError, ServiceUnavailableError } from '../errors.js'
import { logger } from '../utils/logger.js'

const MAX_COMMAND_LENGTH = 256
const MAX_GATEWAY_RESPONSE_BYTES = 32 * 1024
const ALLOWED_STATUSES = new Set(['queued', 'dispatched', 'completed', 'failed'])
const STATUS_TRANSITIONS = Object.freeze({
  queued: new Set(['dispatched', 'failed']),
  dispatched: new Set(['completed', 'failed']),
  completed: new Set(),
  failed: new Set(),
})

const normalizeCommand = (value) => {
  const command = String(value || '').trim()
  if (!command || command.length > MAX_COMMAND_LENGTH) {
    throw new RequestValidationError(`设备指令不能为空且不能超过 ${MAX_COMMAND_LENGTH} 个字符`)
  }
  return command
}

const normalizeCommandId = (value) => {
  const commandId = Number(value)
  if (!Number.isInteger(commandId) || commandId <= 0) {
    throw new RequestValidationError('指令编号无效')
  }
  return commandId
}

const parseGatewayPayload = async (response) => {
  const raw = await response.text()
  if (!raw) return null
  if (Buffer.byteLength(raw, 'utf8') > MAX_GATEWAY_RESPONSE_BYTES) {
    throw new Error('设备网关响应超过允许大小')
  }
  try {
    return JSON.parse(raw)
  } catch {
    return { raw: raw.slice(0, 4000) }
  }
}

const updateCommand = async (commandId, patch) => {
  const fields = []
  const values = []
  if (patch.status) {
    fields.push('status = ?')
    values.push(patch.status)
  }
  if (patch.gatewayResponse !== undefined) {
    fields.push('gateway_response = ?')
    values.push(patch.gatewayResponse === null ? null : JSON.stringify(patch.gatewayResponse))
  }
  if (patch.failureMessage !== undefined) {
    fields.push('failure_message = ?')
    values.push(patch.failureMessage ? String(patch.failureMessage).slice(0, 512) : null)
  }
  if (patch.dispatched) fields.push('dispatched_at = CURRENT_TIMESTAMP')
  if (patch.completed) fields.push('completed_at = CURRENT_TIMESTAMP')
  if (!fields.length) return
  values.push(commandId)
  await db.query(`UPDATE platform_device_commands SET ${fields.join(', ')} WHERE id = ?`, values)
}

const dispatchToGateway = async (command) => {
  const url = String(config.device.commandUrl || '').trim()
  if (!url) return { status: 'queued', gatewayResponse: null }

  let parsedUrl
  try {
    parsedUrl = new URL(url)
  } catch {
    throw new ServiceUnavailableError('DEVICE_COMMAND_URL 配置无效')
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new ServiceUnavailableError('设备网关地址仅支持 HTTP 或 HTTPS')
  }

  const headers = { 'Content-Type': 'application/json' }
  if (config.device.commandApiKey) headers.Authorization = `Bearer ${config.device.commandApiKey}`

  let response
  try {
    response = await fetch(parsedUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        commandId: command.id,
        deviceId: command.deviceCode,
        command: command.command,
        requestedAt: command.requestedAt,
      }),
      signal: AbortSignal.timeout(config.device.commandTimeoutMs),
    })
  } catch (error) {
    throw new ServiceUnavailableError(`设备网关不可用：${error.message}`)
  }

  const gatewayResponse = await parseGatewayPayload(response)
  if (!response.ok) {
    throw new ServiceUnavailableError(`设备网关拒绝指令，HTTP ${response.status}`)
  }
  return { status: 'dispatched', gatewayResponse }
}

const dispatchCommandRecord = async (commandRecord, { throwOnFailure = true } = {}) => {
  try {
    const dispatchResult = await dispatchToGateway(commandRecord)
    await updateCommand(commandRecord.id, {
      status: dispatchResult.status,
      gatewayResponse: dispatchResult.gatewayResponse,
      dispatched: dispatchResult.status === 'dispatched',
    })
    return dispatchResult
  } catch (error) {
    await updateCommand(commandRecord.id, {
      status: 'failed',
      failureMessage: error.message,
    })
    if (throwOnFailure) throw error
    logger.warn('device.command.dispatch.failed', {
      commandId: commandRecord.id,
      deviceId: commandRecord.deviceCode,
      message: error.message,
    })
    return { status: 'failed', gatewayResponse: null }
  }
}

export const queueDeviceCommand = async ({ deviceId, command, userId }) => {
  const normalizedCommand = normalizeCommand(command)
  const normalizedDeviceId = String(deviceId || '').trim()
  if (!normalizedDeviceId) throw new RequestValidationError('设备编号不能为空')

  const [result] = await db.query(
    `
    INSERT INTO platform_device_commands (device_id, device_code, command, requested_by)
    VALUES (?, ?, ?, ?)
    `,
    [normalizedDeviceId, normalizedDeviceId, normalizedCommand, userId || null]
  )

  const commandRecord = {
    id: result.insertId,
    deviceCode: normalizedDeviceId,
    command: normalizedCommand,
    requestedAt: new Date().toISOString(),
  }

  const dispatchResult = await dispatchCommandRecord(commandRecord)
  return {
    commandId: commandRecord.id,
    deviceId: normalizedDeviceId,
    command: normalizedCommand,
    status: dispatchResult.status,
    message: dispatchResult.status === 'dispatched'
      ? '设备指令已投递到网关'
      : '设备网关未配置，指令已进入待投递队列',
    gatewayResponse: dispatchResult.gatewayResponse,
  }
}

export const dispatchQueuedDeviceCommands = async ({ limit = 20 } = {}) => {
  if (!config.device.commandUrl) return { attempted: 0, dispatched: 0, failed: 0 }

  const normalizedLimit = Number(limit)
  if (!Number.isInteger(normalizedLimit) || normalizedLimit < 1 || normalizedLimit > 100) {
    throw new RequestValidationError('批量投递数量必须在 1 到 100 之间')
  }
  const [rows] = await db.query(
    `
    SELECT
      id,
      device_code AS deviceCode,
      command,
      requested_at AS requestedAt
    FROM platform_device_commands
    WHERE status = 'queued'
    ORDER BY requested_at ASC, id ASC
    LIMIT ?
    `,
    [normalizedLimit]
  )
  const results = await Promise.all(
    rows.map((record) => dispatchCommandRecord(record, { throwOnFailure: false }))
  )
  return {
    attempted: results.length,
    dispatched: results.filter((item) => item.status === 'dispatched').length,
    failed: results.filter((item) => item.status === 'failed').length,
  }
}

export const listDeviceCommands = async (deviceId, { limit = 50 } = {}) => {
  const normalizedDeviceId = String(deviceId || '').trim()
  const normalizedLimit = limit === undefined || limit === null || limit === '' ? 50 : Number(limit)
  if (!normalizedDeviceId) throw new RequestValidationError('设备编号不能为空')
  if (!Number.isInteger(normalizedLimit) || normalizedLimit < 1 || normalizedLimit > 200) {
    throw new RequestValidationError('指令数量必须在 1 到 200 之间')
  }

  const [rows] = await db.query(
    `
    SELECT
      id,
      device_code AS deviceId,
      command,
      status,
      gateway_response AS gatewayResponse,
      failure_message AS failureMessage,
      requested_at AS requestedAt,
      dispatched_at AS dispatchedAt,
      completed_at AS completedAt
    FROM platform_device_commands
    WHERE device_code = ?
    ORDER BY requested_at DESC, id DESC
    LIMIT ?
    `,
    [normalizedDeviceId, normalizedLimit]
  )
  return rows
}

export const updateDeviceCommandStatus = async (deviceId, commandId, status, details = {}) => {
  const normalizedDeviceId = String(deviceId || '').trim()
  const normalizedCommandId = normalizeCommandId(commandId)
  const normalizedStatus = String(status || '').trim().toLowerCase()
  if (!normalizedDeviceId) throw new RequestValidationError('设备编号不能为空')
  if (!ALLOWED_STATUSES.has(normalizedStatus)) throw new RequestValidationError('不支持的指令状态')

  const [rows] = await db.query(
    'SELECT id, status FROM platform_device_commands WHERE id = ? AND device_code = ? LIMIT 1',
    [normalizedCommandId, normalizedDeviceId]
  )
  if (!rows[0]) throw new NotFoundError('设备指令不存在')
  const currentStatus = String(rows[0].status)
  if (currentStatus !== normalizedStatus && !STATUS_TRANSITIONS[currentStatus]?.has(normalizedStatus)) {
    throw new RequestValidationError(`设备指令不能从 ${currentStatus} 变更为 ${normalizedStatus}`)
  }

  await updateCommand(normalizedCommandId, {
    status: normalizedStatus,
    failureMessage: details.failureMessage,
    completed: normalizedStatus === 'completed',
    dispatched: normalizedStatus === 'dispatched',
  })
  return { commandId: normalizedCommandId, deviceId: normalizedDeviceId, status: normalizedStatus }
}

export const validateDeviceCommand = (value) => normalizeCommand(value)
