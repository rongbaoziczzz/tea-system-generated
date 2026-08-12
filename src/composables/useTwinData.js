import { computed, onBeforeUnmount, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useTwinStore } from '@/stores/twinStore'

export function useTwinData() {
  const store = useTwinStore()
  const {
    loading,
    modelLoading,
    park,
    plots,
    timeline,
    selectedPlotId,
    selectedPlot,
    selectedPlotDetail,
    currentForecast,
    mode,
    playhead,
    futureDays,
    lastUpdated,
    summaryCards,
    scenePlots,
    autoRefresh,
    importedModel,
  } = storeToRefs(store)

  let refreshTimer = null

  const currentSceneTitle = computed(() =>
    mode.value === 'realtime' ? '实时生长态势' : `模型预测场景 · ${futureDays.value} 天`
  )

  async function initialize() {
    await store.loadInitialData()
    startAutoRefresh()
  }

  function startAutoRefresh() {
    stopAutoRefresh()
    if (!autoRefresh.value) return
    refreshTimer = setInterval(() => {
      store.refreshAll()
    }, 30000)
  }

  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer)
      refreshTimer = null
    }
  }

  function toggleAutoRefresh() {
    autoRefresh.value = !autoRefresh.value
    if (autoRefresh.value) startAutoRefresh()
    else stopAutoRefresh()
  }

  onMounted(initialize)
  onBeforeUnmount(stopAutoRefresh)

  return {
    store,
    loading,
    modelLoading,
    park,
    plots,
    timeline,
    selectedPlotId,
    selectedPlot,
    selectedPlotDetail,
    currentForecast,
    mode,
    playhead,
    futureDays,
    lastUpdated,
    summaryCards,
    scenePlots,
    currentSceneTitle,
    autoRefresh,
    importedModel,
    toggleAutoRefresh,
  }
}
