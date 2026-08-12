const MONTHLY_CLIMATE = [
  { tempMean: 3.1, tempMin: -1.2, tempMax: 7.6, humidity: 70, rainfall: 54, sunHours: 6.4, wind: 3.3 },
  { tempMean: 5.2, tempMin: 0.7, tempMax: 9.8, humidity: 71, rainfall: 57, sunHours: 6.3, wind: 3.5 },
  { tempMean: 9.9, tempMin: 5.2, tempMax: 15.0, humidity: 68, rainfall: 79, sunHours: 7.8, wind: 4.0 },
  { tempMean: 15.8, tempMin: 11.2, tempMax: 20.9, humidity: 68, rainfall: 91, sunHours: 8.7, wind: 4.1 },
  { tempMean: 20.8, tempMin: 16.5, tempMax: 25.6, humidity: 71, rainfall: 119, sunHours: 9.1, wind: 4.5 },
  { tempMean: 24.4, tempMin: 20.8, tempMax: 28.5, humidity: 76, rainfall: 212, sunHours: 8.9, wind: 3.4 },
  { tempMean: 27.9, tempMin: 25.1, tempMax: 31.4, humidity: 81, rainfall: 224, sunHours: 9.9, wind: 4.5 },
  { tempMean: 27.2, tempMin: 24.4, tempMax: 30.6, humidity: 81, rainfall: 179, sunHours: 9.0, wind: 2.7 },
  { tempMean: 23.2, tempMin: 19.9, tempMax: 27.0, humidity: 78, rainfall: 89, sunHours: 7.8, wind: 3.1 },
  { tempMean: 17.9, tempMin: 14.1, tempMax: 22.2, humidity: 72, rainfall: 58, sunHours: 7.6, wind: 3.4 },
  { tempMean: 11.6, tempMin: 7.5, tempMax: 16.1, humidity: 72, rainfall: 58, sunHours: 6.7, wind: 2.6 },
  { tempMean: 5.1, tempMin: 0.9, tempMax: 9.6, humidity: 69, rainfall: 37, sunHours: 6.6, wind: 1.9 },
]

const pad2 = (value) => String(value).padStart(2, '0')

const toDate = (value = new Date()) => (value instanceof Date ? value : new Date(value))

let latestWeatherBaseline = null

const randomInRange = (min, max, digits = 1) => {
  const value = Math.random() * (max - min) + min
  return Number(value.toFixed(digits))
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const lerp = (from, to, factor) => from + (to - from) * factor

const toFiniteNumber = (value, fallback = null) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const getWeatherLightFactor = (cloudCover, weatherCode, rainfall) => {
  const cloud = toFiniteNumber(cloudCover, null)
  const code = toFiniteNumber(weatherCode, null)
  const rain = toFiniteNumber(rainfall, 0)

  let factor = 1
  if (cloud !== null) {
    if (cloud >= 95) factor *= 0.18
    else if (cloud >= 85) factor *= 0.28
    else if (cloud >= 70) factor *= 0.42
    else if (cloud >= 55) factor *= 0.58
    else if (cloud >= 35) factor *= 0.74
    else factor *= 0.92
  }

  if (code !== null) {
    if (code === 3) factor *= 0.72
    else if (code === 45 || code === 48) factor *= 0.4
    else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) factor *= 0.32
    else if (code >= 95) factor *= 0.2
  }

  if (rain > 0.2) {
    factor *= rain >= 1 ? 0.35 : 0.55
  }

  return clamp(factor, 0.08, 0.95)
}

const getDaylightLuxCap = (cloudCover, weatherCode, rainfall) => {
  const cloud = toFiniteNumber(cloudCover, null)
  const code = toFiniteNumber(weatherCode, null)
  const rain = toFiniteNumber(rainfall, 0)

  if (rain >= 1 || code === 45 || code === 48 || (code !== null && code >= 51 && code <= 67)) return 4500
  if (code === 3 || (cloud !== null && cloud >= 90)) return 8000
  if (cloud !== null && cloud >= 75) return 12000
  if (cloud !== null && cloud >= 55) return 18000
  return 65000
}

