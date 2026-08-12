import { db } from '../db.js'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const formatDateTime = (value) => {
  if (!value) return null
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 19).replace('T', ' ')
}

const zoneForNode = (nodeCode, index) => {
  const normalized = String(nodeCode || '').toUpperCase()
  if (normalized.startsWith('A')) return 'A区（平地茶园）'
  if (normalized.startsWith('B')) return 'B区（坡地茶园）'
  if (normalized.startsWith('C')) return 'C区（加工车间）'
  return `监测区域 ${index + 1}`
}

const buildGrowthIndex = (record = {}) => {
  const temperature = toNumber(record.temp)
  const humidity = toNumber(record.hum)
  const co2 = toNumber(record.co2)
  const light = toNumber(record.light)
  const rain = toNumber(record.rain)
  const wind = toNumber(record.wind)

  const temperatureScore = clamp(100 - Math.abs(temperature - 24) * 5, 0, 100)
  const humidityScore = clamp(100 - Math.abs(humidity - 72) * 2.2, 0, 100)
  const lightScore = clamp((light / 8000) * 100, 0, 100)
  const co2Score = clamp(100 - Math.abs(co2 - 520) / 5, 0, 100)
  const weatherPenalty = clamp(rain * 1.5 + Math.max(0, wind - 8) * 2, 0, 25)

  return Number(
    clamp(
      temperatureScore * 0.3 +
        humidityScore * 0.25 +
        lightScore * 0.25 +
        co2Score * 0.2 -
        weatherPenalty,
      0,
      100
    ).toFixed(1)
  )
}

const buildHealthScore = ({ online, latest, history }) => {
  if (!latest) return 0
  const latestTime = new Date(latest.recordedAt).getTime()
  const ageMinutes = Number.isFinite(latestTime) ? Math.max(0, (Date.now() - latestTime) / 60000) : 9999
  const freshness = ageMinutes <= 15 ? 100 : ageMinutes <= 60 ? 75 : ageMinutes <= 360 ? 45 : 20
  const anomalyRate = history.length
    ? history.filter((item) => item.isAnomaly).length / history.length
    : 0
  return Math.round(clamp(freshness * 0.55 + (online ? 30 : 5) + (1 - anomalyRate) * 15, 0, 100))
}

