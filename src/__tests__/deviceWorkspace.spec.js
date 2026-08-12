import { describe, expect, it } from 'vitest'
import { defaultDevices, normalizeDevice } from '@/services/deviceWorkspace'

describe('device workspace model', () => {
  it('provides the four operational device roles and Fusion workstation', () => {
    expect(defaultDevices).toHaveLength(5)
    expect(defaultDevices.map((device) => device.deviceRole)).toEqual([
      '采集节点',
      '采集节点',
      '边缘网关',
      '微型气象站',
      '融合检测工作站',
    ])
  })

  it('normalizes legacy device fields into the current device contract', () => {
    const device = normalizeDevice({
      type: '采集节点',
      ip: '192.168.1.10',
      version: '0.9.0',
      battery: '72',
      rssi: '-78',
    }, 2)

    expect(device).toMatchObject({
      nodeCode: 'TEA-EMB-03',
      deviceRole: '采集节点',
      ipAddress: '192.168.1.10',
      firmwareVersion: '0.9.0',
      battery: 72,
      rssi: -78,
    })
    expect(device.healthPercent).toBeGreaterThanOrEqual(18)
    expect(device.healthPercent).toBeLessThanOrEqual(100)
  })
})
