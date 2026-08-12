import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  fetchTwinForecast,
  fetchTwinOverview,
  fetchTwinPlotDetail,
  fetchTwinPlots,
  fetchTwinTimeline,
  getForecastFieldKey,
  getTwinGrowthModel,
  importTwinGrowthModel,
  predictWithImportedModel,
  removeTwinGrowthModel,
  runGrowthPrediction,
  supportsTwinModelPlot,
} from '@/api/twin'
import { buildTwinAppearance } from '@/domain/twinAppearance'
import { addLog } from '@/utils/logger'

export const useTwinStore = defineStore('twin', () => {
  const loading = ref(false)
  const modelLoading = ref(false)
  const park = ref({})
  const plots = ref([])
  const timeline = ref([])
  const selectedPlotId = ref('')
  const selectedPlotDetail = ref(null)
  const currentForecast = ref(null)
  const forecastMap = ref({})
  const mode = ref('realtime')
  const playhead = ref('3d')
  const futureDays = ref(3)
  const lastUpdated = ref('')
  const autoRefresh = ref(true)
  const importedModel = ref(getTwinGrowthModel())

  const selectedPlot = computed(
    () => plots.value.find((item) => item.id === selectedPlotId.value) || null
  )

  const summaryCards = computed(() => {
    const summary = park.value.summary || {}
    const predictionRows = Object.values(forecastMap.value)
    const avgPrediction = predictionRows.length
      ? Math.round(
          predictionRows.reduce((sum, item) => sum + Number(item.predictedFreshLeafMass || 0), 0) /
            predictionRows.length
        )
      : summary.avgPrediction3d || 0

    return [
      {
        key: 'plotCount',
        title: '地块总数',
        value: summary.plotCount || plots.value.length,
        suffix: '块',
        desc: '数字孪生对象单元',
      },
      {
        key: 'onlineRate',
        title: '设备在线率',
        value: summary.onlineRate || 0,
        suffix: '%',
        desc: '来源于实时感知层',
      },
      {
        key: 'avgHealth',
        title: '平均健康度',
        value: summary.avgHealth || 0,
        suffix: '分',
        desc: '综合设备与鲜叶状态',
      },
      {
        key: 'avgPrediction3d',
        title: importedModel.value ? '模型平均预测' : '3日鲜叶预测',
        value: avgPrediction,
        suffix: '指数分',
        desc: importedModel.value
          ? `${importedModel.value.modelName} 输出结果`
          : '后端传感器模型结果',
      },
    ]
  })

  const scenePlots = computed(() => {
    const fieldKey = getForecastFieldKey(playhead.value)
    return plots.value.map((item) => {
      const fallbackPrediction = item.forecast?.[fieldKey] || item.forecast?.next3d || item.realtime.freshLeafIndex
      const modelForecast = forecastMap.value[item.id]
      const predictedValue = modelForecast?.predictedFreshLeafMass ?? fallbackPrediction
      const leafDensity =
        mode.value === 'realtime'
          ? Number((item.realtime.freshLeafIndex / 100).toFixed(2))
          : Number((modelForecast?.predictedLeafDensity || predictedValue / 100).toFixed(2))
      const leafColor =
        mode.value === 'realtime'
          ? item.realtime.leafColorIndex
          : modelForecast?.predictedLeafColor || item.realtime.leafColorIndex

      return {
        ...item,
        activeForecast: modelForecast || {
          predictedFreshLeafMass: fallbackPrediction,
          riskLevel: item.forecast?.riskLevel || 'low',
          growthState: fallbackPrediction >= item.realtime.freshLeafIndex ? '稳步增长' : '长势偏弱',
          predictedCanopyWidth: 1.6,
          predictedLeafDensity: leafDensity,
          predictedLeafColor: leafColor,
        },
        sceneHeight:
          mode.value === 'realtime'
            ? Math.max(1.1, item.realtime.freshLeafIndex / 18)
            : Math.max(1.2, predictedValue / 18),
        sceneValue: mode.value === 'realtime' ? item.realtime.freshLeafIndex : predictedValue,
        sceneLabel: mode.value === 'realtime' ? '实时生长指数' : `模型预测（${playhead.value}）`,
        leafDensity,
        leafColor,
        sceneAppearance: buildTwinAppearance({
          plot: item,
          forecast: modelForecast || item.forecast,
          mode: mode.value,
          mapping: importedModel.value?.appearanceMapping,
        }),
      }
    })
  })

  async function refreshForecastMap() {
    if (!plots.value.length) {
      forecastMap.value = {}
      return
    }

    const entries = await Promise.all(
      plots.value.map(async (plot) => {
        const model = importedModel.value
        const forecast = model && supportsTwinModelPlot(model, plot.id)
          ? predictWithImportedModel(model, plot, futureDays.value)
          : await fetchTwinForecast(plot.id, futureDays.value)
        return [plot.id, forecast]
      })
    )

    forecastMap.value = Object.fromEntries(entries)
    if (selectedPlotId.value) {
      currentForecast.value = forecastMap.value[selectedPlotId.value] || null
    }
  }

  async function loadInitialData() {
    loading.value = true
    try {
      const [overview, plotRows, timelineRows] = await Promise.all([
        fetchTwinOverview(),
        fetchTwinPlots(),
        fetchTwinTimeline(),
      ])

      park.value = overview || {}
      plots.value = Array.isArray(plotRows) ? plotRows : []
      timeline.value = Array.isArray(timelineRows) ? timelineRows : []
      lastUpdated.value = overview?.updatedAt || new Date().toLocaleString()

      if (!selectedPlotId.value && plots.value.length > 0) {
        selectedPlotId.value = plots.value[0].id
      }

      await refreshForecastMap()

      if (selectedPlotId.value) {
        await loadSelectedPlot(selectedPlotId.value)
      }

      addLog('数字孪生', '加载孪生首页', '成功', `地块数量 ${plots.value.length}`)
    } finally {
      loading.value = false
    }
  }

  async function refreshAll() {
    await loadInitialData()
  }

  async function loadSelectedPlot(plotId) {
    if (!plotId) return
    selectedPlotId.value = plotId
    const detail = await fetchTwinPlotDetail(plotId)
    selectedPlotDetail.value = detail
    currentForecast.value = forecastMap.value[plotId] || (await fetchTwinForecast(plotId, futureDays.value))
    addLog('数字孪生', '查看地块', '成功', plotId)
  }

  async function setMode(nextMode) {
    mode.value = nextMode
    if (nextMode === 'predict') {
      await refreshForecastMap()
    }
    addLog('数字孪生', '切换模式', '成功', nextMode)
  }

  async function setPlayhead(nextPlayhead) {
    playhead.value = nextPlayhead
    futureDays.value = nextPlayhead === '1d' ? 1 : nextPlayhead === '7d' ? 7 : 3
    await refreshForecastMap()
  }

  async function predictSelectedPlot(extraFeatures = {}) {
    if (!selectedPlotId.value) return null
    const payload = {
      plotId: selectedPlotId.value,
      futureDays: futureDays.value,
      mode: mode.value,
      features: extraFeatures,
    }
    const plot = selectedPlot.value
    const model = importedModel.value
    const forecast = model && plot && supportsTwinModelPlot(model, plot.id)
      ? predictWithImportedModel(model, plot, futureDays.value, extraFeatures)
      : await runGrowthPrediction(payload)
    forecastMap.value = {
      ...forecastMap.value,
      [selectedPlotId.value]: forecast,
    }
    currentForecast.value = forecast
    addLog('数字孪生', '触发鲜叶预测', '成功', `${selectedPlotId.value} ${futureDays.value}天`)
    return forecast
  }

  async function importModel(file) {
    modelLoading.value = true
    try {
      importedModel.value = await importTwinGrowthModel(file)
      await refreshForecastMap()
      addLog('数字孪生', '导入生长模型', '成功', importedModel.value.modelVersion)
      return importedModel.value
    } finally {
      modelLoading.value = false
    }
  }

  async function clearImportedModel() {
    removeTwinGrowthModel()
    importedModel.value = null
    await refreshForecastMap()
    addLog('数字孪生', '移除生长模型', '成功', '恢复平台基线预测')
  }

  return {
    loading,
    modelLoading,
    park,
    plots,
    timeline,
    selectedPlotId,
    selectedPlot,
    selectedPlotDetail,
    currentForecast,
    forecastMap,
    mode,
    playhead,
    futureDays,
    lastUpdated,
    autoRefresh,
    importedModel,
    summaryCards,
    scenePlots,
    loadInitialData,
    refreshAll,
    loadSelectedPlot,
    setMode,
    setPlayhead,
    predictSelectedPlot,
    importModel,
    clearImportedModel,
  }
})
