import { normalizeAppearanceMapping } from '@/domain/twinAppearance'

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

const APPEARANCE_MODEL_KEYS = {
  canopyWidth: 'canopyWidth',
  predictedCanopyWidth: 'canopyWidth',
  canopyHeight: 'canopyHeight',
  predictedCanopyHeight: 'canopyHeight',
  leafDensity: 'leafDensity',
  predictedLeafDensity: 'leafDensity',
  leafColorIndex: 'leafColorIndex',
  predictedLeafColor: 'leafColorIndex',
  stressIndex: 'stressIndex',
  predictedStressIndex: 'stressIndex',
  droop: 'droop',
  predictedDroop: 'droop',
}

function normalizeAppearanceModels(models = {}, fallbackFeatureOrder = []) {
  const normalized = {}
  Object.entries(models || {}).forEach(([key, definition]) => {
    const normalizedKey = APPEARANCE_MODEL_KEYS[key]
    if (!normalizedKey || !definition || typeof definition !== 'object') return
    const featureOrder = Array.isArray(definition.featureOrder)
      ? definition.featureOrder
      : fallbackFeatureOrder
    if (!featureOrder.length) return

    const weights = {}
    featureOrder.forEach((featureName, index) => {
      const value = definition.weights?.[featureName] ?? definition.coefficients?.[index] ?? 0
      const number = Number(value)
      weights[featureName] = Number.isFinite(number) ? number : 0
    })
    const min = Number(definition.constraints?.min ?? definition.min)
    const max = Number(definition.constraints?.max ?? definition.max)
    normalized[normalizedKey] = {
      featureOrder,
      weights,
      intercept: Number.isFinite(Number(definition.intercept)) ? Number(definition.intercept) : 0,
      scaler: definition.scaler || null,
      predictionMode: definition.predictionMode === 'delta' ? 'delta' : 'absolute',
      baseFeature: typeof definition.baseFeature === 'string' ? definition.baseFeature : null,
      constraints: {
        min: Number.isFinite(min) ? min : null,
        max: Number.isFinite(max) ? max : null,
      },
    }
  })
  return normalized
}

function normalizePlotTreatments(treatments = {}) {
  if (!treatments || typeof treatments !== 'object' || Array.isArray(treatments)) return {}
  return Object.fromEntries(
    Object.entries(treatments)
      .filter(([, treatment]) => treatment && typeof treatment === 'object' && !Array.isArray(treatment))
      .map(([plotId, treatment]) => [
        plotId,
        {
          treatmentId: String(treatment.treatmentId || treatment.id || plotId),
          treatmentName: String(treatment.treatmentName || treatment.name || treatment.treatmentId || plotId),
          features: {
            ...(treatment.features || {}),
          },
        },
      ])
  )
}

export function normalizeModelPackage(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('模型文件内容无效')
  }

  const featureOrder = Array.isArray(payload.featureOrder)
    ? payload.featureOrder
    : Object.keys(payload.weights || {})

  if (featureOrder.length === 0) {
    throw new Error('模型文件缺少 featureOrder 或 weights')
  }

  const weights = {}
  featureOrder.forEach((name, index) => {
    if (payload.weights && payload.weights[name] !== undefined) {
      weights[name] = Number(payload.weights[name])
      return
    }

    if (Array.isArray(payload.coefficients) && payload.coefficients[index] !== undefined) {
      weights[name] = Number(payload.coefficients[index])
      return
    }

    weights[name] = 0
  })

  const model = {
    modelName: payload.modelName || 'Fresh Leaf Growth Model',
    modelVersion: payload.modelVersion || 'custom-1.0.0',
    description:
      payload.description ||
      '浏览器侧茶树鲜叶生长预测模型，可直接挂接到数字孪生模块进行演示与联调。',
    targetName: payload.targetName || '鲜叶生长状态',
    predictionMode: payload.predictionMode || 'delta',
    featureOrder,
    weights,
    intercept: Number(payload.intercept || 0),
    scaler: payload.scaler || null,
    constraints: payload.constraints || {
      minPrediction: 20,
      maxPrediction: 120,
      minConfidence: 0.65,
      maxConfidence: 0.97,
    },
    thresholds: payload.thresholds || {
      lowRiskBelow: 0.33,
      mediumRiskBelow: 0.66,
    },
    appearanceModels: normalizeAppearanceModels(
      payload.appearanceModels || payload.visualModels,
      featureOrder
    ),
    appearanceMapping: normalizeAppearanceMapping(payload.appearanceMapping),
    plotTreatments: normalizePlotTreatments(payload.plotTreatments || payload.treatmentAssignments),
    recommendedActions: payload.recommendedActions || {
      low: '维持当前灌溉与修剪节奏，继续观察鲜叶长势。',
      medium: '建议复核土壤水分与叶色指数，优化水肥协同。',
      high: '建议优先排查水肥、病虫害与设备在线状态，并人工复核模型输入。',
    },
    importedAt: new Date().toLocaleString(),
    supportedPlotIds: payload.supportedPlotIds || [],
  }

  return model
}

