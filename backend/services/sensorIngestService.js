import { config } from '../config.js'
import { RequestValidationError } from '../errors.js'
import { ingestHistoryRecords } from './historyService.js'

const state = {
  enabled: config.sensor.ingestApiKeys.length > 0,
  lastAttemptAt: null,
  lastSuccessAt: null,
  lastError: null,
  lastCount: 0,
  lastInserted: 0,
  lastDeduplicated: 0,
  lastSourceDevice: null,
}

const pickFirst = (source, keys, fallback = null) => {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null && source?.[key] !== '') {
      return source[key]
    }
  }
  return fallback
}

const normalizeRequiredText = (value, label) => {
  const normalized = String(value || '').trim()
  if (!normalized) throw new RequestValidationError(`${label}不能为空`)
  return normalized
}

export const parseSensorPushPayload = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.records)) return payload.records
  if (Array.isArray(payload?.data)) return payload.data
  if (payload?.record && typeof payload.record === 'object') return [payload.record]
  if (payload && typeof payload === 'object') return [payload]
  throw new RequestValidationError('传感器上传内容必须是记录对象或记录数组')
}

export const normalizeSensorPushRecord = (record) => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new RequestValidationError('每条传感器记录必须是对象')
  }

  const nodeCode = normalizeRequiredText(
    pickFirst(record, ['nodeCode', 'node_code', 'deviceCode', 'sensorCode']),
    '节点编码'
  )
  const recordedAt = normalizeRequiredText(
    pickFirst(record, ['recordedAt', 'recorded_at', 'timestamp', 'time', 'datetime']),
    '采集时间'
  )
  const sourceDevice = String(
    pickFirst(record, ['sourceDevice', 'source_device', 'deviceId', 'sensorId'], nodeCode)
  ).trim()

  return {
    nodeCode,
    nodeName: String(
      pickFirst(record, ['nodeName', 'node_name', 'deviceName', 'sensorName'], nodeCode)
    ).trim() || nodeCode,
    temp: pickFirst(record, ['temp', 'temperature']),
    hum: pickFirst(record, ['hum', 'humidity']),
    co2: pickFirst(record, ['co2', 'carbonDioxide', 'carbon_dioxide']),
    o2: pickFirst(record, ['o2', 'oxygen', 'oxygenConcentration', 'oxygen_concentration']),
    light: pickFirst(record, ['light', 'illumination', 'lux']),
    soil: pickFirst(record, ['soil', 'soilHum', 'soilHumidity', 'soilMoisture', 'soil_moisture']),
    rain: pickFirst(record, ['rain', 'rainfall', 'precipitation'], 0),
    wind: pickFirst(record, ['wind', 'windSpeed', 'wind_speed'], 0),
    sourceDevice,
    ingestKey: pickFirst(record, ['ingestKey', 'ingest_key', 'eventId', 'event_id', 'messageId']),
    recordedAt,
  }
}

export const getSensorIngestStatus = () => ({ ...state })

export const ingestSensorPushPayload = async (payload) => {
  state.lastAttemptAt = new Date().toISOString()
  state.lastError = null

  try {
    const incoming = parseSensorPushPayload(payload)
    if (incoming.length === 0) throw new RequestValidationError('传感器记录不能为空')
    if (incoming.length > config.sensor.pushBatchLimit) {
      throw new RequestValidationError(
        `单次最多上传 ${config.sensor.pushBatchLimit} 条传感器记录`
      )
    }

    const records = incoming.map(normalizeSensorPushRecord)
    const result = await ingestHistoryRecords(records)
    state.lastSuccessAt = new Date().toISOString()
    state.lastCount = records.length
    state.lastInserted = result.inserted
    state.lastDeduplicated = result.deduplicated
    state.lastSourceDevice = records.at(-1)?.sourceDevice || null

    return {
      source: 'sensor-push',
      count: records.length,
      inserted: result.inserted,
      deduplicated: result.deduplicated,
      records: result.records.map((item, index) => ({
        ...records[index],
        id: item.id,
        isAnomaly: item.isAnomaly,
        deduplicated: item.deduplicated,
      })),
    }
  } catch (error) {
    state.lastError = error.message
    throw error
  }
}
