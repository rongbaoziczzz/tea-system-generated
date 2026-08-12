const APPEARANCE_CHANNELS = [
  'canopyWidthScale',
  'canopyHeightScale',
  'canopyDepthScale',
  'leafDensity',
  'leafColorIndex',
  'stressIndex',
  'droop',
]

const DEFAULT_MAPPING = {
  canopyWidthScale: { field: 'predictedCanopyWidth', input: [1.2, 2.9], output: [0.86, 1.2] },
  canopyHeightScale: { field: 'predictedCanopyHeight', input: [0.65, 1.45], output: [0.84, 1.2] },
  canopyDepthScale: { field: 'predictedLeafDensity', input: [0.2, 1.2], output: [0.88, 1.12] },
  leafDensity: { field: 'predictedLeafDensity', input: [0.2, 1.2], output: [0.25, 1] },
  leafColorIndex: { field: 'predictedLeafColor', input: [0.45, 0.98], output: [0, 1] },
  stressIndex: { field: 'predictedStressIndex', input: [0, 1], output: [0, 1] },
  droop: { field: 'predictedDroop', input: [0, 1], output: [0, 1] },
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const finiteNumber = (value, fallback = null) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

const readPath = (source, path) => {
  if (!path || typeof path !== 'string') return undefined
  return path.split('.').reduce((value, key) => value?.[key], source)
}

const normalizeRange = (value, fallback) => {
  if (!Array.isArray(value) || value.length !== 2) return [...fallback]
  const start = finiteNumber(value[0])
  const end = finiteNumber(value[1])
  return start === null || end === null || start === end ? [...fallback] : [start, end]
}

export function normalizeAppearanceMapping(mapping = {}) {
  return Object.fromEntries(
    APPEARANCE_CHANNELS.map((channel) => {
      const defaults = DEFAULT_MAPPING[channel]
      const candidate = mapping?.[channel]
      return [
        channel,
        {
          field: typeof candidate?.field === 'string' && candidate.field ? candidate.field : defaults.field,
          input: normalizeRange(candidate?.input, defaults.input),
          output: normalizeRange(candidate?.output, defaults.output),
        },
      ]
    })
  )
}

function mapChannel(source, rule, fallback) {
  const value = finiteNumber(readPath(source, rule.field))
  if (value === null) return fallback
  const progress = clamp((value - rule.input[0]) / (rule.input[1] - rule.input[0]), 0, 1)
  return rule.output[0] + progress * (rule.output[1] - rule.output[0])
}

function buildRealtimeForecast(plot) {
  const realtime = plot?.realtime || {}
  const freshLeafIndex = finiteNumber(realtime.freshLeafIndex ?? realtime.growthIndex, 60)
  const healthScore = finiteNumber(plot?.healthScore, 70)
  const offlinePenalty = realtime.online === false ? 0.28 : 0
  const stressIndex = clamp((100 - healthScore) / 100 + offlinePenalty, 0, 1)

  return {
    predictedFreshLeafMass: freshLeafIndex,
    predictedCanopyWidth: 1.2 + freshLeafIndex / 70,
    predictedCanopyHeight: 0.65 + freshLeafIndex / 125,
    predictedLeafDensity: clamp(freshLeafIndex / 100, 0.2, 1.2),
    predictedLeafColor: finiteNumber(realtime.leafColorIndex, 0.72),
    predictedStressIndex: stressIndex,
    predictedDroop: clamp(stressIndex * 0.72, 0, 1),
  }
}

export function buildTwinAppearance({ plot = {}, forecast = null, mode = 'realtime', mapping = {} } = {}) {
  const realtimeForecast = buildRealtimeForecast(plot)
  const activeForecast = mode === 'predict' && forecast ? { ...realtimeForecast, ...forecast } : realtimeForecast
  const explicit = mode === 'predict' ? forecast?.appearance : plot?.appearance
  const source = { ...activeForecast, ...(explicit || {}), appearance: explicit || {} }
  const normalizedMapping = normalizeAppearanceMapping(mapping)
  const defaults = {
    canopyWidthScale: 1,
    canopyHeightScale: 1,
    canopyDepthScale: 1,
    leafDensity: 0.65,
    leafColorIndex: 0.55,
    stressIndex: 0,
    droop: 0,
  }

  const appearance = Object.fromEntries(
    APPEARANCE_CHANNELS.map((channel) => [
      channel,
      Number(mapChannel(source, normalizedMapping[channel], defaults[channel]).toFixed(3)),
    ])
  )

  const directScaleChannels = ['canopyWidthScale', 'canopyHeightScale', 'canopyDepthScale']
  directScaleChannels.forEach((channel) => {
    const directValue = finiteNumber(explicit?.[channel])
    if (directValue !== null) appearance[channel] = clamp(directValue, 0.65, 1.45)
  })

  appearance.leafDensity = clamp(appearance.leafDensity, 0, 1)
  appearance.leafColorIndex = clamp(appearance.leafColorIndex, 0, 1)
  appearance.stressIndex = clamp(appearance.stressIndex, 0, 1)
  appearance.droop = clamp(appearance.droop, 0, 1)
  appearance.treatmentId = String(
    explicit?.treatmentId || forecast?.treatmentId || plot?.treatmentId || plot?.id || 'baseline'
  )
  appearance.treatmentName = String(
    explicit?.treatmentName || forecast?.treatmentName || plot?.treatmentName || appearance.treatmentId
  )
  appearance.source = mode === 'predict' && forecast ? forecast.source || 'model-output' : 'realtime'
  appearance.version = 1
  return appearance
}

export { APPEARANCE_CHANNELS, DEFAULT_MAPPING as DEFAULT_APPEARANCE_MAPPING }
