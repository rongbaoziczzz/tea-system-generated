import { config } from '../config.js'
import { ingestHistoryRecords } from './historyService.js'
import { generateZhenjiangClimateRecord } from './zhenjiangClimate.js'
import { getZhenjiangWeatherBaseline } from './weatherBaselineService.js'
import {
  AuthorizationError,
  RequestValidationError,
  ServiceUnavailableError,
} from '../errors.js'
import { logger } from '../utils/logger.js'
import { assertRecentHistoryRecord } from '../validation/history.js'

const DEFAULT_NODE_CODE = config.history.defaultNodeCode
const DEFAULT_NODE_NAME = config.history.defaultNodeName
const DEFAULT_SENSOR_PROVIDER = config.sensor.provider
const DEFAULT_SENSOR_PULL_URL = config.sensor.pullUrl
const SENSOR_API_KEY = config.sensor.apiKey
const COLLECT_BATCH_LIMIT = config.history.collectBatchLimit
const ALLOW_MOCK_HISTORY = config.history.allowLocalData

const pickFirst = (source, keys, fallback) => {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null && source?.[key] !== '') {
      return source[key]
    }
  }
  return fallback
}

const toFiniteNumber = (value, fallback) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const normalizeNodeCode = (value) => String(value || DEFAULT_NODE_CODE).trim() || DEFAULT_NODE_CODE

const normalizeNodeName = (value) => String(value || DEFAULT_NODE_NAME).trim() || DEFAULT_NODE_NAME

const resolveRecordedAt = (record) => {
  const raw = pickFirst(
    record,
    ['recordedAt', 'timestamp', 'time', 'date', 'datetime', 'createdAt', 'updatedAt'],
    null
  )

  if (!raw) return new Date().toISOString()

  const time = new Date(raw)
  if (Number.isNaN(time.getTime())) return new Date().toISOString()
  return time.toISOString()
}

const deriveCo2 = (record, temp, hum, weatherBaseline = null) => {
  const direct = pickFirst(record, ['co2', 'carbonDioxide', 'carbon_dioxide'], null)
  if (direct !== null) return toFiniteNumber(direct, 520)

  return generateZhenjiangClimateRecord(new Date(), { temp, hum }, weatherBaseline).co2
}

const deriveLight = (record, weatherBaseline = null) => {
  const direct = pickFirst(record, ['light', 'illumination', 'lux'], null)
  if (direct !== null) return toFiniteNumber(direct, 4200)
  return generateZhenjiangClimateRecord(new Date(), {}, weatherBaseline).light
}

const deriveRain = (record, weatherBaseline = null) => {
  const direct = pickFirst(record, ['rain', 'rainfall', 'precipitation'], null)
  if (direct !== null) return toFiniteNumber(direct, 0)
  return generateZhenjiangClimateRecord(new Date(), {}, weatherBaseline).rain
}

const deriveWind = (record, weatherBaseline = null) => {
  const direct = pickFirst(record, ['wind', 'windSpeed', 'wind_speed'], null)
  if (direct !== null) return toFiniteNumber(direct, 1.5)
  return generateZhenjiangClimateRecord(new Date(), {}, weatherBaseline).wind
}

const normalizeIncomingRecord = (
  record = {},
  fallbackSource = 'mock-fitted-generator',
  weatherBaseline = null
) => {
  const climateFallback = generateZhenjiangClimateRecord(new Date(), record, weatherBaseline)
  const temp = toFiniteNumber(pickFirst(record, ['temp', 'temperature'], null), climateFallback.temp)
  const hum = toFiniteNumber(pickFirst(record, ['hum', 'humidity'], null), climateFallback.hum)
  const o2 = pickFirst(record, ['o2', 'oxygen', 'oxygenConcentration'], null)
  const soil = pickFirst(record, ['soil', 'soilHum', 'soilHumidity', 'soilMoisture', 'soil_moisture'], null)

  return {
    nodeCode: normalizeNodeCode(
      pickFirst(record, ['nodeCode', 'deviceCode', 'sensorCode', 'sensorId'], DEFAULT_NODE_CODE)
    ),
    nodeName: normalizeNodeName(
      pickFirst(record, ['nodeName', 'deviceName', 'sensorName'], DEFAULT_NODE_NAME)
    ),
    temp,
    hum,
    co2: deriveCo2(record, temp, hum, weatherBaseline),
    o2: o2 === null ? null : toFiniteNumber(o2, null),
    light: deriveLight(record, weatherBaseline),
    soil: soil === null ? null : toFiniteNumber(soil, null),
    rain: deriveRain(record, weatherBaseline),
    wind: deriveWind(record, weatherBaseline),
    sourceDevice: String(
      pickFirst(
        record,
        ['sourceDevice', 'deviceId', 'sensorId', 'collectorId', 'deviceName', 'provider'],
        fallbackSource
      )
    ),
    ingestKey: pickFirst(record, ['ingestKey', 'eventId', 'event_id', 'messageId'], null),
    recordedAt: resolveRecordedAt(record),
  }
}

