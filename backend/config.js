import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(currentDir, '.env') })

const readString = (name, fallback = '') => String(process.env[name] ?? fallback).trim()

const readNumber = (name, fallback, { min = -Infinity, max = Infinity } = {}) => {
  const raw = process.env[name]
  const value = raw === undefined || raw === '' ? fallback : Number(raw)
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} must be a number between ${min} and ${max}`)
  }
  return value
}

const readInteger = (name, fallback, options = {}) => {
  const value = readNumber(name, fallback, options)
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`)
  return value
}

const readBoolean = (name, fallback = false) => {
  const raw = readString(name, fallback ? 'true' : 'false').toLowerCase()
  if (!['true', 'false'].includes(raw)) throw new Error(`${name} must be true or false`)
  return raw === 'true'
}

const readDisabledOrInteger = (name, fallback, { minEnabled, max }) => {
  const value = readInteger(name, fallback, { min: 0, max })
  if (value !== 0 && value < minEnabled) {
    throw new Error(`${name} must be 0 or an integer between ${minEnabled} and ${max}`)
  }
  return value
}

const readList = (name, fallback) =>
  readString(name, fallback)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const readEnum = (name, fallback, allowed) => {
  const value = readString(name, fallback).toLowerCase()
  if (!allowed.includes(value)) {
    throw new Error(`${name} must be one of: ${allowed.join(', ')}`)
  }
  return value
}

