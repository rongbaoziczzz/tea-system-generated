const pad2 = (value) => String(value).padStart(2, '0')

export const formatNow = (date = new Date()) => {
  const year = date.getFullYear()
  const month = pad2(date.getMonth() + 1)
  const day = pad2(date.getDate())
  const hours = pad2(date.getHours())
  const minutes = pad2(date.getMinutes())
  const seconds = pad2(date.getSeconds())
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

export const toNumber = (value, fallback = 0) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export const getLatestMetric = (series, fallback = Number.NaN) => {
  if (!Array.isArray(series) || series.length === 0) return fallback
  return toNumber(series[series.length - 1], fallback)
}

export const calcTeaQuality = (temperature, light) => {
  const normalizedTemperature = toNumber(temperature, 24)
  const normalizedLight = toNumber(light, 3000)

  const polyphenol = Math.max(
    10,
    Math.min(
      30,
      15 + (normalizedTemperature - 20) * 0.8 + normalizedLight / 4000
    )
  )
  const amino = Math.max(
    2,
    Math.min(10, 6.5 - (normalizedTemperature - 20) * 0.22)
  )
  const caffeine = Math.max(
    1,
    Math.min(5, 2.2 + (normalizedTemperature - 20) * 0.08)
  )
  const catechin = Math.max(
    60,
    Math.min(
      200,
      100 + (normalizedLight / 5000) * 45 + (normalizedTemperature - 20) * 2
    )
  )
  const chlorophyll = Math.max(0.5, Math.min(3, 1.2 + normalizedLight / 6000))

  return [polyphenol, amino, caffeine, catechin, chlorophyll]
}

export const getValidDevices = (devices) => {
  if (!Array.isArray(devices)) return []
  return devices.filter((device) => {
    const latitude = Number(device?.lat)
    const longitude = Number(device?.lng)
    return Number.isFinite(latitude) && Number.isFinite(longitude)
  })
}

export const escapeHtml = (text = '') =>
  String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
