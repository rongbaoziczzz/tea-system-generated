const REQUIRED_FIELDS = ['temperature', 'humidity', 'co2', 'illumination']
const OPTIONAL_FIELDS = new Set([
  'o2',
  'soilMoisture',
  'rainfall',
  'windSpeed',
])

const toTimestamp = (value, fallback = Date.now()) => {
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : fallback
}

export const isCompleteSerialRecord = (record) => REQUIRED_FIELDS.every((key) => {
  const value = Number(record?.[key])
  return Number.isFinite(value)
})

export const createSerialRecordAccumulator = ({
  settleMs,
  optionalMaxAgeMs = 60_000,
  onFlush,
  onReject,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
}) => {
  let flushTimer = null
  let pendingRecord = null
  let latestOptionalMetrics = {}
  let latestOptionalAt = null

  const emitPending = () => {
    if (!pendingRecord) return false
    const record = pendingRecord
    pendingRecord = null

    if (!isCompleteSerialRecord(record)) {
      onReject(record)
      return false
    }

    onFlush(record)
    return true
  }

  const cancelTimer = () => {
    if (flushTimer) clearTimer(flushTimer)
    flushTimer = null
  }

  const flush = () => {
    cancelTimer()
    return emitPending()
  }

  const scheduleFlush = () => {
    cancelTimer()
    flushTimer = setTimer(() => {
      flushTimer = null
      emitPending()
    }, settleMs)
  }

  const accept = (record) => {
    const optionalEntries = Object.entries(record).filter(([key, value]) => (
      OPTIONAL_FIELDS.has(key) && value !== undefined && value !== null && value !== ''
    ))
    if (optionalEntries.length > 0) {
      latestOptionalMetrics = {
        ...latestOptionalMetrics,
        ...Object.fromEntries(optionalEntries),
      }
      latestOptionalAt = toTimestamp(record.recordedAt)
    }
    const containsCanopyData = REQUIRED_FIELDS.some((key) => record[key] !== undefined)

    if (containsCanopyData) {
      if (pendingRecord && isCompleteSerialRecord(pendingRecord)) flush()
      const recordAt = toTimestamp(record.recordedAt)
      const optionalMetricsAreFresh = latestOptionalAt !== null
        && Math.abs(recordAt - latestOptionalAt) <= optionalMaxAgeMs
      pendingRecord = {
        ...(optionalMetricsAreFresh ? latestOptionalMetrics : {}),
        ...record,
        recordedAt: record.recordedAt || new Date().toISOString(),
      }
      scheduleFlush()
      return
    }

    if (pendingRecord) {
      pendingRecord = { ...pendingRecord, ...record }
      scheduleFlush()
    }
  }

  const stop = ({ flushPending = true } = {}) => {
    cancelTimer()
    if (flushPending) emitPending()
    else pendingRecord = null
  }

  return { accept, flush, stop }
}