export const config = Object.freeze({
  environment: readString('NODE_ENV', 'development'),
  server: Object.freeze({
    host: readString('HOST', '127.0.0.1'),
    port: readInteger('PORT', 3001, { min: 1, max: 65535 }),
    allowedOrigins: Object.freeze(
      readList(
        'CORS_ORIGIN',
        'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173,http://127.0.0.1:4174,http://localhost:4174'
      )
    ),
    requestBodyLimit: readString('REQUEST_BODY_LIMIT', '256kb'),
  }),
  mysql: Object.freeze({
    host: readString('MYSQL_HOST', '127.0.0.1'),
    port: readInteger('MYSQL_PORT', 3306, { min: 1, max: 65535 }),
    user: readString('MYSQL_USER', 'root'),
    password: String(process.env.MYSQL_PASSWORD ?? ''),
    database: readString('MYSQL_DATABASE', 'tea_monitor'),
    connectionLimit: readInteger('MYSQL_CONNECTION_LIMIT', 10, { min: 1, max: 100 }),
  }),
  redis: Object.freeze({
    host: readString('REDIS_HOST', '127.0.0.1'),
    port: readInteger('REDIS_PORT', 6379, { min: 1, max: 65535 }),
    password: String(process.env.REDIS_PASSWORD ?? ''),
  }),
  cache: Object.freeze({
    ttlSeconds: readInteger('CACHE_TTL_SECONDS', 60, { min: 1, max: 86400 }),
  }),
  auth: Object.freeze({
    sessionExpireDays: readInteger('AUTH_SESSION_EXPIRE_DAYS', 7, { min: 1, max: 365 }),
    loginWindowMs: readInteger('AUTH_LOGIN_WINDOW_MS', 15 * 60 * 1000, {
      min: 1000,
      max: 24 * 60 * 60 * 1000,
    }),
    loginMaxAttempts: readInteger('AUTH_LOGIN_MAX_ATTEMPTS', 10, { min: 1, max: 1000 }),
  }),
  defaultAdmin: Object.freeze({
    username: readString('DEFAULT_ADMIN_USERNAME', 'admin') || 'admin',
    password: String(process.env.DEFAULT_ADMIN_PASSWORD ?? ''),
    name: readString('DEFAULT_ADMIN_NAME', '系统管理员'),
    email: readString('DEFAULT_ADMIN_EMAIL', 'admin@tea.local'),
    phone: readString('DEFAULT_ADMIN_PHONE', ''),
  }),
  history: Object.freeze({
    defaultNodeCode: readString('DEFAULT_HISTORY_NODE_CODE', 'TEA-A-01'),
    defaultNodeName: readString('DEFAULT_HISTORY_NODE_NAME', '茶园A区1号监测点'),
    collectBatchLimit: readInteger('HISTORY_COLLECT_BATCH_LIMIT', 10, { min: 1, max: 100 }),
    allowLocalData: readBoolean('ALLOW_MOCK_HISTORY', false),
  }),
  sensor: Object.freeze({
    provider: readString('SENSOR_PROVIDER', 'none').toLowerCase(),
    pullUrl: readString('SENSOR_PULL_URL', ''),
    apiKey: String(process.env.SENSOR_API_KEY ?? ''),
    ingestApiKeys: Object.freeze(
      readList(
        'SENSOR_INGEST_API_KEYS',
        readString('SENSOR_INGEST_API_KEY', '')
      )
    ),
    pushBatchLimit: readInteger('SENSOR_PUSH_BATCH_LIMIT', 100, { min: 1, max: 1000 }),
    ingestRateLimitPerMinute: readInteger('SENSOR_INGEST_RATE_LIMIT_PER_MINUTE', 600, {
      min: 1,
      max: 100000,
    }),
    collectIntervalMs: readDisabledOrInteger('SENSOR_COLLECT_INTERVAL_MS', 0, {
      minEnabled: 1000,
      max: 24 * 60 * 60 * 1000,
    }),
    collectOnStart: readBoolean('SENSOR_COLLECT_ON_START', false),
  }),
  serial: Object.freeze({
    portPath: readString('SENSOR_SERIAL_PORT', ''),
    baudRate: readInteger('SENSOR_SERIAL_BAUD_RATE', 9600, { min: 300, max: 921600 }),
    dataBits: readInteger('SENSOR_SERIAL_DATA_BITS', 8, { min: 5, max: 8 }),
    stopBits: readInteger('SENSOR_SERIAL_STOP_BITS', 1, { min: 1, max: 2 }),
    parity: readEnum('SENSOR_SERIAL_PARITY', 'none', ['none', 'odd', 'even', 'mark', 'space']),
    reconnectMs: readInteger('SENSOR_SERIAL_RECONNECT_MS', 5000, { min: 500, max: 60000 }),
    frameSettleMs: readInteger('SENSOR_SERIAL_FRAME_SETTLE_MS', 250, { min: 0, max: 5000 }),
    optionalMaxAgeMs: readInteger('SENSOR_SERIAL_OPTIONAL_MAX_AGE_MS', 60000, {
      min: 1000,
      max: 24 * 60 * 60 * 1000,
    }),
    nodeCode: readString('SENSOR_SERIAL_NODE_CODE', 'TEA-PCB-01'),
    nodeName: readString('SENSOR_SERIAL_NODE_NAME', '茶树冠层与根区监测节点'),
    sourceDevice: readString('SENSOR_SERIAL_SOURCE_DEVICE', 'serial-gateway-pcb-01'),
  }),
  device: Object.freeze({
    commandUrl: readString('DEVICE_COMMAND_URL', ''),
    commandApiKey: String(process.env.DEVICE_COMMAND_API_KEY ?? ''),
    commandTimeoutMs: readInteger('DEVICE_COMMAND_TIMEOUT_MS', 5000, {
      min: 500,
      max: 60000,
    }),
    offlineAfterSeconds: readInteger('DEVICE_OFFLINE_AFTER_SECONDS', 300, {
      min: 30,
      max: 86400,
    }),
  }),
  weather: Object.freeze({
    provider: readString('WEATHER_PROVIDER', 'open-meteo').toLowerCase(),
    latitude: readNumber('WEATHER_LATITUDE', 32.1886, { min: -90, max: 90 }),
    longitude: readNumber('WEATHER_LONGITUDE', 119.425, { min: -180, max: 180 }),
    timezone: readString('WEATHER_TIMEZONE', 'Asia/Shanghai'),
    cacheTtlSeconds: readInteger('WEATHER_CACHE_TTL_SECONDS', 1800, {
      min: 60,
      max: 86400,
    }),
  }),
  fusion: Object.freeze({
    resultsDir: readString('FUSION_RESULTS_DIR', ''),
  }),
})
