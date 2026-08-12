const TRACEABILITY_KEY = 'tea_traceability_records'

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (error) {
    console.warn(`读取 ${key} 失败:`, error)
    return fallback
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function getTraceabilityRecords() {
  return readJson(TRACEABILITY_KEY, [])
}

export function saveTraceabilityRecord(record) {
  const list = getTraceabilityRecords()
  const index = list.findIndex((item) => item.batchNo === record.batchNo)
  const nextRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  }

  if (index >= 0) {
    list.splice(index, 1, { ...list[index], ...nextRecord })
  } else {
    list.unshift({
      ...nextRecord,
      createdAt: new Date().toISOString(),
    })
  }

  writeJson(TRACEABILITY_KEY, list.slice(0, 300))
  return nextRecord
}

export function findTraceabilityRecord(batchNo) {
  if (!batchNo) return null
  return getTraceabilityRecords().find((item) => item.batchNo === batchNo) || null
}

export function getLatestTraceabilityRecord() {
  const list = getTraceabilityRecords()
  return list[0] || null
}

export function buildTraceabilityUrl(batchNo) {
  if (!batchNo) return ''
  const encoded = encodeURIComponent(batchNo)
  if (typeof window === 'undefined') {
    return `/mobile-result?batch=${encoded}`
  }
  return `${window.location.origin}/mobile-result?batch=${encoded}`
}