const buildForecast = (plot, futureDays = 3, overrides = {}) => {
  const currentIndex = toNumber(plot.realtime.growthIndex)
  const history = Array.isArray(plot.history) ? plot.history : []
  const slope = history.length >= 2
    ? (history[history.length - 1].value - history[0].value) / Math.max(history.length - 1, 1)
    : 0
  const humidity = toNumber(overrides.humidity ?? plot.realtime.humidity)
  const temperature = toNumber(overrides.temperature ?? plot.realtime.temperature)
  const environmentalAdjustment = clamp((humidity - 70) * 0.05 - Math.abs(temperature - 24) * 0.08, -4, 4)
  const predicted = Number(clamp(currentIndex + slope * futureDays + environmentalAdjustment, 0, 100).toFixed(1))
  const confidence = Number(clamp(0.55 + Math.min(history.length, 8) * 0.04 + (plot.realtime.online ? 0.08 : -0.1), 0.3, 0.92).toFixed(2))
  const riskScore = clamp(
    (plot.realtime.online ? 0 : 0.45) +
      (humidity < 45 || humidity > 90 ? 0.2 : 0) +
      (temperature < 8 || temperature > 36 ? 0.2 : 0) +
      (confidence < 0.55 ? 0.15 : 0),
    0,
    1
  )
  const riskLevel = riskScore < 0.33 ? 'low' : riskScore < 0.66 ? 'medium' : 'high'
  const growthState = predicted >= 75 ? '长势旺盛' : predicted >= 55 ? '稳步生长' : predicted >= 35 ? '恢复生长' : '长势偏弱'
  const predictedLeafDensity = Number((predicted / 100).toFixed(2))
  const predictedLeafColor = Number(clamp(0.45 + predicted / 220, 0.45, 0.9).toFixed(2))
  const predictedCanopyWidth = Number((1.2 + predicted / 70).toFixed(2))
  const predictedCanopyHeight = Number((0.65 + predicted / 125).toFixed(2))
  const predictedStressIndex = Number(riskScore.toFixed(2))
  const predictedDroop = Number(clamp(riskScore * 0.72, 0, 1).toFixed(2))
  const treatmentId = String(overrides.treatmentId || plot.treatmentId || plot.id)
  const treatmentName = String(overrides.treatmentName || plot.treatmentName || treatmentId)

  return {
    plotId: plot.id,
    futureDays,
    predictedFreshLeafMass: predicted,
    predictedGrowthRate: Number(((predicted - currentIndex) / Math.max(currentIndex, 1)).toFixed(3)),
    confidence,
    riskLevel,
    topFactors: [
      { name: '温度适宜度', weight: 0.3 },
      { name: '空气湿度', weight: 0.25 },
      { name: '光照强度', weight: 0.25 },
      { name: '历史变化趋势', weight: 0.2 },
    ],
    recommendedAction:
      riskLevel === 'high'
        ? '建议立即安排现场巡检，并核对传感器在线状态与环境异常。'
        : riskLevel === 'medium'
          ? '建议复核温湿度和近期开关灌溉记录，持续观察趋势。'
          : '当前环境处于可接受范围，保持监测频率并继续跟踪趋势。',
    modelName: '后端可解释生长指数模型',
    modelVersion: 'sensor-index-v1.0.0',
    updatedAt: new Date().toISOString(),
    source: 'backend-sensor-model',
    growthState,
    predictedLeafDensity,
    predictedLeafColor,
    predictedCanopyWidth,
    predictedCanopyHeight,
    predictedStressIndex,
    predictedDroop,
    treatmentId,
    treatmentName,
    appearance: {
      canopyWidth: predictedCanopyWidth,
      canopyHeight: predictedCanopyHeight,
      leafDensity: predictedLeafDensity,
      leafColorIndex: predictedLeafColor,
      stressIndex: predictedStressIndex,
      droop: predictedDroop,
      treatmentId,
      treatmentName,
    },
    measurementUnit: 'growth-index',
  }
}

const queryNodeRows = async () => {
  const [rows] = await db.query(`
    SELECT node_code AS nodeCode, MAX(node_name) AS nodeName, COUNT(*) AS recordCount,
      MAX(recorded_at) AS lastRecordedAt
    FROM tea_history_records
    GROUP BY node_code
    ORDER BY node_code ASC
  `)
  return rows
}

const queryLatest = async (nodeCode) => {
  const [rows] = await db.query(`
    SELECT node_code AS nodeCode, node_name AS nodeName, temp, hum, co2, light, rain, wind,
      is_anomaly AS isAnomaly, DATE_FORMAT(recorded_at, '%Y-%m-%d %H:%i:%s') AS recordedAt
    FROM tea_history_records
    WHERE node_code = ?
    ORDER BY recorded_at DESC
    LIMIT 1
  `, [nodeCode])
  return rows[0] || null
}

const queryHistory = async (nodeCode, limit = 8) => {
  const [rows] = await db.query(`
    SELECT temp, hum, co2, light, rain, wind, is_anomaly AS isAnomaly,
      DATE_FORMAT(recorded_at, '%Y-%m-%d %H:%i:%s') AS recordedAt
    FROM tea_history_records
    WHERE node_code = ?
    ORDER BY recorded_at DESC
    LIMIT ?
  `, [nodeCode, limit])
  return rows.reverse()
}

