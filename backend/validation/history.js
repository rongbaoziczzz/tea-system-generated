import { RequestValidationError } from '../errors.js'

const METRIC_RANGES = Object.freeze({
  temp: [-50, 80],
  hum: [0, 100],
  co2: [0, 10000],
  o2: [0, 100],
  light: [0, 500000],
  soil: [0, 100],
  rain: [0, 1000],
  wind: [0, 100],
})

const normalizeRequiredText = (value, label, maxLength) => {
  const normalized = String(value || '').trim()
  if (!normalized) throw new RequestValidationError(`${label}不能为空`)
  if (normalized.length > maxLength) {
    throw new RequestValidationError(`${label}不能超过 ${maxLength} 个字符`)
  }
  return normalized
}

const normalizeMetric = (value, key) => {
  if (value === null || value === undefined || String(value).trim() === '') {
    throw new RequestValidationError(`${key} 不能为空`)
  }
  const parsed = Number(value)
  const [min, max] = METRIC_RANGES[key]
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new RequestValidationError(`${key} 必须在 ${min} 到 ${max} 之间`)
  }
  return parsed
}

const normalizeOptionalMetric = (value, key) => {
  if (value === null || value === undefined || String(value).trim() === '') return null
  return normalizeMetric(value, key)
}

const normalizeIngestKey = (value) => {
  const normalized = String(value || '').trim()
  if (!normalized) return null
  if (normalized.length > 160) {
    throw new RequestValidationError('鍏ユ暟鎹敮涓€鏍囪瘑涓嶈兘瓒呰繃 160 涓瓧绗?')
  }
  return normalized
}

export const normalizeHistoryDate = (value) => {
  const normalized = String(value || '').trim()
  if (!normalized) return ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    throw new RequestValidationError('日期格式必须为 YYYY-MM-DD')
  }
  const parsed = new Date(`${normalized}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== normalized) {
    throw new RequestValidationError('日期无效')
  }
  return normalized
}

export const normalizeHistoryNodeCode = (value, { required = false } = {}) => {
  const normalized = String(value || '').trim()
  if (!normalized && !required) return ''
  if (!normalized) throw new RequestValidationError('节点编码不能为空')
  if (normalized.length > 64 || !/^[a-zA-Z0-9_.:-]+$/.test(normalized)) {
    throw new RequestValidationError('节点编码格式无效')
  }
  return normalized
}

export const normalizeHistoryRecord = (payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new RequestValidationError('历史记录必须是对象')
  }

  const recordedAt = payload.recordedAt ? new Date(payload.recordedAt) : new Date()
  if (Number.isNaN(recordedAt.getTime())) throw new RequestValidationError('记录时间无效')
  if (recordedAt.getTime() > Date.now() + 10 * 60 * 1000) {
    throw new RequestValidationError('记录时间不能晚于当前时间 10 分钟以上')
  }

  const sourceDevice = String(payload.sourceDevice || '').trim()
  if (sourceDevice.length > 128) {
    throw new RequestValidationError('数据来源不能超过 128 个字符')
  }

  return {
    nodeCode: normalizeHistoryNodeCode(payload.nodeCode, { required: true }),
    nodeName: normalizeRequiredText(payload.nodeName, '节点名称', 128),
    temp: normalizeMetric(payload.temp, 'temp'),
    hum: normalizeMetric(payload.hum, 'hum'),
    co2: normalizeMetric(payload.co2, 'co2'),
    o2: normalizeOptionalMetric(payload.o2, 'o2'),
    light: normalizeMetric(payload.light, 'light'),
    soil: normalizeOptionalMetric(payload.soil, 'soil'),
    rain: normalizeMetric(payload.rain ?? 0, 'rain'),
    wind: normalizeMetric(payload.wind ?? 0, 'wind'),
    sourceDevice: sourceDevice || null,
    ingestKey: normalizeIngestKey(payload.ingestKey ?? payload.eventId ?? payload.event_id),
    recordedAt,
  }
}

export const assertRecentHistoryRecord = (record, maxAgeMs = 24 * 60 * 60 * 1000) => {
  const recordedAt = new Date(record.recordedAt)
  if (Date.now() - recordedAt.getTime() > maxAgeMs) {
    throw new RequestValidationError('当前监测快照已过期，请刷新监测数据后重试')
  }
  return record
}
