import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assertRecentHistoryRecord,
  normalizeHistoryDate,
  normalizeHistoryNodeCode,
  normalizeHistoryRecord,
} from '../validation/history.js'
import { buildHistoryIngestKey } from '../services/historyService.js'

const validRecord = () => ({
  nodeCode: 'TEA-A-01',
  nodeName: 'A区监测点',
  temp: 24.5,
  hum: 68,
  co2: 520,
  light: 4200,
  rain: 0,
  wind: 1.8,
  recordedAt: new Date().toISOString(),
})

test('history validation normalizes a valid record', () => {
  const record = normalizeHistoryRecord(validRecord())
  assert.equal(record.nodeCode, 'TEA-A-01')
  assert.equal(record.temp, 24.5)
  assert.ok(record.recordedAt instanceof Date)
})

test('history ingestion keys are stable per source event and isolated by device', () => {
  const recordedAt = new Date('2026-08-04T08:00:00.000Z')
  const base = { nodeCode: 'TEA-A-01', sourceDevice: 'device-01', ingestKey: 'event-42', recordedAt }
  assert.equal(buildHistoryIngestKey(base), buildHistoryIngestKey({ ...base }))
  assert.notEqual(
    buildHistoryIngestKey(base),
    buildHistoryIngestKey({ ...base, sourceDevice: 'device-02' })
  )
})

test('history validation rejects missing and out-of-range metrics', () => {
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), temp: null }), /temp 不能为空/)
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), hum: 101 }), /hum 必须在/)
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), co2: -1 }), /co2 必须在/)
})

test('history validation accepts external event IDs and bounds their size', () => {
  const record = normalizeHistoryRecord({ ...validRecord(), eventId: 'sensor-event-001' })
  assert.equal(record.ingestKey, 'sensor-event-001')
  assert.throws(
    () => normalizeHistoryRecord({ ...validRecord(), ingestKey: 'x'.repeat(161) }),
    /160/
  )
})

test('history validation accepts optional oxygen and soil metrics', () => {
  const record = normalizeHistoryRecord({ ...validRecord(), o2: 20.8, soil: 56.4 })
  assert.equal(record.o2, 20.8)
  assert.equal(record.soil, 56.4)
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), o2: 101 }), /o2 必须在/)
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), soil: -1 }), /soil 必须在/)
})

test('history validation rejects invalid dates and node codes', () => {
  assert.throws(() => normalizeHistoryDate('2026-02-30'), /日期无效/)
  assert.throws(() => normalizeHistoryDate('04/08/2026'), /YYYY-MM-DD/)
  assert.throws(() => normalizeHistoryNodeCode('../A-01', { required: true }), /格式无效/)
})

test('history validation rejects future and stale current records', () => {
  const future = new Date(Date.now() + 11 * 60 * 1000).toISOString()
  assert.throws(() => normalizeHistoryRecord({ ...validRecord(), recordedAt: future }), /不能晚于/)

  const stale = normalizeHistoryRecord({
    ...validRecord(),
    recordedAt: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
  })
  assert.throws(() => assertRecentHistoryRecord(stale), /已过期/)
})
