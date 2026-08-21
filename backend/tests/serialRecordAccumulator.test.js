import assert from 'node:assert/strict'
import test from 'node:test'
import { createSerialRecordAccumulator } from '../services/serialRecordAccumulator.js'

const canopyRecord = (temperature, recordedAt) => ({
  nodeCode: 'TEA-PCB-01',
  nodeName: 'PCB node',
  deviceId: 'gateway-01',
  recordedAt,
  temperature,
  humidity: 68,
  co2: 520,
  illumination: 4200,
})

test('serial accumulator merges a root frame into the pending canopy sample', () => {
  const flushed = []
  const rejected = []
  const timers = []
  const accumulator = createSerialRecordAccumulator({
    settleMs: 250,
    onFlush: (record) => flushed.push(record),
    onReject: (record) => rejected.push(record),
    setTimer: (task) => {
      timers.push(task)
      return timers.length
    },
    clearTimer: () => {},
  })

  accumulator.accept(canopyRecord(24.6, '2026-08-21T01:00:00.000Z'))
  accumulator.accept({ soilMoisture: 57.1, recordedAt: '2026-08-21T01:00:00.100Z' })
  timers.at(-1)()

  assert.equal(flushed.length, 1)
  assert.equal(flushed[0].temperature, 24.6)
  assert.equal(flushed[0].soilMoisture, 57.1)
  assert.equal(rejected.length, 0)
})

test('serial accumulator flushes a complete sample before accepting the next canopy frame', () => {
  const flushed = []
  const timers = []
  const accumulator = createSerialRecordAccumulator({
    settleMs: 250,
    onFlush: (record) => flushed.push(record),
    onReject: () => assert.fail('complete records must not be rejected'),
    setTimer: (task) => {
      timers.push(task)
      return timers.length
    },
    clearTimer: () => {},
  })

  accumulator.accept(canopyRecord(24.6, '2026-08-21T01:00:00.000Z'))
  accumulator.accept(canopyRecord(25.1, '2026-08-21T01:00:01.000Z'))
  accumulator.flush()

  assert.deepEqual(flushed.map((record) => record.temperature), [24.6, 25.1])
})

test('serial accumulator rejects incomplete data during shutdown flush', () => {
  const rejected = []
  const accumulator = createSerialRecordAccumulator({
    settleMs: 250,
    onFlush: () => assert.fail('incomplete records must not be flushed'),
    onReject: (record) => rejected.push(record),
  })

  accumulator.accept({ temperature: 24.6 })
  accumulator.stop()

  assert.equal(rejected.length, 1)
})

test('serial accumulator never fills required canopy fields from an older sample', () => {
  const flushed = []
  const rejected = []
  const accumulator = createSerialRecordAccumulator({
    settleMs: 250,
    onFlush: (record) => flushed.push(record),
    onReject: (record) => rejected.push(record),
  })

  accumulator.accept(canopyRecord(24.6, '2026-08-21T01:00:00.000Z'))
  accumulator.flush()
  accumulator.accept({ temperature: 25.1, recordedAt: '2026-08-21T01:00:01.000Z' })
  accumulator.flush()

  assert.equal(flushed.length, 1)
  assert.equal(rejected.length, 1)
  assert.equal(rejected[0].humidity, undefined)
})

test('serial accumulator does not attach stale optional root data', () => {
  const flushed = []
  const accumulator = createSerialRecordAccumulator({
    settleMs: 250,
    optionalMaxAgeMs: 1000,
    onFlush: (record) => flushed.push(record),
    onReject: () => assert.fail('complete canopy records must not be rejected'),
  })

  accumulator.accept({ soilMoisture: 57.1, recordedAt: '2026-08-21T01:00:00.000Z' })
  accumulator.accept(canopyRecord(24.6, '2026-08-21T01:00:02.000Z'))
  accumulator.flush()

  assert.equal(flushed[0].soilMoisture, undefined)
})
