import { STORAGE_KEYS } from '@/constants/storageKeys'
import {
  clamp,
  deriveGrowthState,
  normalizeModelPackage,
  predictWithImportedModel,
  supportsTwinModelPlot,
} from '@/domain/twin/growthModel'
import {
  buildDemoOverview,
  buildDemoPlots,
  buildDemoTimeline,
  findDemoPlotById,
} from '@/data/twinDemoData'
import { http, unwrapResponse } from './http'

const API_BASE = '/twin'
const MODEL_STORAGE_KEY = STORAGE_KEYS.TWIN_MODEL

function sleep(ms = 200) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function requestJson(url, options = {}) {
  const response = await http.request({ url, ...options })
  return unwrapResponse(response)
}

const isDemoModeEnabled = () =>
  localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true'

function readStoredModel() {
  try {
    const raw = localStorage.getItem(MODEL_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (error) {
    console.warn('[twin-model] read failed:', error.message)
    return null
  }
}

function persistModel(model) {
  localStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(model))
}

export {
  normalizeModelPackage,
  predictWithImportedModel,
  supportsTwinModelPlot,
}

export async function importTwinGrowthModel(file) {
  if (!file) {
    throw new Error('请选择模型文件')
  }

  const text = await file.text()
  const payload = JSON.parse(text)
  const normalizedModel = normalizeModelPackage(payload)
  persistModel(normalizedModel)
  return normalizedModel
}

export function getTwinGrowthModel() {
  return readStoredModel()
}

export function removeTwinGrowthModel() {
  localStorage.removeItem(MODEL_STORAGE_KEY)
}

export async function fetchTwinOverview() {
  try {
    return await requestJson(`${API_BASE}/overview`)
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] overview unavailable; using demo data:', error.message)
    await sleep()
    return buildDemoOverview(buildDemoPlots())
  }
}

export async function fetchTwinPlots() {
  try {
    return await requestJson(`${API_BASE}/plots`)
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] plots unavailable; using demo data:', error.message)
    await sleep()
    return buildDemoPlots()
  }
}

export async function fetchTwinTimeline() {
  try {
    return await requestJson(`${API_BASE}/timeline`)
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] timeline unavailable; using demo data:', error.message)
    await sleep(120)
    return buildDemoTimeline()
  }
}

export async function fetchTwinPlotDetail(plotId) {
  try {
    return await requestJson(`${API_BASE}/plots/${plotId}`)
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] plot detail unavailable; using demo data:', error.message)
    await sleep(160)
    const plot = findDemoPlotById(plotId)
    return {
      ...plot,
      deviceStatus: {
        gateway: plot.realtime.online ? '在线' : '离线',
        sensorCount: 6,
        abnormalSensors: plot.forecast.riskLevel === 'high' ? 2 : 0,
      },
      operations: [
        {
          time: '2026-03-18 08:30',
          content: '执行生长刺激素喷施，剂量 1.2L/亩。',
        },
        {
          time: '2026-03-16 10:00',
          content: '完成土壤水分巡检与补水。',
        },
      ],
    }
  }
}

export async function fetchTwinForecast(plotId, futureDays = 3) {
  try {
    return await requestJson(`${API_BASE}/forecast/${plotId}?days=${futureDays}`)
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] forecast unavailable; using demo data:', error.message)
    const importedModel = getTwinGrowthModel()
    if (importedModel) {
      await sleep(80)
      return predictWithImportedModel(
        importedModel,
        findDemoPlotById(plotId),
        futureDays
      )
    }

    await sleep(180)
    const plot = findDemoPlotById(plotId)
    const predictedValue =
      futureDays === 1
        ? plot.forecast.next1d
        : futureDays === 3
          ? plot.forecast.next3d
          : plot.forecast.next7d

    return {
      plotId,
      futureDays,
      predictedFreshLeafMass: predictedValue,
      predictedGrowthRate: plot.forecast.growthRate,
      confidence: plot.forecast.confidence,
      riskLevel: plot.forecast.riskLevel,
      topFactors: plot.forecast.topFactors,
      recommendedAction: plot.forecast.recommendedAction,
      modelName: '演示基线预测',
      modelVersion: 'tea-growth-v1.0.0',
      updatedAt: '2026-03-20 10:00:00',
      source: 'mock-baseline',
      measurementUnit: 'growth-index',
      growthState: deriveGrowthState(predictedValue),
      predictedLeafDensity: Number((predictedValue / 100).toFixed(2)),
      predictedLeafColor: clamp(
        Number((plot.realtime.leafColorIndex + 0.04).toFixed(2)),
        0.45,
        0.98
      ),
      predictedCanopyWidth: clamp(
        Number((1.2 + plot.forecast.next3d / 70).toFixed(2)),
        1.2,
        2.9
      ),
    }
  }
}

export async function runGrowthPrediction(payload) {
  try {
    return await requestJson(`${API_BASE}/predict`, {
      method: 'POST',
      data: payload,
    })
  } catch (error) {
    if (!isDemoModeEnabled()) throw error
    console.warn('[twin-api] prediction unavailable; using demo data:', error.message)
    const importedModel = getTwinGrowthModel()
    if (importedModel) {
      await sleep(120)
      return predictWithImportedModel(
        importedModel,
        findDemoPlotById(payload.plotId),
        payload.futureDays,
        payload.features
      )
    }

    await sleep(220)
    return fetchTwinForecast(payload.plotId, payload.futureDays || 3)
  }
}

export function getForecastFieldKey(playhead) {
  if (playhead === '1d') return 'next1d'
  if (playhead === '7d') return 'next7d'
  return 'next3d'
}