const buildPlot = async (row, index) => {
  const latest = await queryLatest(row.nodeCode)
  const historyRows = await queryHistory(row.nodeCode)
  const online = latest ? (Date.now() - new Date(latest.recordedAt).getTime()) <= 30 * 60 * 1000 : false
  const growthIndex = buildGrowthIndex(latest)
  const history = historyRows.map((item) => ({
    value: buildGrowthIndex(item),
    recordedAt: item.recordedAt,
  }))
  const plot = {
    id: row.nodeCode,
    name: row.nodeName || row.nodeCode,
    zone: zoneForNode(row.nodeCode, index),
    area: null,
    teaVariety: '未配置品种',
    growthStage: growthIndex >= 70 ? '旺长期' : growthIndex >= 45 ? '恢复期' : '关注期',
    x: (index % 4) * 4 - 6,
    z: Math.floor(index / 4) * 3 - 2,
    realtime: {
      online,
      temperature: latest ? toNumber(latest.temp) : null,
      humidity: latest ? toNumber(latest.hum) : null,
      soilMoisture: null,
      co2: latest ? toNumber(latest.co2) : null,
      light: latest ? toNumber(latest.light) : null,
      rain: latest ? toNumber(latest.rain) : null,
      wind: latest ? toNumber(latest.wind) : null,
      battery: null,
      rssi: null,
      leafColorIndex: Number(clamp(0.45 + growthIndex / 220, 0.45, 0.9).toFixed(2)),
      freshLeafIndex: growthIndex,
      growthIndex,
      lastUpdated: formatDateTime(latest?.recordedAt),
    },
    history,
    healthScore: buildHealthScore({ online, latest, history: historyRows }),
    recordCount: Number(row.recordCount || 0),
    forecast: null,
  }
  plot.forecast = buildForecast(plot, 3)
  return plot
}

export const getTwinPlots = async () => {
  const rows = await queryNodeRows()
  return Promise.all(rows.map(buildPlot))
}

export const getTwinOverview = async () => {
  const plots = await getTwinPlots()
  const onlineCount = plots.filter((item) => item.realtime.online).length
  const avg = (key) => plots.length ? Math.round(plots.reduce((sum, item) => sum + toNumber(item[key]), 0) / plots.length) : 0
  return {
    parkName: '实时传感器茶园',
    updatedAt: new Date().toISOString(),
    summary: {
      plotCount: plots.length,
      onlineRate: plots.length ? Math.round((onlineCount / plots.length) * 100) : 0,
      avgHealth: avg('healthScore'),
      avgFreshLeaf: plots.length ? Math.round(plots.reduce((sum, item) => sum + item.realtime.growthIndex, 0) / plots.length) : 0,
      avgPrediction3d: plots.length ? Math.round(plots.reduce((sum, item) => sum + item.forecast.predictedFreshLeafMass, 0) / plots.length) : 0,
    },
  }
}

export const getTwinTimeline = async () => [
  { key: 'now', label: '当前' },
  { key: '1d', label: '未来 1 天' },
  { key: '3d', label: '未来 3 天' },
  { key: '7d', label: '未来 7 天' },
]

export const getTwinPlotDetail = async (plotId) => {
  const rows = await queryNodeRows()
  const row = rows.find((item) => item.nodeCode === plotId)
  const plot = row ? await buildPlot(row, rows.indexOf(row)) : null
  if (!plot) return null
  return {
    ...plot,
    deviceStatus: {
      gateway: plot.realtime.online ? '在线' : '离线',
      sensorCount: 6,
      abnormalSensors: plot.healthScore < 60 ? 1 : 0,
    },
    operations: [],
  }
}

export const getTwinForecast = async (plotId, futureDays = 3, overrides = {}) => {
  const plot = await getTwinPlotDetail(plotId)
  if (!plot) return null
  return buildForecast(plot, Number(futureDays) === 7 ? 7 : Number(futureDays) === 1 ? 1 : 3, overrides)
}

export const runTwinPrediction = async ({ plotId, futureDays = 3, features = {} }) => {
  return getTwinForecast(plotId, futureDays, features)
}
