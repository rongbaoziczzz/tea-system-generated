export const SENSOR_LIMITS = Object.freeze({
  temp: { min: 18, max: 35, label: '空气温度', unit: '°C' },
  hum: { min: 45, max: 90, label: '空气湿度', unit: '%' },
  co2: { max: 1500, label: 'CO2 浓度', unit: 'ppm' },
  o2: { min: 19, max: 24, label: '氧气浓度', unit: '%' },
  light: { min: 500, max: 8000, label: '光照强度', unit: 'Lux' },
  soil: { min: 35, max: 80, label: '土壤湿度', unit: '%' },
  wind: { max: 8, label: '风速', unit: 'm/s' },
})

const isOutsideLimit = (value, limit) => {
  const numericValue = Number(value)
  if (!Number.isFinite(numericValue)) return false
  if (Number.isFinite(limit.min) && numericValue < limit.min) return true
  return Number.isFinite(limit.max) && numericValue > limit.max
}

export const getAbnormalSensorFields = (record = {}, limits = SENSOR_LIMITS) =>
  Object.entries(limits)
    .filter(([field, limit]) => isOutsideLimit(record[field], limit))
    .map(([, limit]) => limit.label)

export const isSensorRecordAnomaly = (record = {}, limits = SENSOR_LIMITS) =>
  getAbnormalSensorFields(record, limits).length > 0

export const getSensorAlarmMessages = (record = {}, limits = SENSOR_LIMITS) =>
  Object.entries(limits)
    .filter(([field, limit]) => isOutsideLimit(record[field], limit))
    .map(([field, limit]) => `${limit.label}异常：${record[field]} ${limit.unit}`)
