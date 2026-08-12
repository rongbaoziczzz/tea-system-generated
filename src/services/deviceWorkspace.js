import { STORAGE_KEYS } from '@/constants/storageKeys'
import { useMonitorStore } from '@/stores/monitorStore'

const STORAGE_KEY = STORAGE_KEYS.DEVICES
const FUSION_RESULTS_KEY = STORAGE_KEYS.FUSION_RESULTS

const nowText = () => new Date().toLocaleString()

const calcHealthPercent = ({ status, rssi = -90, battery = 50, lastHeartbeatAt, calibrationDue = false }) => {
  let score = 100
  const minutes = lastHeartbeatAt && !Number.isNaN(new Date(lastHeartbeatAt).getTime())
    ? Math.floor((Date.now() - new Date(lastHeartbeatAt).getTime()) / 60000)
    : 999

  if (status !== 'Online') score -= status === 'Maintenance' ? 20 : 45
  if (rssi < -90) score -= 18
  else if (rssi < -80) score -= 10
  if (battery < 20) score -= 20
  else if (battery < 40) score -= 10
  if (minutes > 60) score -= 15
  else if (minutes > 15) score -= 8
  if (calibrationDue) score -= 12

  return Math.max(18, Math.min(100, Math.round(score)))
}

const buildFusionWorkstation = () => ({
  id: 205,
  nodeCode: 'TMFUSION-WS-01',
  pcbSerial: 'FUSION-DESKTOP-01',
  name: 'TeaMonitorFusion 融合检测工作站',
  deviceRole: '融合检测工作站',
  zone: '实验室（Fusion）',
  deploymentPoint: '实验室检测工位',
  boardModel: 'TeaMonitorFusion Desktop',
  boardRevision: 'Desktop',
  mcuModel: 'Qt 6 工作站',
  firmwareVersion: 'TeaMonitorFusion 1.0',
  firmwareChannel: 'stable',
  protocol: '本地文件导入',
  connectivity: '本地桌面工作站',
  powerMode: 'AC 220V',
  sampleIntervalSec: 0,
  status: 'Online',
  rssi: -35,
  battery: 100,
  gatewayId: '',
  gatewayName: '',
  ipAddress: '127.0.0.1',
  otaCapable: false,
  lastHeartbeatAt: nowText(),
  lastCalibrationAt: new Date(Date.now() - 3 * 86400000).toLocaleDateString(),
  nextCalibrationAt: new Date(Date.now() + 27 * 86400000).toLocaleDateString(),
  calibrationDue: false,
  sensorSuite: ['光谱', '工业相机'],
  capabilities: ['CSV 导入', '图像结果归档', '融合检测记录展示'],
  latestTelemetry: { boardTemp: 41.2, vbat: 12.0, cpuLoad: 18, freeHeap: 512 },
})

export const normalizeDevice = (device = {}, index = 0) => {
  const next = {
    id: device.id ?? Date.now() + index,
    nodeCode: device.nodeCode || `TEA-EMB-${String(index + 1).padStart(2, '0')}`,
    pcbSerial: device.pcbSerial || `PCB-${String(index + 1).padStart(3, '0')}`,
    name: device.name || `茶园嵌入式节点 ${index + 1}`,
    deviceRole: device.deviceRole || device.type || '采集节点',
    zone: device.zone || 'A区（平地茶园）',
    deploymentPoint: device.deploymentPoint || '茶垄 1 号点位',
    boardModel: device.boardModel || 'TeaSense-LeafNode',
    boardRevision: device.boardRevision || 'R1.0',
    mcuModel: device.mcuModel || 'STM32F407',
    firmwareVersion: device.firmwareVersion || device.version || '1.0.0',
    firmwareChannel: device.firmwareChannel || 'stable',
    protocol: device.protocol || 'MQTT over TCP',
    connectivity: device.connectivity || 'LoRa -> 网关',
    powerMode: device.powerMode || '太阳能 + 锂电池',
    sampleIntervalSec: Number(device.sampleIntervalSec ?? 2),
    status: device.status || 'Online',
    rssi: Number(device.rssi ?? -65),
    battery: Number(device.battery ?? 85),
    gatewayId: device.gatewayId || '',
    gatewayName: device.gatewayName || '',
    ipAddress: device.ipAddress || device.ip || '--',
    otaCapable: device.otaCapable !== false,
    lastHeartbeatAt: device.lastHeartbeatAt || device.lastSeenAt || nowText(),
    lastImportAt: device.lastImportAt || '',
    lastCalibrationAt: device.lastCalibrationAt || new Date(Date.now() - 20 * 86400000).toLocaleDateString(),
    nextCalibrationAt: device.nextCalibrationAt || new Date(Date.now() + 10 * 86400000).toLocaleDateString(),
    calibrationDue: Boolean(device.calibrationDue),
    sensorSuite: Array.isArray(device.sensorSuite) ? device.sensorSuite : ['空气温度', '空气湿度', '光照', 'CO2'],
    capabilities: Array.isArray(device.capabilities) ? device.capabilities : ['实时采样', '断点续传', '远程升级', '状态自检'],
    latestTelemetry: device.latestTelemetry || { boardTemp: 38.5, vbat: 3.92, cpuLoad: 27, freeHeap: 126 },
  }
  next.healthPercent = calcHealthPercent(next)
  return next
}

