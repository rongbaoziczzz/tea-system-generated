import { computed } from 'vue'
import { useMonitorStore } from '@/stores/monitorStore'

const EMPTY_HISTORY = Object.freeze({
  times: [],
  temp: [],
  hum: [],
  co2: [],
  o2: [],
  light: [],
  soil: [],
  rain: [],
  wind: [],
})

export const useMonitorDashboardData = (store = useMonitorStore()) => {
  const historyData = computed(() => store.historyData || EMPTY_HISTORY)
  const sensorTableRows = computed(() => (Array.isArray(store.sensorTableData) ? store.sensorTableData : []))
  const alarmLogRows = computed(() => (Array.isArray(store.alarmLogs) ? store.alarmLogs : []))
  const deviceSummary = computed(() => (Array.isArray(store.deviceSummary) ? store.deviceSummary : []))
  const onlineDeviceCount = computed(() => deviceSummary.value.filter((item) => item.online).length)

  return {
    historyData,
    sensorTableRows,
    alarmLogRows,
    deviceSummary,
    onlineDeviceCount,
  }
}
