import {
  normalizeDevice,
  readDevices,
  readFusionResults,
  writeDevices,
} from './deviceWorkspace'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { remoteDeviceService } from './deviceRemoteService'

const nowText = () => new Date().toLocaleString()
const isDemoMode = () => localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true'

const delayResult = (data, delayMs = 260) =>
  new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(data)), delayMs)
  })

const buildSignalSeries = (seedRssi = -65) =>
  Array.from({ length: 12 }, (_, index) => ({
    time: `${11 - index} 分钟前`,
    value: Math.max(-98, seedRssi + Math.round(Math.random() * 8) - 4),
  })).reverse()

export const deviceService = {
  async getList() {
    if (!isDemoMode()) return remoteDeviceService.getList()
    return delayResult(readDevices())
  },

  async getRealtime(id) {
    if (!isDemoMode()) return remoteDeviceService.getRealtime(id)
    const device = readDevices().find((item) => item.id === id)
    return delayResult({
      ...device,
      signalSeries: buildSignalSeries(device?.rssi || -70),
      latestTelemetry: {
        boardTemp: Number((32 + Math.random() * 12).toFixed(1)),
        vbat: Number((3.6 + Math.random() * 0.5).toFixed(2)),
        cpuLoad: Math.round(18 + Math.random() * 32),
        freeHeap: Math.round(88 + Math.random() * 160),
      },
    })
  },

  async getHistory(device) {
    if (!isDemoMode()) return remoteDeviceService.getHistory(device)
    const fusionItems = readFusionResults()
      .filter((item) => item.deviceId === device.id)
      .slice(-3)
      .reverse()
      .map((item) => ({
        content: `导入 TeaMonitorFusion ${item.resultType === 'spectrum-csv' ? '光谱结果' : '图像结果'}：${item.fileName}`,
        timestamp: item.capturedAt,
        type: 'success',
        operator: '平台导入',
        color: '#2563eb',
      }))

    return delayResult([
      {
        content: `${device.name} 完成上电自检并恢复在线`,
        timestamp: new Date(Date.now() - 6 * 3600000).toLocaleString(),
        type: 'success',
        operator: '系统自动',
        color: '#0bbd87',
      },
      {
        content: `固件升级至 ${device.firmwareVersion}`,
        timestamp: new Date(Date.now() - 3 * 86400000).toLocaleString(),
        type: 'warning',
        operator: '系统管理员',
        color: '#e6a23c',
      },
      {
        content: `完成 ${device.sensorSuite?.[0] || '关键传感器'} 校准`,
        timestamp: new Date(Date.now() - 11 * 86400000).toLocaleString(),
        type: 'primary',
        operator: '研究人员',
      },
      ...fusionItems,
    ])
  },

  async create(payload) {
    if (!isDemoMode()) return remoteDeviceService.create(payload)
    const rows = readDevices()
    const next = normalizeDevice(payload, rows.length)
    rows.unshift(next)
    writeDevices(rows)
    return delayResult(next)
  },

  async remove(id) {
    if (!isDemoMode()) return remoteDeviceService.remove(id)
    writeDevices(readDevices().filter((item) => item.id !== id))
    return delayResult(true)
  },

  async restart(id) {
    if (!isDemoMode()) return remoteDeviceService.restart(id)
    return delayResult({ id, ok: true }, 720)
  },

  async sendCommand(id, command) {
    if (!isDemoMode()) return remoteDeviceService.sendCommand(id, command)
    return delayResult(
      { id, command, message: `设备已接收指令：${command}` },
      420
    )
  },

  async sync() {
    if (!isDemoMode()) return remoteDeviceService.sync()
    const rows = readDevices().map((item) => {
      const nextStatus =
        item.deviceRole === '边缘网关' || item.deviceRole === '融合检测工作站'
          ? 'Online'
          : Math.random() > 0.1
            ? item.status === 'Maintenance'
              ? 'Maintenance'
              : 'Online'
            : 'Offline'
      const nextBattery = item.powerMode.includes('AC')
        ? 100
        : Math.max(18, item.battery - Math.round(Math.random() * 2))
      const nextRssi =
        nextStatus === 'Offline'
          ? item.rssi
          : Math.max(-95, item.rssi + Math.round(Math.random() * 6) - 3)

      return normalizeDevice({
        ...item,
        status: nextStatus,
        battery: nextBattery,
        rssi: nextRssi,
        lastHeartbeatAt:
          nextStatus === 'Offline' ? item.lastHeartbeatAt : nowText(),
      })
    })

    writeDevices(rows)
    return delayResult(rows, 460)
  },
}
