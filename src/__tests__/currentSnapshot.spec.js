import { describe, expect, it } from 'vitest'
import { buildCurrentMonitoringSnapshot } from '@/domain/history/currentSnapshot'

describe('current monitoring snapshot', () => {
  it('uses the latest finite value from every metric independently', () => {
    const snapshot = buildCurrentMonitoringSnapshot({
      historyData: {
        temp: [22, 24.8],
        hum: [66, Number.NaN],
        co2: [510, 530],
        light: [3900, 4300],
        rain: [0, 0.3],
        wind: [1.2, 1.9],
      },
      nodeCode: 'TEA-B-02',
      nodeName: 'B区监测点',
      recordedAt: '2026-08-04T03:00:00.000Z',
    })

    expect(snapshot).toMatchObject({
      nodeCode: 'TEA-B-02',
      nodeName: 'B区监测点',
      temp: 24.8,
      hum: 66,
      co2: 530,
      light: 4300,
      rain: 0.3,
      wind: 1.9,
      recordedAt: '2026-08-04T03:00:00.000Z',
      sourceDevice: 'monitor-dashboard-current',
    })
  })

  it('provides bounded defaults when monitoring history is empty', () => {
    expect(buildCurrentMonitoringSnapshot({ historyData: {} })).toEqual(
      expect.objectContaining({ temp: 24.5, hum: 68, co2: 520, light: 4200, rain: 0, wind: 1.8 })
    )
  })
})
