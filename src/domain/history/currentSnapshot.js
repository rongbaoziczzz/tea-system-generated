const DEFAULT_VALUES = Object.freeze({
  temp: 24.5,
  hum: 68,
  co2: 520,
  o2: 20.9,
  light: 4200,
  rain: 0,
  wind: 1.8,
})

const latestFiniteValue = (values, fallback) => {
  if (!Array.isArray(values)) return fallback
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = Number(values[index])
    if (Number.isFinite(value)) return value
  }
  return fallback
}

export const buildCurrentMonitoringSnapshot = ({
  historyData = {},
  nodeCode,
  nodeName,
  recordedAt = new Date(),
}) => ({
  nodeCode: String(nodeCode || 'TEA-A-01').trim() || 'TEA-A-01',
  nodeName: String(nodeName || '茶园A区1号监测点').trim() || '茶园A区1号监测点',
  temp: latestFiniteValue(historyData.temp, DEFAULT_VALUES.temp),
  hum: latestFiniteValue(historyData.hum, DEFAULT_VALUES.hum),
  co2: latestFiniteValue(historyData.co2, DEFAULT_VALUES.co2),
  o2: latestFiniteValue(historyData.o2, DEFAULT_VALUES.o2),
  light: latestFiniteValue(historyData.light, DEFAULT_VALUES.light),
  rain: latestFiniteValue(historyData.rain, DEFAULT_VALUES.rain),
  wind: latestFiniteValue(historyData.wind, DEFAULT_VALUES.wind),
  recordedAt: new Date(recordedAt).toISOString(),
  sourceDevice: 'monitor-dashboard-current',
})
