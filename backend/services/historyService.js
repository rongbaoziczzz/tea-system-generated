import crypto from 'node:crypto'
import { db } from '../db.js'
import { redis } from '../redis.js'
import { config } from '../config.js'
import { isSensorRecordAnomaly } from '../../shared/sensorRules.js'
import {
  normalizeHistoryDate,
  normalizeHistoryNodeCode,
  normalizeHistoryRecord,
} from '../validation/history.js'
import { logger } from '../utils/logger.js'
import { RequestValidationError } from '../errors.js'

const CACHE_TTL_SECONDS = config.cache.ttlSeconds
const PAGE_CACHE_PREFIX = 'history:page:'
const TIMELINE_CACHE_PREFIX = 'history:timeline:'
const DAILY_SUMMARY_CACHE_PREFIX = 'history:daily-summary:'
const NODE_CACHE_KEY = 'history:nodes'

const buildPageCacheKey = ({ date = '', nodeCode = '', page = 1, pageSize = 10 }) =>
  `${PAGE_CACHE_PREFIX}${date}:${nodeCode}:${page}:${pageSize}`

const buildTimelineCacheKey = ({ date = '', nodeCode = '' }) =>
  `${TIMELINE_CACHE_PREFIX}${date}:${nodeCode}`

const buildDailySummaryCacheKey = ({ days = 7, nodeCode = '' }) =>
  `${DAILY_SUMMARY_CACHE_PREFIX}${days}:${nodeCode}`

const normalizePositiveInt = (
  value,
  fallback,
  { min = 1, max = Number.MAX_SAFE_INTEGER, label = '参数' } = {}
) => {
  if (value === undefined || value === null || value === '') return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new RequestValidationError(`${label} 必须是 ${min} 到 ${max} 之间的整数`)
  }
  return parsed
}

const safeRedisGet = async (key) => {
  try {
    return await redis.get(key)
  } catch (error) {
    logger.warn('history.cache.get.failed', { key, message: error.message })
    return null
  }
}

const safeRedisSet = async (key, value, ttl = CACHE_TTL_SECONDS) => {
  try {
    await redis.set(key, value, 'EX', ttl)
  } catch (error) {
    logger.warn('history.cache.set.failed', { key, message: error.message })
  }
}

const safeRedisGetJson = async (key) => {
  const cached = await safeRedisGet(key)
  if (!cached) return null
  try {
    return JSON.parse(cached)
  } catch (error) {
    logger.warn('history.cache.parse.failed', { key, message: error.message })
    return null
  }
}

const clearRelatedCache = async () => {
  try {
    let cursor = '0'
    const keys = []

    do {
      const [nextCursor, batch] = await redis.scan(cursor, 'MATCH', 'history:*', 'COUNT', 100)
      cursor = nextCursor
      if (batch.length > 0) {
        keys.push(...batch)
      }
    } while (cursor !== '0')

    if (keys.length > 0) {
      await redis.del(...keys)
    }
  } catch (error) {
    logger.warn('history.cache.clear.failed', { message: error.message })
  }
}

const pad2 = (value) => String(value).padStart(2, '0')

const toDateStr = (date) => {
  const y = date.getFullYear()
  const m = pad2(date.getMonth() + 1)
  const d = pad2(date.getDate())
  return `${y}-${m}-${d}`
}

export const buildHistoryIngestKey = ({ nodeCode, sourceDevice, ingestKey, recordedAt }) => crypto
  .createHash('sha256')
  .update(JSON.stringify([
    sourceDevice || '',
    nodeCode,
    ingestKey || recordedAt.toISOString(),
  ]))
  .digest('hex')

