import { config } from '../config.js'
import { logger } from '../utils/logger.js'
import { collectHistoryRecords } from './historyCollectorService.js'

export const createHistoryCollectorScheduler = ({
  collect = collectHistoryRecords,
  intervalMs = config.sensor.collectIntervalMs,
  collectOnStart = config.sensor.collectOnStart,
  provider = config.sensor.provider,
  log = logger,
} = {}) => {
  let timer = null
  let activeRun = null
  const state = {
    enabled: false,
    running: false,
    provider,
    intervalMs,
    lastAttemptAt: null,
    lastSuccessAt: null,
    lastError: null,
    lastCount: 0,
    skippedRuns: 0,
    nextRunAt: null,
  }

  const scheduleNextRun = () => {
    state.nextRunAt = state.enabled
      ? new Date(Date.now() + intervalMs).toISOString()
      : null
  }

  const executeRun = async () => {
    state.running = true
    state.lastAttemptAt = new Date().toISOString()
    state.lastError = null
    try {
      const result = await collect({ source: 'sensor' })
      state.lastSuccessAt = new Date().toISOString()
      state.lastCount = Number(result?.inserted ?? result?.count ?? 0)
      log.info('history.collector.succeeded', {
        count: state.lastCount,
        deduplicated: Number(result?.deduplicated || 0),
      })
      return { skipped: false, ok: true, result }
    } catch (error) {
      state.lastError = error.message
      log.error('history.collector.failed', error)
      return { skipped: false, ok: false, error: error.message }
    } finally {
      state.running = false
      scheduleNextRun()
    }
  }

  const runNow = async () => {
    if (state.running) {
      state.skippedRuns += 1
      return { skipped: true }
    }
    activeRun = executeRun()
    try {
      return await activeRun
    } finally {
      activeRun = null
    }
  }

  const start = () => {
    if (timer || intervalMs <= 0) return false
    state.enabled = true
    scheduleNextRun()
    timer = setInterval(() => {
      void runNow()
    }, intervalMs)
    timer.unref?.()
    log.info('history.collector.started', { provider, intervalMs, collectOnStart })
    if (collectOnStart) void runNow()
    return true
  }

  const stop = async ({ timeoutMs = 10_000 } = {}) => {
    if (timer) clearInterval(timer)
    timer = null
    state.enabled = false
    state.nextRunAt = null
    if (activeRun) {
      await Promise.race([
        activeRun,
        new Promise((resolve) => setTimeout(resolve, timeoutMs)),
      ])
    }
  }

  const getStatus = () => ({ ...state })

  return { getStatus, runNow, start, stop }
}

export const historyCollectorScheduler = createHistoryCollectorScheduler()
