import { config } from '../config.js'

const WEATHER_PROVIDER = config.weather.provider
const WEATHER_LATITUDE = config.weather.latitude
const WEATHER_LONGITUDE = config.weather.longitude
const WEATHER_TIMEZONE = config.weather.timezone
const WEATHER_CACHE_TTL_SECONDS = config.weather.cacheTtlSeconds

let cachedBaseline = null

const toDate = (value = new Date()) => (value instanceof Date ? value : new Date(value))

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const round = (value, digits = 1) => Number(Number(value).toFixed(digits))

const getDateKey = (dateInput = new Date()) => {
  const date = toDate(dateInput)
  return date.toISOString().slice(0, 10)
}

const getHoursBetween = (start, end) => {
  const startDate = new Date(start)
  const endDate = new Date(end)

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null
  return Math.max(0, (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60))
}

const pickNearestHourlyValue = (times = [], values = [], dateInput = new Date()) => {
  if (!Array.isArray(times) || !Array.isArray(values) || times.length === 0 || values.length === 0) return null
  const target = toDate(dateInput).getTime()
  let bestIndex = -1
  let bestDelta = Number.POSITIVE_INFINITY

  times.forEach((time, index) => {
    const value = Number(values[index])
    const ts = new Date(time).getTime()
    if (!Number.isFinite(value) || Number.isNaN(ts)) return
    const delta = Math.abs(ts - target)
    if (delta < bestDelta) {
      bestDelta = delta
      bestIndex = index
    }
  })

  return bestIndex >= 0 ? round(Number(values[bestIndex]), 1) : null
}

const sumHourlyValuesUntil = (times = [], values = [], dateInput = new Date()) => {
  if (!Array.isArray(times) || !Array.isArray(values) || times.length === 0 || values.length === 0) return null
  const target = toDate(dateInput).getTime()
  const targetDateKey = getDateKey(dateInput)
  let total = 0
  let matched = false

  times.forEach((time, index) => {
    const value = Number(values[index])
    const ts = new Date(time).getTime()
    if (!Number.isFinite(value) || Number.isNaN(ts) || ts > target) return
    if (getDateKey(new Date(ts)) !== targetDateKey) return
    total += value
    matched = true
  })

  return matched ? round(total, 1) : null
}

const deriveSunHours = (daily = {}, current = {}) => {
  const sunshineHours = Number(daily.sunshine_duration) / 3600
  if (Number.isFinite(sunshineHours) && sunshineHours > 0) return round(sunshineHours, 1)

  const daylightHours = Number(daily.daylight_duration) / 3600
  const cloudCover = Number(current.cloud_cover)
  if (!Number.isFinite(daylightHours) || daylightHours <= 0) return 7.5

  const clearFactor = Number.isFinite(cloudCover) ? clamp(1 - cloudCover / 120, 0.28, 0.92) : 0.62
  return round(daylightHours * clearFactor, 1)
}

