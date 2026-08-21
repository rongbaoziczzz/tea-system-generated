import { onMounted, onUnmounted, watch } from 'vue'
import { createLiveMonitorPolling } from '@/services/liveMonitorPolling'

export const useLiveMonitorPolling = ({ store, syncSummary, onError }) => {
  const polling = createLiveMonitorPolling({
    isDemoMode: () => Boolean(store.demoMode),
    syncMonitor: () => store.syncFromServer(),
    syncSummary,
    onError,
  })

  watch(() => store.demoMode, () => polling.start())
  onMounted(() => polling.start())
  onUnmounted(() => polling.stop())

  return polling
}

