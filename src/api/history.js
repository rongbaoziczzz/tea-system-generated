import { http, unwrapResponse } from './http'

const cleanParams = (params = {}) => {
  const next = {}
  Object.keys(params).forEach((key) => {
    const value = params[key]
    if (value !== '' && value !== null && value !== undefined) {
      next[key] = value
    }
  })
  return next
}

export const getHistoryNodes = async () => {
  const res = await http.get('/history/nodes')
  return unwrapResponse(res)
}

export const queryHistoryPage = async (params) => {
  const res = await http.get('/history/query', {
    params: cleanParams(params),
  })
  return unwrapResponse(res)
}

export const getHistoryTimeline = async (params) => {
  const res = await http.get('/history/timeline', {
    params: cleanParams(params),
  })
  return unwrapResponse(res)
}

export const getHistoryDailySummary = async (params) => {
  const res = await http.get('/history/daily-summary', {
    params: cleanParams(params),
  })
  return unwrapResponse(res)
}

export const getWeatherBaseline = async () => {
  const res = await http.get('/history/weather-baseline')
  return unwrapResponse(res)
}

export const getHistoryCollectorStatus = async () => {
  const res = await http.get('/history/collector-status')
  return unwrapResponse(res)
}

export const getHistoryHead = async (params = {}) => {
  const res = await http.get('/history/head', {
    params: cleanParams(params),
  })
  return unwrapResponse(res)
}

export const clearHistoryRecords = async (params) => {
  const res = await http.delete('/history/clear', {
    params: cleanParams(params),
  })
  return unwrapResponse(res)
}

export const ingestHistoryRecord = async (payload) => {
  const res = await http.post('/history/ingest', payload)
  return unwrapResponse(res)
}

export const collectHistoryRecords = async (payload = {}) => {
  const res = await http.post('/history/collect', payload)
  return unwrapResponse(res)
}