function normalizeFeatureValue(featureName, value, scaler) {
  if (!scaler?.[featureName]) return Number(value || 0)

  const { mean, std, min, max } = scaler[featureName]
  if (typeof mean === 'number' && typeof std === 'number' && std !== 0) {
    return (Number(value || 0) - mean) / std
  }

  if (typeof min === 'number' && typeof max === 'number' && max !== min) {
    return (Number(value || 0) - min) / (max - min)
  }

  return Number(value || 0)
}

function predictAppearanceOutputs(model, features) {
  return Object.fromEntries(
    Object.entries(model?.appearanceModels || {}).map(([outputName, definition]) => {
      const score = definition.featureOrder.reduce((sum, featureName) => {
        const scaler = definition.scaler || model.scaler
        const value = normalizeFeatureValue(featureName, features[featureName], scaler)
        return sum + value * Number(definition.weights?.[featureName] || 0)
      }, Number(definition.intercept || 0))
      const baseValue = definition.predictionMode === 'delta'
        ? Number(features[definition.baseFeature] || 0)
        : 0
      const min = definition.constraints?.min
      const max = definition.constraints?.max
      const value = baseValue + score
      const constrained = min !== null && max !== null
        ? clamp(value, min, max)
        : min !== null
          ? Math.max(value, min)
          : max !== null
            ? Math.min(value, max)
            : value
      return [outputName, Number(constrained.toFixed(4))]
    })
  )
}

function resolvePlotFeatures(plot, futureDays, extraFeatures = {}) {
  const realtime = plot?.realtime || {}
  return {
    temperature: realtime.temperature,
    humidity: realtime.humidity,
    soilMoisture: realtime.soilMoisture,
    battery: realtime.battery,
    leafColorIndex: realtime.leafColorIndex,
    freshLeafIndex: realtime.freshLeafIndex,
    pestRisk: plot?.pestRisk || 0,
    healthScore: plot?.healthScore || 0,
    growthStageCode: plot?.growthStage === '旺长期' ? 1 : 0.5,
    treatmentDose: plot?.treatmentDose || 0,
    futureDays,
    ...(plot?.modelFeatures || {}),
    ...extraFeatures,
  }
}

function estimateConfidence(plot, predictedValue, model) {
  const realtime = plot?.realtime || {}
  const onlineFactor = realtime.online ? 0.1 : -0.12
  const batteryFactor = clamp((Number(realtime.battery || 0) - 50) / 200, -0.08, 0.08)
  const moistureFactor = clamp((Number(realtime.soilMoisture || 0) - 55) / 150, -0.06, 0.06)
  const predictionFactor = clamp((predictedValue - Number(realtime.freshLeafIndex || 0)) / 120, -0.04, 0.04)
  const constraints = model?.constraints || {}
  const base = 0.79 + onlineFactor + batteryFactor + moistureFactor + predictionFactor
  return clamp(base, constraints.minConfidence || 0.65, constraints.maxConfidence || 0.97)
}

function estimateRiskLevel(plot, predictedValue, confidence, model) {
  const realtime = plot?.realtime || {}
  const moisturePenalty = realtime.soilMoisture < 50 ? 0.26 : realtime.soilMoisture < 56 ? 0.14 : 0
  const batteryPenalty = realtime.battery < 45 ? 0.18 : realtime.battery < 60 ? 0.08 : 0
  const offlinePenalty = realtime.online ? 0 : 0.24
  const pestPenalty = (plot?.pestRisk || 0) * 0.5
  const confidencePenalty = clamp(0.9 - confidence, 0, 0.4)
  const predictedPenalty = predictedValue < 55 ? 0.24 : predictedValue < 68 ? 0.1 : 0

  const riskScore = clamp(
    moisturePenalty + batteryPenalty + offlinePenalty + pestPenalty + confidencePenalty + predictedPenalty,
    0,
    1
  )

  const thresholds = model?.thresholds || {}
  if (riskScore < (thresholds.lowRiskBelow ?? 0.33)) return 'low'
  if (riskScore < (thresholds.mediumRiskBelow ?? 0.66)) return 'medium'
  return 'high'
}