const updateDeviceLatestSensorData = async (executor, record) => {
  await executor.query(
    `
    UPDATE platform_devices
    SET payload = JSON_SET(
      payload,
      '$.status', 'Online',
      '$.lastHeartbeatAt', ?,
      '$.latestSensorData', JSON_OBJECT(
        'temp', ?, 'hum', ?, 'co2', ?, 'o2', ?, 'light', ?, 'soil', ?,
        'rain', ?, 'wind', ?,
        'recordedAt', ?, 'nodeCode', ?
      )
    )
    WHERE (
      id = ?
      OR JSON_UNQUOTE(JSON_EXTRACT(payload, '$.nodeCode')) = ?
    )
    AND (
      JSON_EXTRACT(payload, '$.latestSensorData.recordedAt') IS NULL
      OR JSON_UNQUOTE(JSON_EXTRACT(payload, '$.latestSensorData.recordedAt')) <= ?
    )
    `,
    [
      record.recordedAt.toISOString(),
      record.temp,
      record.hum,
      record.co2,
      record.o2,
      record.light,
      record.soil,
      record.rain,
      record.wind,
      record.recordedAt.toISOString(),
      record.nodeCode,
      record.sourceDevice || '',
      record.nodeCode,
      record.recordedAt.toISOString(),
    ]
  )
}