export const defaultDevices = [
  normalizeDevice({
    id: 201, nodeCode: 'TEA-A-EMB-01', pcbSerial: 'PCB-A01-2401', name: 'A区鲜叶生长监测节点 01',
    deviceRole: '采集节点', zone: 'A区（平地茶园）', deploymentPoint: '平地茶园 1 号垄中段',
    boardModel: 'TeaSense-LeafNode', boardRevision: 'R2.1', mcuModel: 'STM32F407', firmwareVersion: '2.3.4',
    protocol: 'MQTT over TCP', connectivity: 'LoRa -> 网关', powerMode: '太阳能 + 锂电池', sampleIntervalSec: 2,
    status: 'Online', rssi: -58, battery: 87, gatewayId: 'GW-CENTRAL-01', gatewayName: '园区边缘网关 01',
    ipAddress: '--', sensorSuite: ['空气温度', '空气湿度', '叶面温度', '光照', 'CO2'],
    latestTelemetry: { boardTemp: 36.8, vbat: 3.96, cpuLoad: 24, freeHeap: 132 },
  }),
  normalizeDevice({
    id: 202, nodeCode: 'TEA-B-EMB-02', pcbSerial: 'PCB-B02-2405', name: 'B区坡地环境监测节点 02',
    deviceRole: '采集节点', zone: 'B区（坡地茶园）', deploymentPoint: '坡地茶园东侧 2 号点位',
    boardModel: 'TeaSense-LeafNode', boardRevision: 'R2.0', mcuModel: 'ESP32-S3', firmwareVersion: '2.1.7',
    protocol: 'MQTT over TCP', connectivity: '4G 直连', powerMode: '锂电池 + 低功耗休眠', sampleIntervalSec: 5,
    status: 'Online', rssi: -72, battery: 62, sensorSuite: ['空气温度', '空气湿度', '雨量', '风速', '光照'],
    nextCalibrationAt: new Date(Date.now() + 2 * 86400000).toLocaleDateString(), calibrationDue: true,
    latestTelemetry: { boardTemp: 41.2, vbat: 3.72, cpuLoad: 31, freeHeap: 94 },
  }),
  normalizeDevice({
    id: 203, nodeCode: 'GW-CENTRAL-01', pcbSerial: 'PCB-GW-0101', name: '园区边缘网关 01',
    deviceRole: '边缘网关', zone: 'C区（加工车间）', deploymentPoint: '加工车间弱电柜',
    boardModel: 'TeaEdge-Gateway', boardRevision: 'R1.5', mcuModel: 'RK3568', firmwareVersion: '1.9.2',
    protocol: 'MQTT Bridge / HTTP Forward', connectivity: '以太网 + 4G 备链', powerMode: 'DC 12V',
    sampleIntervalSec: 2, status: 'Online', rssi: -35, battery: 100,
    sensorSuite: ['节点汇聚', '本地缓存', '时间同步'], capabilities: ['边缘缓存', '批量转发', '远程升级', '日志汇聚'],
    latestTelemetry: { boardTemp: 43.1, vbat: 12.1, cpuLoad: 36, freeHeap: 512 },
  }),
  normalizeDevice({
    id: 204, nodeCode: 'TEA-C-WS-01', pcbSerial: 'PCB-WS-0110', name: 'C区微型气象站 01',
    deviceRole: '微型气象站', zone: 'C区（加工车间）', deploymentPoint: '车间外侧气象桅杆',
    boardModel: 'TeaWeather-Micro', boardRevision: 'R1.2', mcuModel: 'STM32H743', firmwareVersion: '1.4.0',
    protocol: 'Modbus RTU', connectivity: 'RS485/Modbus', powerMode: 'AC 220V', sampleIntervalSec: 10,
    status: 'Maintenance', rssi: -91, battery: 100, sensorSuite: ['空气温度', '空气湿度', '风速', '雨量', '光照'],
    capabilities: ['定时采样', '本地缓存', '人工校准'], latestTelemetry: { boardTemp: 34.6, vbat: 5.1, cpuLoad: 12, freeHeap: 188 },
  }),
  normalizeDevice(buildFusionWorkstation()),
]

const ensureFusionWorkstation = (devices) => devices.some((item) => item.nodeCode === 'TMFUSION-WS-01')
  ? devices
  : [...devices, normalizeDevice(buildFusionWorkstation())]

export const readDevices = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const list = raw ? JSON.parse(raw) : defaultDevices
    const normalized = Array.isArray(list) ? list.map((item, index) => normalizeDevice(item, index)) : defaultDevices
    return ensureFusionWorkstation(normalized)
  } catch (error) {
    console.warn('Read devices failed:', error)
    return ensureFusionWorkstation(defaultDevices)
  }
}

export const writeDevices = (list) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ensureFusionWorkstation(list)))
  useMonitorStore().syncFromStorage()
}

export const readFusionResults = () => {
  try {
    const raw = localStorage.getItem(FUSION_RESULTS_KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch (error) {
    console.warn('Read fusion results failed:', error)
    return []
  }
}

export const writeFusionResults = (list) => {
  localStorage.setItem(FUSION_RESULTS_KEY, JSON.stringify(list))
}

export const upsertDevice = (deviceId, updater) => {
  const list = readDevices().map((item) =>
    item.id === deviceId ? normalizeDevice(updater(item)) : item
  )
  writeDevices(list)
  return list.find((item) => item.id === deviceId) || null
}

export const saveFusionResult = (deviceId, record) => {
  const rows = readFusionResults()
  rows.unshift({
    id: `fusion-${Date.now()}`,
    deviceId,
    sourceApp: 'TeaMonitorFusion',
    ...record,
  })
  writeFusionResults(rows.slice(0, 50))
}

export const deviceStorageKeys = { devices: STORAGE_KEY, fusionResults: FUSION_RESULTS_KEY }
