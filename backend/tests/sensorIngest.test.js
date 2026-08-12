import assert from 'node:assert/strict'
import test from 'node:test'
import { createSensorIngestAuth } from '../middleware/sensorIngestAuth.js'
import {
  normalizeSensorPushRecord,
  parseSensorPushPayload,
} from '../services/sensorIngestService.js'

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this },
  json(body) { this.body = body; return this },
})

test('sensor ingest authentication requires a configured matching key', () => {
  const middleware = createSensorIngestAuth({ apiKeys: ['gateway-secret'] })
  const rejected = createResponse()
  middleware({ headers: { 'x-sensor-api-key': 'wrong' } }, rejected, () => assert.fail())
  assert.equal(rejected.statusCode, 401)

  const accepted = createResponse()
  let allowed = false
  const request = { headers: { authorization: 'Bearer gateway-secret' } }
  middleware(request, accepted, () => { allowed = true })
  assert.equal(allowed, true)
  assert.match(request.sensorCredentialId, /^[a-f0-9]{16}$/)
})

test('sensor ingest authentication stays closed when no key is configured', () => {
  const middleware = createSensorIngestAuth({ apiKeys: [] })
  const response = createResponse()
  middleware({ headers: {} }, response, () => assert.fail())
  assert.equal(response.statusCode, 503)
  assert.equal(response.body.code, 'SENSOR_INGEST_DISABLED')
})

test('sensor push payload accepts batches and normalizes common field aliases', () => {
  const records = parseSensorPushPayload({ records: [{ sensorCode: 'TEA-A-01' }] })
  assert.equal(records.length, 1)

  const normalized = normalizeSensorPushRecord({
    sensorCode: 'TEA-A-01',
    sensorName: 'A区环境节点',
    sensorId: 'sensor-001',
    temperature: 24.6,
    humidity: 68.2,
    carbon_dioxide: 526,
    oxygen: 20.8,
    illumination: 4300,
    soil_moisture: 57.1,
    rainfall: 0,
    wind_speed: 1.7,
    event_id: 'evt-001',
    timestamp: '2026-08-05T08:00:00.000Z',
  })

  assert.equal(normalized.nodeCode, 'TEA-A-01')
  assert.equal(normalized.sourceDevice, 'sensor-001')
  assert.equal(normalized.temp, 24.6)
  assert.equal(normalized.o2, 20.8)
  assert.equal(normalized.soil, 57.1)
  assert.equal(normalized.ingestKey, 'evt-001')
})

test('sensor push records require node identity and collection time', () => {
  assert.throws(
    () => normalizeSensorPushRecord({ timestamp: new Date().toISOString() }),
    /节点编码不能为空/
  )
  assert.throws(
    () => normalizeSensorPushRecord({ nodeCode: 'TEA-A-01' }),
    /采集时间不能为空/
  )
})
