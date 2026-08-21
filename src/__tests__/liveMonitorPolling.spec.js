import { describe, expect, it, vi } from 'vitest'
import { createLiveMonitorPolling } from '@/services/liveMonitorPolling'

describe('live monitor polling', () => {
  it('starts both polling jobs in real mode and clears them on stop', () => {
    const scheduled = []
    const cleared = []
    const polling = createLiveMonitorPolling({
      isDemoMode: () => false,
      syncMonitor: vi.fn(),
      syncSummary: vi.fn(),
      setTimer: (task, interval) => {
        scheduled.push({ task, interval })
        return scheduled.length
      },
      clearTimer: (timer) => cleared.push(timer),
    })

    expect(polling.start()).toBe(true)
    expect(scheduled.map((item) => item.interval)).toEqual([3000, 15000])
    polling.stop()
    expect(cleared).toEqual([1, 2])
  })

  it('does not start server polling in demo mode', () => {
    const setTimer = vi.fn()
    const polling = createLiveMonitorPolling({
      isDemoMode: () => true,
      syncMonitor: vi.fn(),
      syncSummary: vi.fn(),
      setTimer,
    })

    expect(polling.start()).toBe(false)
    expect(setTimer).not.toHaveBeenCalled()
  })
})