const insertHistoryRecord = async (executor, payload) => {
  const {
    nodeCode,
    nodeName,
    temp,
    hum,
    co2,
    o2,
    light,
    soil,
    rain = 0,
    wind = 0,
    sourceDevice,
    ingestKey: providedIngestKey,
    recordedAt,
  } = normalizeHistoryRecord(payload)
  const time = recordedAt
  const ingestKey = buildHistoryIngestKey({ nodeCode, sourceDevice, ingestKey: providedIngestKey, recordedAt })

  const dateStr = toDateStr(time)

  const isAnomaly = isSensorRecordAnomaly({
    temp,
    hum,
    co2,
    o2,
    light,
    soil,
    wind,
  })

  let result
  try {
    ;[result] = await executor.query(
      `
      INSERT INTO tea_history_records
      (
        node_code, node_name, temp, hum, co2, o2, light, soil, rain, wind,
        source_device, ingest_key, is_anomaly, is_offline, recorded_at, date_str
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        nodeCode,
        nodeName,
        temp,
        hum,
        co2,
        o2,
        light,
        soil,
        rain,
        wind,
        sourceDevice || null,
        ingestKey,
        isAnomaly ? 1 : 0,
        0,
        time,
        dateStr,
      ]
    )
  } catch (error) {
    if (error?.code !== 'ER_DUP_ENTRY') throw error
    const [rows] = await executor.query(
      'SELECT id, is_anomaly AS isAnomaly FROM tea_history_records WHERE ingest_key = ? LIMIT 1',
      [ingestKey]
    )
    if (!rows[0]) throw error
    return { id: rows[0].id, isAnomaly: Boolean(rows[0].isAnomaly), deduplicated: true }
  }

  await updateDeviceLatestSensorData(executor, {
    nodeCode,
    temp,
    hum,
    co2,
    o2,
    light,
    soil,
    rain,
    wind,
    sourceDevice,
    recordedAt,
  })

  return {
    id: result.insertId,
    isAnomaly,
    deduplicated: false,
  }
}

export const ingestHistoryRecords = async (payloads) => {
  if (!Array.isArray(payloads) || payloads.length === 0) {
    throw new RequestValidationError('鍘嗗彶璁板綍鍒楄〃涓嶈兘涓虹┖')
  }

  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const records = []
    for (const payload of payloads) {
      records.push(await insertHistoryRecord(connection, payload))
    }
    await connection.commit()
    await clearRelatedCache()
    return {
      records,
      inserted: records.filter((record) => !record.deduplicated).length,
      deduplicated: records.filter((record) => record.deduplicated).length,
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

export const ingestHistoryRecord = async (payload) => {
  const result = await ingestHistoryRecords([payload])
  return result.records[0]
}

export const getNodeOptions = async () => {
  const cached = await safeRedisGetJson(NODE_CACHE_KEY)
  if (cached) return cached

  const [rows] = await db.query(
    `
    SELECT node_code AS nodeCode, MAX(node_name) AS nodeName
    FROM tea_history_records
    GROUP BY node_code
    ORDER BY node_code ASC
    `
  )

  await safeRedisSet(NODE_CACHE_KEY, JSON.stringify(rows))
  return rows
}

export const queryHistoryPage = async ({ date = '', nodeCode = '', page = 1, pageSize = 10 }) => {
  const normalizedDate = normalizeHistoryDate(date)
  const normalizedNodeCode = normalizeHistoryNodeCode(nodeCode)
  const normalizedPage = normalizePositiveInt(page, 1, { label: 'page' })
  const normalizedPageSize = normalizePositiveInt(pageSize, 10, {
    max: 5000,
    label: 'pageSize',
  })
  const cacheKey = buildPageCacheKey({
    date: normalizedDate,
    nodeCode: normalizedNodeCode,
    page: normalizedPage,
    pageSize: normalizedPageSize,
  })

  const cached = await safeRedisGetJson(cacheKey)
  if (cached) return cached

  const conditions = []
  const params = []

  if (normalizedDate) {
    conditions.push('date_str = ?')
    params.push(normalizedDate)
  }

  if (normalizedNodeCode) {
    conditions.push('node_code = ?')
    params.push(normalizedNodeCode)
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const offset = (normalizedPage - 1) * normalizedPageSize

  const [countRows] = await db.query(
    `SELECT COUNT(*) AS total FROM tea_history_records ${whereSql}`,
    params
  )

  const [rows] = await db.query(
    `
    SELECT
      id,
      node_code AS nodeCode,
      node_name AS nodeName,
      temp,
      hum,
      co2,
      o2,
      light,
      soil,
      rain,
      wind,
      source_device AS sourceDevice,
      is_anomaly AS isAnomaly,
      is_offline AS isOffline,
      DATE_FORMAT(recorded_at, '%Y-%m-%d %H:%i:%s') AS recordedAt,
      date_str AS dateStr
    FROM tea_history_records
    ${whereSql}
    ORDER BY recorded_at DESC
    LIMIT ? OFFSET ?
    `,
    [...params, normalizedPageSize, offset]
  )

  const normalizedRows = rows.map((row) => ({
    ...row,
    temp: Number(row.temp),
    hum: Number(row.hum),
    co2: Number(row.co2),
    o2: row.o2 === null ? null : Number(row.o2),
    light: Number(row.light),
    soil: row.soil === null ? null : Number(row.soil),
    rain: Number(row.rain),
    wind: Number(row.wind),
    isAnomaly: Boolean(row.isAnomaly),
    isOffline: Boolean(row.isOffline),
  }))

  const payload = {
    total: countRows[0]?.total || 0,
    records: normalizedRows,
  }

  await safeRedisSet(cacheKey, JSON.stringify(payload))
  return payload
}

export const queryHistoryHead = async ({ nodeCode = '' } = {}) => {
  const normalizedNodeCode = normalizeHistoryNodeCode(nodeCode)
  const params = []
  const whereSql = normalizedNodeCode ? 'WHERE node_code = ?' : ''
  if (normalizedNodeCode) params.push(normalizedNodeCode)

  const [rows] = await db.query(
    `
    SELECT
      id AS latestId,
      node_code AS nodeCode,
      source_device AS sourceDevice,
      DATE_FORMAT(recorded_at, '%Y-%m-%d %H:%i:%s') AS recordedAt
    FROM tea_history_records
    ${whereSql}
    ORDER BY id DESC
    LIMIT 1
    `,
    params
  )

  return rows[0] || { latestId: null, nodeCode: null, sourceDevice: null, recordedAt: null }
}

export const queryHistoryTimeline = async ({ date = '', nodeCode = '' }) => {
  const normalizedDate = normalizeHistoryDate(date)
  const normalizedNodeCode = normalizeHistoryNodeCode(nodeCode)
  const cacheKey = buildTimelineCacheKey({ date: normalizedDate, nodeCode: normalizedNodeCode })

  const cached = await safeRedisGetJson(cacheKey)
  if (cached) return cached

  const conditions = []
  const params = []

  if (normalizedDate) {
    conditions.push('date_str = ?')
    params.push(normalizedDate)
  }

  if (normalizedNodeCode) {
    conditions.push('node_code = ?')
    params.push(normalizedNodeCode)
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

  const [rows] = await db.query(
    `
    SELECT
      DATE_FORMAT(recorded_at, '%H:%i:%s') AS timeLabel,
      temp,
      hum,
      co2
    FROM tea_history_records
    ${whereSql}
    ORDER BY recorded_at ASC
    LIMIT 5000
    `,
    params
  )

  const normalizedRows = rows.map((row) => ({
    ...row,
    temp: Number(row.temp),
    hum: Number(row.hum),
    co2: Number(row.co2),
  }))

  await safeRedisSet(cacheKey, JSON.stringify(normalizedRows))
  return normalizedRows
}

export const queryHistoryDailySummary = async ({ days = 7, nodeCode = '' }) => {
  const normalizedDays = normalizePositiveInt(days, 7, { min: 1, max: 31, label: 'days' })
  const normalizedNodeCode = normalizeHistoryNodeCode(nodeCode)
  const cacheKey = buildDailySummaryCacheKey({ days: normalizedDays, nodeCode: normalizedNodeCode })

  const cached = await safeRedisGetJson(cacheKey)
  if (cached) return cached

  const endDate = new Date()
  const labels = []
  const valuesMap = {}

  for (let i = normalizedDays - 1; i >= 0; i -= 1) {
    const date = new Date(endDate)
    date.setDate(endDate.getDate() - i)
    const key = toDateStr(date)
    labels.push(key)
    valuesMap[key] = 0
  }

  const params = [labels[0], labels[labels.length - 1]]
  let whereSql = 'WHERE date_str BETWEEN ? AND ?'

  if (normalizedNodeCode) {
    whereSql += ' AND node_code = ?'
    params.push(normalizedNodeCode)
  }

  const [rows] = await db.query(
    `
    SELECT date_str AS dateStr, COUNT(*) AS total, SUM(is_anomaly) AS anomalyCount
    FROM tea_history_records
    ${whereSql}
    GROUP BY date_str
    ORDER BY date_str ASC
    `,
    params
  )

  rows.forEach((row) => {
    if (row?.dateStr in valuesMap) {
      valuesMap[row.dateStr] = Number(row.total || 0)
    }
  })

  const payload = {
    labels: labels.map((item) => item.slice(5)),
    dates: labels,
    values: labels.map((item) => valuesMap[item] || 0),
    records: rows.map((row) => ({
      dateStr: row.dateStr,
      total: Number(row.total || 0),
      anomalyCount: Number(row.anomalyCount || 0),
    })),
  }

  await safeRedisSet(cacheKey, JSON.stringify(payload))
  return payload
}

export const clearHistoryData = async ({ date = '', nodeCode = '' }) => {
  const normalizedDate = normalizeHistoryDate(date)
  const normalizedNodeCode = normalizeHistoryNodeCode(nodeCode)
  const conditions = []
  const params = []

  if (normalizedDate) {
    conditions.push('date_str = ?')
    params.push(normalizedDate)
  }

  if (normalizedNodeCode) {
    conditions.push('node_code = ?')
    params.push(normalizedNodeCode)
  }

  if (conditions.length === 0) {
    await db.query(`TRUNCATE TABLE tea_history_records`)
  } else {
    const whereSql = `WHERE ${conditions.join(' AND ')}`
    await db.query(`DELETE FROM tea_history_records ${whereSql}`, params)
  }

  await clearRelatedCache()

  return { ok: true }
}
