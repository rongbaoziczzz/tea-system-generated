const DEFAULT_MONITOR_INTERVAL_MS = 3000
const DEFAULT_SUMMARY_INTERVAL_MS = 15000

export const createLiveMonitorPolling = ({
  isDemoMode,
  syncMonitor,
  syncSummary,
  onError = () => {},
  monitorIntervalMs = DEFAULT_MONITOR_INTERVAL_MS,
  summaryIntervalMs = DEFAULT_SUMMARY_INTERVAL_MS,
  setTimer = setInterval,
  clearTimer = clearInterval,
}) => {
  let monitorTimer = null
  let summaryTimer = null

  const run = (label, task) => {
    void Promise.resolve()
      .then(task)
      .catch((error) => onError(label, error))
  }

  const stop = () => {
    if (monitorTimer) clearTimer(monitorTimer)
    if (summaryTimer) clearTimer(summaryTimer)
    monitorTimer = null
    summaryTimer = null
  }

  const start = () => {
    stop()
    if (isDemoMode()) return false

    monitorTimer = setTimer(() => run('monitor', syncMonitor), monitorIntervalMs)
    summaryTimer = setTimer(() => run('summary', syncSummary), summaryIntervalMs)
    return true
  }

  return { start, stop }
}

