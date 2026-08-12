import { db } from '../db.js'
import { config } from '../config.js'
import { ConflictError, NotFoundError, RequestValidationError } from '../errors.js'
import { queryHistoryPage } from './historyService.js'
import {
  dispatchQueuedDeviceCommands,
  listDeviceCommands,
  queueDeviceCommand,
} from './deviceCommandService.js'

const MAX_DEVICE_PAYLOAD_BYTES = 128 * 1024

const parsePayload = (payload) => {
  if (payload && typeof payload === 'object') return payload
  try {
    return JSON.parse(String(payload || '{}'))
  } catch {
    return {}
  }
}

export const validateDevicePayload = (payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new RequestValidationError('设备数据必须是对象')
  }

  const id = String(payload.id ?? '').trim()
  const name = String(payload.name ?? '').trim()
  const deviceRole = String(payload.deviceRole ?? '').trim()

  if (!id || id.length > 64) throw new RequestValidationError('设备 ID 必须为 1 到 64 个字符')
  if (!name || name.length > 128) throw new RequestValidationError('设备名称必须为 1 到 128 个字符')
  if (!deviceRole || deviceRole.length > 64) throw new RequestValidationError('设备角色不能为空且不能超过 64 个字符')

  let serialized
  try {
    serialized = JSON.stringify({ ...payload, id, name, deviceRole })
  } catch {
    throw new RequestValidationError('设备数据必须是可序列化的数据')
  }
  if (Buffer.byteLength(serialized, 'utf8') > MAX_DEVICE_PAYLOAD_BYTES) {
    throw new RequestValidationError('设备数据超过允许的最大容量')
  }

  return { ...payload, id, name, deviceRole }
}

const toDevice = (row) => row && {
  ...parsePayload(row.payload),
  id: String(row.id),
  updatedAt: row.updatedAt || row.updated_at || null,
  createdAt: row.createdAt || row.created_at || null,
}

export const getDevices = async () => {
  const [rows] = await db.query(`
    SELECT id, payload, created_at AS createdAt, updated_at AS updatedAt
    FROM platform_devices
    ORDER BY created_at ASC, id ASC
  `)
  return rows.map(toDevice)
}

export const getDevice = async (deviceId) => {
  const [rows] = await db.query(`
    SELECT id, payload, created_at AS createdAt, updated_at AS updatedAt
    FROM platform_devices
    WHERE id = ?
    LIMIT 1
  `, [String(deviceId)])
  const device = toDevice(rows[0])
  if (!device) throw new NotFoundError('设备不存在')
  return device
}

export const createDevice = async (payload, userId) => {
  const device = validateDevicePayload(payload)
  try {
    await db.query(
      'INSERT INTO platform_devices (id, payload, created_by, updated_by) VALUES (?, ?, ?, ?)',
      [device.id, JSON.stringify(device), userId, userId]
    )
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') throw new ConflictError('设备 ID 已存在')
    throw error
  }
  return getDevice(device.id)
}

export const removeDevice = async (deviceId) => {
  const [result] = await db.query('DELETE FROM platform_devices WHERE id = ?', [String(deviceId)])
  if (!result.affectedRows) throw new NotFoundError('设备不存在')
  return { id: String(deviceId), removed: true }
}

export const getDeviceRealtime = async (deviceId) => getDevice(deviceId)

export const getDeviceHistory = async (deviceId, { limit = 100 } = {}) => {
  const device = await getDevice(deviceId)
  const nodeCode = String(device.nodeCode || '').trim()
  const normalizedLimit = limit === undefined || limit === null || limit === '' ? 100 : Number(limit)
  const [history, commands] = await Promise.all([
    nodeCode
      ? queryHistoryPage({ nodeCode, page: 1, pageSize: normalizedLimit })
      : Promise.resolve({ records: [] }),
    listDeviceCommands(device.id, { limit: normalizedLimit }),
  ])
  const sensorActivities = history.records.map((record) => ({
    id: record.id,
    activityId: `history-${record.id}`,
    content: `环境采样：温度 ${record.temp} °C，湿度 ${record.hum}%，CO2 ${record.co2} ppm，光照 ${record.light} lx`,
    timestamp: record.recordedAt,
    type: record.isAnomaly ? 'warning' : 'success',
    operator: record.sourceDevice || device.name,
    record,
  }))
  const commandStatusLabels = {
    queued: '待投递',
    dispatched: '已投递',
    completed: '已完成',
    failed: '失败',
  }
  const commandActivities = commands.map((item) => ({
    id: item.id,
    activityId: `command-${item.id}`,
    content: `设备指令：${item.command}（${commandStatusLabels[item.status] || item.status}）`,
    timestamp: item.requestedAt,
    type: item.status === 'failed' ? 'danger' : item.status === 'completed' ? 'success' : 'primary',
    operator: '设备控制队列',
    command: item,
  }))
  return [...sensorActivities, ...commandActivities]
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
    .slice(0, normalizedLimit)
}

export const restartDevice = async (deviceId, userId) => {
  const device = await getDevice(deviceId)
  return queueDeviceCommand({ deviceId: device.id, command: 'restart', userId })
}

export const sendDeviceCommand = async (deviceId, command, userId) => {
  const device = await getDevice(deviceId)
  return queueDeviceCommand({ deviceId: device.id, command, userId })
}

export const resolveHeartbeatStatus = (
  device,
  now = Date.now(),
  offlineAfterSeconds = config.device.offlineAfterSeconds
) => {
  if (device.status === 'Maintenance') return device.status
  const heartbeat = device.latestSensorData?.recordedAt || device.lastHeartbeatAt
  const heartbeatTime = new Date(heartbeat || '').getTime()
  if (!Number.isFinite(heartbeatTime)) return device.status
  return now - heartbeatTime <= offlineAfterSeconds * 1000
    ? 'Online'
    : 'Offline'
}

export const syncDevices = async (userId) => {
  await dispatchQueuedDeviceCommands()
  const devices = await getDevices()
  const changed = devices
    .map((device) => ({ device, status: resolveHeartbeatStatus(device) }))
    .filter(({ device, status }) => status !== device.status)

  if (changed.length > 0) {
    const connection = await db.getConnection()
    try {
      await connection.beginTransaction()
      for (const { device, status } of changed) {
        await connection.query(
          `UPDATE platform_devices SET payload = JSON_SET(payload, '$.status', ?), updated_by = ? WHERE id = ?`,
          [status, userId || null, device.id]
        )
      }
      await connection.commit()
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  }

  return getDevices()
}