const getDateKey = (value = new Date()) => {
  const date = toDate(value)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

const normalizeWeatherBaseline = (profile) => {
  if (!profile || typeof profile !== 'object') return null

  const effectiveDate = typeof profile.effectiveDate === 'string' ? profile.effectiveDate : null

  return {
    source: profile.source || 'weather-api',
    effectiveDate,
    tempCurrent: toFiniteNumber(profile.tempCurrent, null),
    tempMean: toFiniteNumber(profile.tempMean, null),
    tempMin: toFiniteNumber(profile.tempMin, null),
    tempMax: toFiniteNumber(profile.tempMax, null),
    humidity: toFiniteNumber(profile.humidity, null),
    rainfall: toFiniteNumber(profile.rainfall, null),
    rainfallDaily: toFiniteNumber(profile.rainfallDaily, null),
    currentPrecipitation: toFiniteNumber(profile.currentPrecipitation, null),
    hourlyPrecipitation: toFiniteNumber(profile.hourlyPrecipitation, null),
    rainProbability: toFiniteNumber(profile.rainProbability, null),
    wind: toFiniteNumber(profile.wind, null),
    windGust: toFiniteNumber(profile.windGust, null),
    cloudCover: toFiniteNumber(profile.cloudCover, null),
    weatherCode: toFiniteNumber(profile.weatherCode, null),
    isDay: toFiniteNumber(profile.isDay, null),
    sunHours: toFiniteNumber(profile.sunHours, null),
    sunriseHour: toFiniteNumber(profile.sunriseHour, null),
    sunsetHour: toFiniteNumber(profile.sunsetHour, null),
  }
}

const resolveWeatherBaseline = (dateInput = new Date(), weatherBaseline = null) => {
  const normalized = normalizeWeatherBaseline(weatherBaseline) || latestWeatherBaseline
  if (!normalized?.effectiveDate) return normalized
  return normalized.effectiveDate === getDateKey(dateInput) ? normalized : null
}

const getCurrentMonthClimate = (dateInput = new Date()) => {
  const date = toDate(dateInput)
  return MONTHLY_CLIMATE[date.getMonth()] || MONTHLY_CLIMATE[0]
}

const getDaylightWindow = (dateInput, sunHours, weatherBaseline = null) => {
  const baseline = resolveWeatherBaseline(dateInput, weatherBaseline)
  if (
    baseline?.sunriseHour !== null &&
    baseline?.sunsetHour !== null &&
    baseline?.sunsetHour > baseline?.sunriseHour
  ) {
    return {
      sunrise: baseline.sunriseHour,
      sunset: baseline.sunsetHour,
    }
  }

  const daylightLength = clamp(sunHours + 4.4, 9, 14.2)
  return {
    sunrise: 12 - daylightLength / 2,
    sunset: 12 + daylightLength / 2,
  }
}

const buildEffectiveClimate = (dateInput = new Date(), weatherBaseline = null) => {
  const monthlyClimate = getCurrentMonthClimate(dateInput)
  const baseline = resolveWeatherBaseline(dateInput, weatherBaseline)

  if (!baseline) {
    return {
      ...monthlyClimate,
      source: 'monthly-climate',
    }
  }

  return {
    tempMean: toFiniteNumber(baseline.tempMean, monthlyClimate.tempMean),
    tempMin: toFiniteNumber(baseline.tempMin, monthlyClimate.tempMin),
    tempMax: toFiniteNumber(baseline.tempMax, monthlyClimate.tempMax),
    humidity: toFiniteNumber(baseline.humidity, monthlyClimate.humidity),
    rainfall: toFiniteNumber(baseline.rainfall, monthlyClimate.rainfall),
    rainfallDaily: toFiniteNumber(baseline.rainfallDaily, toFiniteNumber(baseline.rainfall, monthlyClimate.rainfall)),
    currentPrecipitation: toFiniteNumber(baseline.currentPrecipitation, null),
    hourlyPrecipitation: toFiniteNumber(baseline.hourlyPrecipitation, null),
    rainProbability: toFiniteNumber(baseline.rainProbability, null),
    sunHours: clamp(toFiniteNumber(baseline.sunHours, monthlyClimate.sunHours), 1.5, 14.5),
    wind: toFiniteNumber(baseline.wind, monthlyClimate.wind),
    windGust: toFiniteNumber(baseline.windGust, null),
    cloudCover: toFiniteNumber(baseline.cloudCover, null),
    weatherCode: toFiniteNumber(baseline.weatherCode, null),
    isDay: toFiniteNumber(baseline.isDay, null),
    sunriseHour: toFiniteNumber(baseline.sunriseHour, null),
    sunsetHour: toFiniteNumber(baseline.sunsetHour, null),
    source: baseline.source || 'weather-api',
  }
}

const getDaylightStrength = (dateInput, sunHours, weatherBaseline = null) => {
  const date = toDate(dateInput)
  const hour = date.getHours() + date.getMinutes() / 60
  const { sunrise, sunset } = getDaylightWindow(date, sunHours, weatherBaseline)

  if (hour <= sunrise || hour >= sunset) return 0

  const progress = (hour - sunrise) / Math.max(0.1, sunset - sunrise)
  return Math.sin(progress * Math.PI)
}

const getWindTarget = (dateInput, climate, rainfall = 0) => {
  const date = toDate(dateInput)
  const minutes = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
  const baseWind = toFiniteNumber(climate.wind, 2.2)
  const gustWind = Math.max(baseWind, toFiniteNumber(climate.windGust, baseWind + 0.8))
  const gustHeadroom = Math.max(0.2, gustWind - baseWind)
  const breezeWave = Math.sin((minutes / 20) * Math.PI * 2) * Math.min(0.42, gustHeadroom * 0.35)
  const driftWave = Math.cos((minutes / 9) * Math.PI * 2) * Math.min(0.22, gustHeadroom * 0.22)
  const rainBoost = rainfall > 0.2 ? Math.min(0.8, rainfall * 0.18) : 0
  const randomDrift = randomInRange(-0.15, 0.15, 1)

  return clamp(baseWind + breezeWave + driftWave + rainBoost + randomDrift, 0.2, Math.max(12, gustWind))
}

const isRainWeatherCode = (weatherCode) => {
  const code = toFiniteNumber(weatherCode, null)
  if (code === null) return false
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95
}

const getRainTarget = (climate) => {
  const rainfallDaily = toFiniteNumber(climate.rainfallDaily, null)
  const currentPrecipitation = toFiniteNumber(climate.currentPrecipitation, null)
  const hourlyPrecipitation = toFiniteNumber(climate.hourlyPrecipitation, null)
  const rainProbability = toFiniteNumber(climate.rainProbability, null)
  const dailyRainfall = toFiniteNumber(climate.rainfallDaily, climate.rainfall)
  const hasRealtimeBaseline = currentPrecipitation !== null || hourlyPrecipitation !== null
  const baseRain = currentPrecipitation !== null ? currentPrecipitation : hourlyPrecipitation

  if (rainfallDaily !== null) {
    return clamp(rainfallDaily, 0, 250)
  }

  if (hasRealtimeBaseline) {
    if (!Number.isFinite(baseRain) || baseRain <= 0.05) return 0
    return clamp(baseRain, 0, 35)
  }

  const rainChance = clamp(toFiniteNumber(dailyRainfall, 0) / 320, 0.05, 0.72)
  const weatherBoost = isRainWeatherCode(climate.weatherCode) ? 1.2 : 1
  const probabilityBoost = rainProbability !== null ? lerp(0.7, 1.3, clamp(rainProbability / 100, 0, 1)) : 1
  const isRainyMoment = Math.random() < rainChance * weatherBoost * probabilityBoost
  return isRainyMoment ? randomInRange(0.1, Math.max(0.6, toFiniteNumber(dailyRainfall, 0) / 55), 1) : 0
}

const buildBaseTargets = (dateInput = new Date(), weatherBaseline = null) => {
  const date = toDate(dateInput)
  const climate = buildEffectiveClimate(date, weatherBaseline)
  const daylightStrength = getDaylightStrength(date, climate.sunHours, weatherBaseline)

  const tempTarget = clamp(
    climate.tempMean + (daylightStrength - 0.35) * (climate.tempMax - climate.tempMin) * 0.82,
    climate.tempMin - 2.5,
    climate.tempMax + 2.5
  )

  const humidityTarget = clamp(
    climate.humidity + (0.38 - daylightStrength) * 14 + randomInRange(-2.4, 2.4, 1),
    48,
    92
  )

  const rainTarget = getRainTarget(climate)

  const weatherLightFactor = getWeatherLightFactor(climate.cloudCover, climate.weatherCode, rainTarget)
  const lightPeak = lerp(18000, 46000, climate.sunHours / 10.5) * weatherLightFactor
  const daylightLuxCap = getDaylightLuxCap(climate.cloudCover, climate.weatherCode, rainTarget)
  const lightTarget =
    daylightStrength > 0
      ? clamp(lightPeak * daylightStrength + randomInRange(-600, 600, 0), 80, daylightLuxCap)
      : randomInRange(0, 25, 0)

  const windTarget = getWindTarget(date, climate, rainTarget)

  const co2Target = clamp(
    430 + humidityTarget * 1.4 + (daylightStrength < 0.2 ? 55 : 0) + randomInRange(-25, 25, 0),
    380,
    780
  )

  const o2Target = clamp(20.8 + randomInRange(-0.15, 0.15, 1), 20.4, 21.2)
  const soilTarget = clamp(climate.humidity * 0.72 + rainTarget * 7.5 + randomInRange(-3, 3, 1), 35, 88)

  return {
    temp: Number(tempTarget.toFixed(1)),
    hum: Number(humidityTarget.toFixed(1)),
    co2: Number(co2Target.toFixed(0)),
    o2: Number(o2Target.toFixed(1)),
    light: Number(lightTarget.toFixed(0)),
    lightCap: Number(daylightLuxCap.toFixed(0)),
    rain: Number(rainTarget.toFixed(1)),
    wind: Number(windTarget.toFixed(1)),
    soil: Number(soilTarget.toFixed(1)),
  }
}

const smoothMetric = (previous, target, ratio, min, max, digits = 1) => {
  const base = Number.isFinite(Number(previous)) ? Number(previous) : target
  const next = lerp(base, target, ratio)
  return Number(clamp(next, min, max).toFixed(digits))
}

export const setZhenjiangWeatherBaseline = (profile) => {
  latestWeatherBaseline = normalizeWeatherBaseline(profile)
}

export const generateZhenjiangFittedRecord = (dateInput = new Date(), previous = {}, weatherBaseline = null) => {
  const date = toDate(dateInput)
  const targets = buildBaseTargets(date, weatherBaseline)
  const climate = buildEffectiveClimate(date, weatherBaseline)
  const hasRealtimeRainBaseline =
    climate.rainfallDaily !== null || climate.currentPrecipitation !== null || climate.hourlyPrecipitation !== null

  return {
    time: `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`,
    timestamp: date.toISOString(),
    temp: smoothMetric(previous.temp ?? previous.temperature, targets.temp, 0.42, -5, 40, 1),
    hum: smoothMetric(previous.hum ?? previous.humidity, targets.hum, 0.36, 20, 98, 1),
    co2: smoothMetric(previous.co2, targets.co2, 0.34, 320, 1800, 0),
    o2: smoothMetric(previous.o2, targets.o2, 0.28, 18, 22, 1),
    light: smoothMetric(previous.light ?? previous.illumination ?? previous.lux, targets.light, 0.58, 0, targets.lightCap || 70000, 0),
    rain: hasRealtimeRainBaseline
      ? Number(clamp(targets.rain, 0, 35).toFixed(1))
      : smoothMetric(previous.rain ?? previous.rainfall, targets.rain, 0.62, 0, 35, 1),
    wind: smoothMetric(previous.wind ?? previous.windSpeed, targets.wind, 0.4, 0, 12, 1),
    soilHum: smoothMetric(previous.soilHum ?? previous.soilHumidity ?? previous.soil, targets.soil, 0.32, 15, 95, 1),
  }
}

export const getZhenjiangClimateSummary = (dateInput = new Date(), weatherBaseline = null) => {
  const climate = buildEffectiveClimate(dateInput, weatherBaseline)
  return {
    tempMean: climate.tempMean,
    humidity: climate.humidity,
    rainfall: climate.rainfall,
    sunHours: climate.sunHours,
    wind: climate.wind,
    source: climate.source,
  }
}
