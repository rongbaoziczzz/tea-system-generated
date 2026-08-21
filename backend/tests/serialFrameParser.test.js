import assert from 'node:assert/strict'
import test from 'node:test'
import { parseSerialFrame } from '../services/serialFrameParser.js'

const defaults = {
  nodeCode: 'TEA-PCB-01',
  nodeName: '茶树冠层与根区监测节点',
  sourceDevice: 'serial-gateway-pcb-01',
}
const receivedAt = new Date('2026-08-21T01:02:03.000Z')

test('serial parser flattens combined canopy and root JSON frames', () => {
  const [record] = parseSerialFrame(JSON.stringify({
    eventId: 'frame-001',
    gatewayId: 'gateway-pcb-01',
    canopy: {
      temp: 24.6,
      hum: 68.2,
      co2: 526,
      o2: 20.8,
      lux: 4300,
    },
    root: { moisture: 57.1 },
  }), defaults, receivedAt)

  assert.equal(record.nodeCode, 'TEA-PCB-01')
  assert.equal(record.deviceId, 'gateway-pcb-01')
  assert.equal(record.temperature, 24.6)
  assert.equal(record.humidity, 68.2)
  assert.equal(record.illumination, 4300)
  assert.equal(record.soilMoisture, 57.1)
  assert.equal(record.eventId, 'frame-001')
  assert.equal(record.recordedAt, receivedAt.toISOString())
})

test('serial parser accepts SSCOM-style key-value frames', () => {
  const [record] = parseSerialFrame(
    'TEMP=25.1,HUM=66.4,CO2=538,O2=20.7,LIGHT=4150,SOIL=61.2,RAIN=0,WIND=1.4',
    defaults,
    receivedAt
  )

  assert.deepEqual(
    {
      temperature: record.temperature,
      humidity: record.humidity,
      co2: record.co2,
      o2: record.o2,
      illumination: record.illumination,
      soilMoisture: record.soilMoisture,
      rainfall: record.rainfall,
      windSpeed: record.windSpeed,
    },
    {
      temperature: 25.1,
      humidity: 66.4,
      co2: 538,
      o2: 20.7,
      illumination: 4150,
      soilMoisture: 61.2,
      rainfall: 0,
      windSpeed: 1.4,
    }
  )
})

test('serial parser supports JSON record batches and rejects unknown text', () => {
  const records = parseSerialFrame(JSON.stringify({ records: [
    { temp: 24, hum: 60, co2: 500, light: 3000 },
    { temp: 25, hum: 61, co2: 510, light: 3100 },
  ] }), defaults, receivedAt)

  assert.equal(records.length, 2)
  assert.equal(records[1].temperature, 25)
  assert.notEqual(records[0].recordedAt, records[1].recordedAt)
  assert.throws(() => parseSerialFrame('PCB READY', defaults, receivedAt), /不是有效的 JSON 或键值数据/)
})
