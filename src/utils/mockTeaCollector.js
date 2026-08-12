import { appendTeaSampleRecord, readRecentTeaHistory } from '@/utils/teaStorage'
import { generateZhenjiangFittedRecord } from '@/utils/zhenjiangClimate'

/** @type {ReturnType<typeof setInterval> | null} */
let mockTimer = null

const getLatestHistoryRecord = () => {
  const history = readRecentTeaHistory()
  return Array.isArray(history) && history.length > 0 ? history[history.length - 1] : null
}

export const generateMockTeaRecord = () => {
  const previous = getLatestHistoryRecord()
  return generateZhenjiangFittedRecord(new Date(), previous || {})
}

export const startMockTeaCollector = (intervalMs = 3000) => {
  if (mockTimer) return mockTimer

  appendTeaSampleRecord(generateMockTeaRecord())

  mockTimer = setInterval(() => {
    appendTeaSampleRecord(generateMockTeaRecord())
  }, intervalMs)

  return mockTimer
}

export const stopMockTeaCollector = () => {
  if (mockTimer) {
    clearInterval(mockTimer)
    mockTimer = null
  }
}