const buildWeatherBaseline = (payload = {}, dateInput = new Date()) => {
  const current = payload.current || {}
  const daily = Array.isArray(payload.daily?.time) ? {
    time: payload.daily.time?.[0],
    temperature_2m_max: payload.daily.temperature_2m_max?.[0],
    temperature_2m_min: payload.daily.temperature_2m_min?.[0],
    precipitation_sum: payload.daily.precipitation_sum?.[0],
    precipitation_probability_max: payload.daily.precipitation_probability_max?.[0],
    wind_speed_10m_max: payload.daily.wind_speed_10m_max?.[0],
    sunrise: payload.daily.sunrise?.[0],
    sunset: payload.daily.sunset?.[0],
    sunshine_duration: payload.daily.sunshine_duration?.[0],
    daylight_duration: payload.daily.daylight_duration?.[0],
  } : {}

  const currentTemp = Number(current.temperature_2m)
  const dailyMax = Number(daily.temperature_2m_max)
  const dailyMin = Number(daily.temperature_2m_min)
  const meanTempCandidates = [currentTemp, dailyMax, dailyMin].filter(Number.isFinite)
  const tempMean = meanTempCandidates.length >= 3
    ? (currentTemp + dailyMax + dailyMin) / 3
    : Number.isFinite(dailyMax) && Number.isFinite(dailyMin)
      ? (dailyMax + dailyMin) / 2
      : currentTemp

  const humidity = Number(current.relative_humidity_2m)
  const dailyRainfall = Number(daily.precipitation_sum)
  const currentRain = Number(current.precipitation)
  const wind = Number(current.wind_speed_10m)
  const windGust = Number(current.wind_gusts_10m)
  const cloudCover = Number(current.cloud_cover)
  const weatherCode = Number(current.weather_code)
  const isDay = Number(current.is_day)
  const hourlyWind = pickNearestHourlyValue(payload.hourly?.time, payload.hourly?.wind_speed_10m, dateInput)
  const hourlyWindGust = pickNearestHourlyValue(payload.hourly?.time, payload.hourly?.wind_gusts_10m, dateInput)
  const hourlyPrecipitation = pickNearestHourlyValue(payload.hourly?.time, payload.hourly?.precipitation, dateInput)
  const accumulatedRainfall = sumHourlyValuesUntil(payload.hourly?.time, payload.hourly?.precipitation, dateInput)

  return {
    source: 'open-meteo',
    provider: 'open-meteo',
    effectiveDate: daily.time || getDateKey(dateInput),
    resolvedAt: new Date().toISOString(),
    latitude: WEATHER_LATITUDE,
    longitude: WEATHER_LONGITUDE,
    timezone: payload.timezone || WEATHER_TIMEZONE,
    tempCurrent: Number.isFinite(currentTemp) ? round(currentTemp, 1) : null,
    tempMean: Number.isFinite(tempMean) ? round(tempMean, 1) : null,
    tempMin: Number.isFinite(dailyMin) ? round(dailyMin, 1) : null,
    tempMax: Number.isFinite(dailyMax) ? round(dailyMax, 1) : null,
    humidity: Number.isFinite(humidity) ? round(humidity, 1) : null,
    rainfall: Number.isFinite(accumulatedRainfall)
      ? round(accumulatedRainfall, 1)
      : Number.isFinite(currentRain)
        ? round(currentRain, 1)
        : Number.isFinite(dailyRainfall)
          ? round(dailyRainfall, 1)
          : 0,
    rainfallDaily: Number.isFinite(accumulatedRainfall)
      ? round(accumulatedRainfall, 1)
      : Number.isFinite(currentRain)
        ? round(currentRain, 1)
        : Number.isFinite(dailyRainfall)
          ? round(dailyRainfall, 1)
          : 0,
    rainfallForecast: Number.isFinite(dailyRainfall) ? round(dailyRainfall, 1) : null,
    currentPrecipitation: Number.isFinite(currentRain) ? round(currentRain, 1) : null,
    hourlyPrecipitation: Number.isFinite(hourlyPrecipitation) ? round(hourlyPrecipitation, 1) : null,
    rainProbability: Number.isFinite(Number(daily.precipitation_probability_max))
      ? round(Number(daily.precipitation_probability_max), 0)
      : null,
    wind: Number.isFinite(wind)
      ? round(wind, 1)
      : Number.isFinite(hourlyWind)
        ? round(hourlyWind, 1)
        : Number.isFinite(Number(daily.wind_speed_10m_max))
      ? round(Number(daily.wind_speed_10m_max) * 0.58, 1)
      : null,
    windGust: Number.isFinite(windGust)
      ? round(windGust, 1)
      : Number.isFinite(hourlyWindGust)
        ? round(hourlyWindGust, 1)
        : Number.isFinite(Number(daily.wind_speed_10m_max))
          ? round(Number(daily.wind_speed_10m_max), 1)
          : null,
    cloudCover: Number.isFinite(cloudCover) ? round(cloudCover, 0) : null,
    weatherCode: Number.isFinite(weatherCode) ? round(weatherCode, 0) : null,
    isDay: Number.isFinite(isDay) ? round(isDay, 0) : null,
    sunHours: deriveSunHours(daily, current),
    daylightHours: (() => {
      const daylightHours = Number(daily.daylight_duration) / 3600
      return Number.isFinite(daylightHours) ? round(daylightHours, 1) : null
    })(),
    sunriseHour: (() => {
      const sunrise = new Date(daily.sunrise)
      return Number.isNaN(sunrise.getTime()) ? null : round(sunrise.getHours() + sunrise.getMinutes() / 60, 2)
    })(),
    sunsetHour: (() => {
      const sunset = new Date(daily.sunset)
      return Number.isNaN(sunset.getTime()) ? null : round(sunset.getHours() + sunset.getMinutes() / 60, 2)
    })(),
    daylightWindowHours: getHoursBetween(daily.sunrise, daily.sunset),
  }
}

const fetchOpenMeteoBaseline = async (dateInput = new Date()) => {
  const dateKey = getDateKey(dateInput)
  const url = new URL('https://api.open-meteo.com/v1/forecast')

  url.searchParams.set('latitude', String(WEATHER_LATITUDE))
  url.searchParams.set('longitude', String(WEATHER_LONGITUDE))
  url.searchParams.set('timezone', WEATHER_TIMEZONE)
  url.searchParams.set(
    'current',
    [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation',
      'wind_speed_10m',
      'wind_gusts_10m',
      'cloud_cover',
      'is_day',
      'weather_code',
    ].join(',')
  )
  url.searchParams.set('hourly', ['wind_speed_10m', 'wind_gusts_10m', 'precipitation'].join(','))
  url.searchParams.set(
    'daily',
    [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'sunrise',
      'sunset',
      'sunshine_duration',
      'daylight_duration',
    ].join(',')
  )
  url.searchParams.set('start_date', dateKey)
  url.searchParams.set('end_date', dateKey)

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  })

  if (!response.ok) {
    throw new Error(`Weather provider request failed with HTTP ${response.status}`)
  }

  const payload = await response.json()
  return buildWeatherBaseline(payload, dateInput)
}

export const getZhenjiangWeatherBaseline = async (dateInput = new Date()) => {
  const dateKey = getDateKey(dateInput)
  const now = Date.now()

  if (
    cachedBaseline &&
    cachedBaseline.dateKey === dateKey &&
    now - cachedBaseline.cachedAt < WEATHER_CACHE_TTL_SECONDS * 1000
  ) {
    return cachedBaseline.data
  }

  if (WEATHER_PROVIDER !== 'open-meteo') {
    return null
  }

  const data = await fetchOpenMeteoBaseline(dateInput)
  cachedBaseline = {
    dateKey,
    cachedAt: now,
    data,
  }

  return data
}
