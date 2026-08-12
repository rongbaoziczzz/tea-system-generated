import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { STORAGE_KEYS } from '@/constants/storageKeys'

const { queryHistoryPage, getRemoteDevices } = vi.hoisted(() => ({
  queryHistoryPage: vi.fn(async () => ({
    total: 1,
    records: [
      {
        nodeCode: 'TEA-A-01',
        temp: 24.5,
        hum: 68,
        co2: 520,
        light: 4200,
        rain: 0,
        wind: 1.8,
        isAnomaly: false,
        recordedAt: '2026-08-04 10:00:00',
      },
    ],
  })),
  getRemoteDevices: vi.fn(async () => [
    { id: 'device-1', name: 'Server device', status: 'Online' },
  ]),
}))

vi.mock('@/api/history', () => ({
  getWeatherBaseline: vi.fn(async () => null),
  queryHistoryPage,
}))

vi.mock('@/api/auth', () => ({
  getCurrentAccount: vi.fn(),
  getUserList: vi.fn(async () => []),
  loginAccount: vi.fn(),
  logoutAccount: vi.fn(),
  registerAccount: vi.fn(),
  updateManagedUser: vi.fn(),
  updateMyProfile: vi.fn(),
}))

vi.mock('@/services/deviceRemoteService', () => ({
  remoteDeviceService: { getList: getRemoteDevices },
}))

vi.mock('@/utils/logger', () => ({
  addLog: vi.fn(),
}))

describe('monitor data mode boundary', () => {
  beforeEach(() => {
    localStorage.clear()
    queryHistoryPage.mockClear()
    getRemoteDevices.mockClear()
    setActivePinia(createPinia())
  })

  it('uses server data without creating local demo records in real mode', async () => {
    localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'false')
    const { useMonitorStore } = await import('@/stores/monitorStore')
    const store = useMonitorStore()

    await store.syncFromStorage()

    expect(queryHistoryPage).toHaveBeenCalled()
    expect(getRemoteDevices).toHaveBeenCalled()
    expect(store.historyData.temp).toEqual([24.5])
    expect(store.deviceSummary[0]?.name).toBe('Server device')
    expect(localStorage.getItem(STORAGE_KEYS.HISTORY)).toBeNull()
    expect(localStorage.getItem(STORAGE_KEYS.DEVICES)).toBeNull()
  })

  it('keeps local generation available only in demo mode', async () => {
    localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'true')
    const { useMonitorStore } = await import('@/stores/monitorStore')
    const store = useMonitorStore()

    store.refreshData('test collection')

    const records = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]')
    expect(records.length).toBeGreaterThan(0)
    expect(queryHistoryPage).not.toHaveBeenCalled()
  })
})