function buildTopFactors(model, features) {
  return model.featureOrder
    .map((name) => {
      const normalizedValue = normalizeFeatureValue(name, features[name], model.scaler)
      const contribution = Math.abs((model.weights?.[name] || 0) * normalizedValue)
      return {
        name,
        contribution,
      }
    })
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 4)
    .map((item, _, list) => {
      const total = list.reduce((sum, current) => sum + current.contribution, 0) || 1
      return {
        name: item.name,
        weight: item.contribution / total,
      }
    })
}

export function deriveGrowthState(predictedValue) {
  if (predictedValue >= 90) return '长势旺盛'
  if (predictedValue >= 72) return '稳步增长'
  if (predictedValue >= 58) return '恢复生长'
  return '长势偏弱'
}

function recommendActionByRisk(model, riskLevel) {
  return (
    model?.recommendedActions?.[riskLevel] ||
    '建议结合人工巡检对模型结果进行复核，并持续跟踪鲜叶长势。'
  )
}

export function predictWithImportedModel(model, plot, futureDays = 3, extraFeatures = {}) {
  const assignedTreatment = model?.plotTreatments?.[plot?.id] || {}
  const treatmentFeatures = assignedTreatment.features || {}
  const features = resolvePlotFeatures(plot, futureDays, {
    ...treatmentFeatures,
    ...extraFeatures,
  })
  const constraints = model?.constraints || {}

  const rawScore = model.featureOrder.reduce((sum, featureName) => {
    const normalizedValue = normalizeFeatureValue(featureName, features[featureName], model.scaler)
    return sum + normalizedValue * Number(model.weights?.[featureName] || 0)
  }, Number(model.intercept || 0))

  const baseFreshLeaf = Number(plot?.realtime?.freshLeafIndex || 0)
  const predictionMode = model?.predictionMode || 'delta'
  const predictedFreshLeafMass =
    predictionMode === 'absolute' ? rawScore : baseFreshLeaf + rawScore

  const finalPrediction = clamp(
    Number(predictedFreshLeafMass.toFixed(1)),
    constraints.minPrediction || 20,
    constraints.maxPrediction || 120
  )

  const confidence = estimateConfidence(plot, finalPrediction, model)
  const riskLevel = estimateRiskLevel(plot, finalPrediction, confidence, model)
  const topFactors = buildTopFactors(model, features)
  const predictedGrowthRate = Number(
    ((finalPrediction - baseFreshLeaf) / Math.max(baseFreshLeaf, 1)).toFixed(3)
  )
  const outputs = predictAppearanceOutputs(model, features)
  const predictedLeafDensity = clamp(
    Number((outputs.leafDensity ?? finalPrediction / 100).toFixed(2)),
    0.2,
    1.2
  )
  const predictedLeafColor = clamp(
    Number((outputs.leafColorIndex ?? (plot?.realtime?.leafColorIndex || 0.72) + predictedGrowthRate * 0.35).toFixed(2)),
    0.45,
    0.98
  )
  const predictedCanopyWidth = clamp(
    Number((outputs.canopyWidth ?? 1.2 + finalPrediction / 70).toFixed(2)),
    1.2,
    2.9
  )
  const predictedCanopyHeight = clamp(
    Number((outputs.canopyHeight ?? 0.65 + finalPrediction / 125).toFixed(2)),
    0.65,
    1.45
  )
  const predictedStressIndex = clamp(
    Number((outputs.stressIndex ?? (riskLevel === 'high' ? 0.86 : riskLevel === 'medium' ? 0.5 : 0.16)).toFixed(2)),
    0,
    1
  )
  const predictedDroop = clamp(
    Number((outputs.droop ?? predictedStressIndex * 0.72).toFixed(2)),
    0,
    1
  )
  const treatmentId = String(
    extraFeatures.treatmentId || assignedTreatment.treatmentId || plot?.treatmentId || plot?.id || 'baseline'
  )
  const treatmentName = String(
    extraFeatures.treatmentName || assignedTreatment.treatmentName || plot?.treatmentName || treatmentId
  )

  return {
    plotId: plot.id,
    futureDays,
    predictedFreshLeafMass: finalPrediction,
    predictedGrowthRate,
    confidence,
    riskLevel,
    topFactors,
    recommendedAction: recommendActionByRisk(model, riskLevel),
    modelName: model.modelName,
    modelVersion: model.modelVersion,
    updatedAt: new Date().toLocaleString(),
    source: 'imported-model',
    growthState: deriveGrowthState(finalPrediction),
    predictedLeafDensity,
    predictedLeafColor,
    predictedCanopyWidth,
    predictedCanopyHeight,
    predictedStressIndex,
    predictedDroop,
    treatmentId,
    treatmentName,
    outputs,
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
  }
}

export function supportsTwinModelPlot(model, plotId) {
  const supported = Array.isArray(model?.supportedPlotIds) ? model.supportedPlotIds : []
  return supported.length === 0 || supported.includes(plotId)
}