const createMockRecord = (index = 0, weatherBaseline = null) => {
  const baseTime = new Date(Date.now() + index * 1000)
  const climateRecord = generateZhenjiangClimateRecord(baseTime, {}, weatherBaseline)

  return normalizeIncomingRecord(
    {
      nodeCode: DEFAULT_NODE_CODE,
      nodeName: DEFAULT_NODE_NAME,
      temp: climateRecord.temp,
      hum: climateRecord.hum,
      co2: climateRecord.co2,
      light: climateRecord.light,
      rain: climateRecord.rain,
      wind: climateRecord.wind,
      recordedAt: baseTime.toISOString(),
      sourceDevice: 'mock-fitted-generator',
    },
    'mock-fitted-generator',
    weatherBaseline
  )
}

const parseSensorResponse = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.records)) return payload.records
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.records)) return payload.data.records
  if (payload && typeof payload === 'object') return [payload]
  return []
}

const pullHttpSensorRecords = async (sensorUrl) => {
  if (!sensorUrl) return []

  const parsedUrl = new URL(sensorUrl)
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('传感器接口仅支持 HTTP 或 HTTPS')
  }

  const headers = {}
  if (SENSOR_API_KEY) {
    headers.Authorization = `Bearer ${SENSOR_API_KEY}`
  }

  const response = await fetch(sensorUrl, { headers })
  if (!response.ok) {
    throw new Error(`传感器接口请求失败，HTTP ${response.status}`)
  }

  const payload = await response.json()
  return parseSensorResponse(payload)
}

const resolveSensorRecords = async (payload = {}) => {
  const explicitSensorRecords = Array.isArray(payload.sensorRecords) ? payload.sensorRecords : []
  if (explicitSensorRecords.length > 0) {
    return explicitSensorRecords
      .slice(0, COLLECT_BATCH_LIMIT)
      .map((record) => normalizeIncomingRecord(record, 'sensor-manual'))
  }

  const provider = String(payload.provider || DEFAULT_SENSOR_PROVIDER).trim().toLowerCase()

  if (provider === 'http') {
    if (payload.sensorUrl) {
      throw new RequestValidationError('传感器地址只能由服务端 SENSOR_PULL_URL 配置')
    }

    const sensorUrl = String(DEFAULT_SENSOR_PULL_URL).trim()
    if (!sensorUrl) {
      throw new ServiceUnavailableError('未配置 SENSOR_PULL_URL')
    }
    const records = await pullHttpSensorRecords(sensorUrl)
    return records
      .slice(0, COLLECT_BATCH_LIMIT)
      .map((record) => normalizeIncomingRecord(record, 'sensor-http'))
  }

  return []
}

const resolveCurrentRecords = (payload = {}) => {
  const currentRecords = Array.isArray(payload.currentRecords) ? payload.currentRecords : []
  return currentRecords
    .slice(0, COLLECT_BATCH_LIMIT)
    .map((record) => normalizeIncomingRecord(record, 'monitor-dashboard-current'))
    .map((record) => assertRecentHistoryRecord(record))
}

const insertCollectedRecords = async (records) => {
  const result = await ingestHistoryRecords(records)
  return {
    ...result,
    records: result.records.map((item, index) => ({
      ...records[index],
      id: item.id,
      isAnomaly: item.isAnomaly,
      deduplicated: item.deduplicated,
    })),
  }
}

const resolveMockRecords = async (payload = {}) => {
  let weatherBaseline = null

  try {
    weatherBaseline = await getZhenjiangWeatherBaseline(new Date())
  } catch (error) {
    logger.warn('weather.baseline.fallback', { message: error.message })
  }

  const explicitMockRecords = Array.isArray(payload.mockRecords) ? payload.mockRecords : []
  if (explicitMockRecords.length > 0) {
    return explicitMockRecords
      .slice(0, COLLECT_BATCH_LIMIT)
      .map((record) => normalizeIncomingRecord(record, 'mock-fitted-generator', weatherBaseline))
  }

  const batchSize = Math.min(
    COLLECT_BATCH_LIMIT,
    Math.max(1, Number(payload.batchSize || 1))
  )

  return Array.from({ length: batchSize }, (_, index) => createMockRecord(index, weatherBaseline))
}

export const collectHistoryRecords = async (payload = {}) => {
  const preferredSource = String(payload.source || 'sensor').trim().toLowerCase()

  if (preferredSource === 'current') {
    const currentRecords = resolveCurrentRecords(payload)
    if (currentRecords.length === 0) {
      throw new RequestValidationError('未收到当前监测数据')
    }

    const result = await insertCollectedRecords(currentRecords)
    return { source: 'current', count: result.records.length, inserted: result.inserted, deduplicated: result.deduplicated, records: result.records }
  }

  if (preferredSource === 'mock') {
    if (!ALLOW_MOCK_HISTORY) {
      throw new AuthorizationError('服务端未开启模拟历史数据写入')
    }

    const collectedRecords = await resolveMockRecords(payload)
    const result = await insertCollectedRecords(collectedRecords)

    return { source: 'mock', count: result.records.length, inserted: result.inserted, deduplicated: result.deduplicated, records: result.records }
  }

  const collectedRecords = await resolveSensorRecords(payload)
  if (collectedRecords.length === 0) {
    throw new ServiceUnavailableError('未获取到实时传感器数据，请检查传感器服务配置')
  }

  const result = await insertCollectedRecords(collectedRecords)

  return {
    source: 'sensor',
    count: result.records.length,
    inserted: result.inserted,
    deduplicated: result.deduplicated,
    records: result.records,
  }
}
