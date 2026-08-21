import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { addLog } from '@/utils/logger'
import { getWeatherBaseline, queryHistoryPage } from '@/api/history'
import {
  getCurrentAccount,
  getUserList,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateManagedUser,
  updateMyProfile,
} from '@/api/auth'
import {
  generateZhenjiangFittedRecord,
  getZhenjiangClimateSummary,
  setZhenjiangWeatherBaseline,
} from '@/utils/zhenjiangClimate'
import { ROLE_ADMIN, ROLE_VISITOR } from '@/constants/roles'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { getSensorAlarmMessages } from '../../shared/sensorRules'
import { remoteDeviceService } from '@/services/deviceRemoteService'

const USER_KEY = STORAGE_KEYS.AUTH_USER
const TOKEN_KEY = STORAGE_KEYS.AUTH_TOKEN
const THEME_KEY = STORAGE_KEYS.THEME
const DEMO_MODE_KEY = STORAGE_KEYS.DEMO_MODE
const AUTO_MONITOR_KEY = STORAGE_KEYS.AUTO_MONITOR

const HISTORY_KEY = STORAGE_KEYS.HISTORY
const LOGS_KEY = STORAGE_KEYS.LOGS
const DEVICES_KEY = STORAGE_KEYS.DEVICES

const AUTO_INTERVAL = 2000

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (error) {
    console.warn(`Read ${key} failed:`, error)
    return fallback
  }
}

const writeJson = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value))
}

const applyTheme = (theme) => {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.theme = theme
}

const pad2 = (value) => String(value).padStart(2, '0')

const formatDateTime = (date = new Date()) => {
  const y = date.getFullYear()
  const m = pad2(date.getMonth() + 1)
  const d = pad2(date.getDate())
  const hh = pad2(date.getHours())
  const mm = pad2(date.getMinutes())
  const ss = pad2(date.getSeconds())
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`
}

const formatTimeLabel = (dateInput) => {
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) return '--'
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const toOptionalNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const buildDefaultDevices = () => [
  {
    id: 201,
    nodeCode: 'TEA-A-EMB-01',
    pcbSerial: 'PCB-A01-2401',
    name: 'A区鲜叶生长监测节点 01',
    deviceRole: '采集节点',
    boardModel: 'TeaSense-LeafNode',
    firmwareVersion: '2.3.4',
    connectivity: 'LoRa -> 网关',
    sampleIntervalSec: 2,
    status: 'Online',
    gatewayName: '园区边缘网关 01',
    lat: 32.2055,
    lng: 119.5155,
  },
  {
    id: 202,
    nodeCode: 'TEA-B-EMB-02',
    pcbSerial: 'PCB-B02-2405',
    name: 'B区坡地环境监测节点 02',
    deviceRole: '采集节点',
    boardModel: 'TeaSense-LeafNode',
    firmwareVersion: '2.1.7',
    connectivity: '4G 直连',
    sampleIntervalSec: 5,
    status: 'Online',
    lat: 32.2035,
    lng: 119.5175,
  },
  {
    id: 203,
    nodeCode: 'GW-CENTRAL-01',
    pcbSerial: 'PCB-GW-0101',
    name: '园区边缘网关 01',
    deviceRole: '边缘网关',
    boardModel: 'TeaEdge-Gateway',
    firmwareVersion: '1.9.2',
    connectivity: '以太网 + 4G 备链',
    sampleIntervalSec: 2,
    status: 'Online',
    lat: 32.2042,
    lng: 119.5181,
  },
]

const createNextRecord = (prev = {}) => {
  const currentDate = new Date()
  const next = generateZhenjiangFittedRecord(currentDate, prev)

  return {
    time: next.time || formatDateTime(currentDate),
    timestamp: next.timestamp || currentDate.toISOString(),
    temp: toNumber(next.temp, 0),
    hum: toNumber(next.hum, 0),
    co2: toNumber(next.co2, 0),
    o2: toNumber(next.o2, 20.8),
    light: toNumber(next.light, 0),
    rain: toNumber(next.rain, 0),
    wind: toNumber(next.wind, 0),
  }
}

const buildSeedHistory = () => {
  const list = []
  let prev = {}
  const now = Date.now()

  Array.from({ length: 12 }, (_, index) => index).forEach((index) => {
    const sampleDate = new Date(now - (11 - index) * AUTO_INTERVAL)
    const fitted = generateZhenjiangFittedRecord(sampleDate, prev)
    const next = {
      time: fitted.time || formatDateTime(sampleDate),
      timestamp: fitted.timestamp || sampleDate.toISOString(),
      temp: toNumber(fitted.temp, 0),
      hum: toNumber(fitted.hum, 0),
      co2: toNumber(fitted.co2, 0),
      o2: toNumber(fitted.o2, 20.8),
      light: toNumber(fitted.light, 0),
      rain: toNumber(fitted.rain, 0),
      wind: toNumber(fitted.wind, 0),
    }
    list.push(next)
    prev = next
  })

  return list
}

const buildHistoryState = (records) => {
  const list = Array.isArray(records) ? records.slice(-12) : []
  return {
    times: list.map((item) =>
      formatTimeLabel(item.time || item.timestamp || item.date || item.datetime || item.createdAt || item.updatedAt)
    ),
    temp: list.map((item) => toNumber(item.temp ?? item.temperature, 0)),
    hum: list.map((item) => toNumber(item.hum ?? item.humidity, 0)),
    co2: list.map((item) => toNumber(item.co2, 0)),
    o2: list.map((item) => toOptionalNumber(item.o2)),
    light: list.map((item) => toNumber(item.light ?? item.illumination ?? item.lux, 0)),
    soil: list.map((item) => toOptionalNumber(item.soil ?? item.soilHumidity ?? item.soil_moisture)),
    rain: list.map((item) => toNumber(item.rain ?? item.rainfall, 0)),
    wind: list.map((item) => toNumber(item.wind ?? item.windSpeed, 0)),
  }
}

const buildSensorTable = (latest) => {
  if (!latest) {
    return [
      { name: '冠层温度', value: '--', unit: '°C', status: 'normal' },
      { name: '冠层湿度', value: '--', unit: '%', status: 'normal' },
      { name: '冠层 CO2', value: '--', unit: 'ppm', status: 'normal' },
      { name: '冠层氧气', value: '--', unit: '%', status: 'normal' },
      { name: '冠层光照', value: '--', unit: 'Lux', status: 'normal' },
      { name: '根区土壤湿度', value: '--', unit: '%', status: 'normal' },
      { name: '冠层雨量', value: '--', unit: 'mm', status: 'normal' },
      { name: '冠层风速', value: '--', unit: 'm/s', status: 'normal' },
    ]
  }

  const temp = toNumber(latest.temp ?? latest.temperature, 0)
  const hum = toNumber(latest.hum ?? latest.humidity, 0)
  const co2 = toNumber(latest.co2, 0)
  const o2 = toOptionalNumber(latest.o2)
  const light = toNumber(latest.light ?? latest.illumination ?? latest.lux, 0)
  const soil = toOptionalNumber(latest.soil ?? latest.soilHumidity ?? latest.soil_moisture)
  const rain = toNumber(latest.rain ?? latest.rainfall, 0)
  const wind = toNumber(latest.wind ?? latest.windSpeed, 0)

  return [
    { name: '冠层温度', value: temp.toFixed(1), unit: '°C', status: temp > 35 || temp < 5 ? 'warning' : 'normal' },
    { name: '冠层湿度', value: hum.toFixed(1), unit: '%', status: hum > 90 || hum < 30 ? 'warning' : 'normal' },
    { name: '冠层 CO2', value: co2.toFixed(0), unit: 'ppm', status: co2 > 1500 ? 'warning' : 'normal' },
    { name: '冠层氧气', value: o2 === null ? '--' : o2.toFixed(1), unit: '%', status: o2 !== null && o2 < 19 ? 'warning' : 'normal' },
    { name: '冠层光照', value: light.toFixed(0), unit: 'Lux', status: light > 8000 ? 'warning' : 'normal' },
    { name: '根区土壤湿度', value: soil === null ? '--' : soil.toFixed(1), unit: '%', status: soil !== null && (soil < 35 || soil > 80) ? 'warning' : 'normal' },
    { name: '冠层雨量', value: rain.toFixed(1), unit: 'mm', status: rain > 20 ? 'warning' : 'normal' },
    { name: '冠层风速', value: wind.toFixed(1), unit: 'm/s', status: wind > 8 ? 'warning' : 'normal' },
  ]
}

const buildAlarmLogs = (logs) => {
  if (!Array.isArray(logs)) return []

  return logs
    .filter((item) => {
      const statusText = String(item?.status ?? item?.result ?? '')
      const detailText = String(item?.detail ?? item?.msg ?? '')
      return (
        statusText === '告警' ||
        statusText === '失败' ||
        detailText.includes('异常') ||
        detailText.includes('告警') ||
        detailText.includes('超出')
      )
    })
    .slice(-20)
    .reverse()
    .map((item) => ({
      time: item.time || '--:--:--',
      msg: item.msg || item.detail || '检测到异常告警',
    }))
}

const buildServerAlarmLogs = (records) => {
  if (!Array.isArray(records)) return []

  return records
    .filter((item) => Boolean(item?.isAnomaly))
    .slice(-20)
    .reverse()
    .map((item) => ({
      time: item.recordedAt || '--:--:--',
      msg: `监测节点 ${item.nodeCode || '--'} 检测到异常环境数据`,
    }))
}

const buildDeviceSummary = (devices) => {
  if (!Array.isArray(devices)) return []
  return devices.map((item, index) => ({
    id: item.id ?? index + 1,
    name: item.name ?? `设备 ${index + 1}`,
    online: String(item.status ?? '').toLowerCase() === 'online',
    status: String(item.status ?? '').toLowerCase(),
    nodeCode: item.nodeCode || '',
    deviceRole: item.deviceRole || item.type || '采集节点',
    boardModel: item.boardModel || '',
    firmwareVersion: item.firmwareVersion || item.version || '',
    connectivity: item.connectivity || '',
  }))
}

const createAlarmEntries = (record) => {
  return getSensorAlarmMessages(record)
}

const maybeUpdateDevices = (devices) => {
  if (!Array.isArray(devices)) return buildDefaultDevices()
  return devices.map((device) => {
    if (Math.random() >= 0.08) return device
    return {
      ...device,
      status: String(device.status).toLowerCase() === 'online' ? 'Offline' : 'Online',
    }
  })
}

const ensureMonitorStorage = () => {
  const history = readJson(HISTORY_KEY, null)
  if (!Array.isArray(history) || history.length === 0) {
    writeJson(HISTORY_KEY, buildSeedHistory())
  }

  const logs = readJson(LOGS_KEY, null)
  if (!Array.isArray(logs)) {
    writeJson(LOGS_KEY, [])
  }

  const devices = readJson(DEVICES_KEY, null)
  if (!Array.isArray(devices) || devices.length === 0) {
    writeJson(DEVICES_KEY, buildDefaultDevices())
  }
}

const clearMonitorStorage = () => {
    localStorage.removeItem(HISTORY_KEY)
  localStorage.removeItem(LOGS_KEY)
  localStorage.removeItem(DEVICES_KEY)
  ensureMonitorStorage()
}

export const useMonitorStore = defineStore('monitor', () => {
  const authToken = ref(localStorage.getItem(TOKEN_KEY) || '')
  const currentUser = ref(readJson(USER_KEY, null))
  const users = ref([])
  const theme = ref(localStorage.getItem(THEME_KEY) || 'light')
  const demoMode = ref(localStorage.getItem(DEMO_MODE_KEY) === 'true')
  const isAutoMonitor = ref(localStorage.getItem(AUTO_MONITOR_KEY) === 'true')
  const chartMetric = ref('temp')
  const isSimulating = ref(false)
  const weatherBaseline = ref(null)
  const historyData = ref({ times: [], temp: [], hum: [], co2: [], o2: [], light: [], soil: [], rain: [], wind: [] })
  const sensorTableData = ref([])
  const alarmLogs = ref([])
  const deviceSummary = ref([])
  const isAuthReady = ref(false)

  const currentClimate = getZhenjiangClimateSummary(new Date())
  const simParams = ref({
    temp: currentClimate.tempMean,
    light: Math.round(currentClimate.sunHours * 4200),
    hum: currentClimate.humidity,
  })

  const isLogin = computed(() => Boolean(currentUser.value && authToken.value))
  const isAdmin = computed(() => currentUser.value?.role === ROLE_ADMIN)
  const isVisitor = computed(() => currentUser.value?.role === ROLE_VISITOR)

  let autoTimer = null
  let serverSyncPromise = null

  const persistSession = (user, token = authToken.value) => {
    currentUser.value = user || null
    authToken.value = token || ''
    if (currentUser.value) {
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser.value))
    } else {
      localStorage.removeItem(USER_KEY)
    }

    if (authToken.value) {
      localStorage.setItem(TOKEN_KEY, authToken.value)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  }

  const clearSession = () => {
    users.value = []
    persistSession(null, '')
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('tea-auth-expired', clearSession)
  }

  const applyClimateSummary = (summary) => {
    if (!summary) return
    simParams.value = {
      temp: summary.tempMean,
      light: Math.round(summary.sunHours * 4200),
      hum: summary.humidity,
    }
  }

  const login = async (username, password) => {
    const data = await loginAccount({ username, password })
    persistSession(data.user, data.token)
    addLog('用户中心', '用户登录', '成功', `${data.user.username} 已登录`)

    if (data.user.role === ROLE_ADMIN) {
      await loadUsers()
    } else {
      users.value = []
    }

    return data.user
  }

  const logout = async () => {
    try {
      if (authToken.value) {
        await logoutAccount()
      }
    } catch (error) {
      console.warn('Logout request failed:', error?.message || error)
    } finally {
      addLog('用户中心', '用户退出', '成功', currentUser.value?.username || '')
      clearSession()
    }
  }

  const register = async (payload) => {
    return registerAccount(payload)
  }

  const restoreSession = async () => {
    if (!authToken.value) {
      isAuthReady.value = true
      return null
    }

    try {
      const me = await getCurrentAccount()
      persistSession(me, authToken.value)
      if (me.role === ROLE_ADMIN) {
        await loadUsers()
      }
      return me
    } catch {
      clearSession()
      return null
    } finally {
      isAuthReady.value = true
    }
  }

  const updateProfile = async (payload) => {
    const nextUser = await updateMyProfile({
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
    })

    persistSession(nextUser, authToken.value)
    addLog('用户中心', '更新资料', '成功', nextUser.username)
    return nextUser
  }

  const loadUsers = async () => {
    if (!isAdmin.value) {
      users.value = []
      return []
    }

    const data = await getUserList()
    users.value = Array.isArray(data) ? data : []
    return users.value
  }

  const updateUser = async (id, payload) => {
    const nextUser = await updateManagedUser(id, payload)
    users.value = users.value.map((item) => (item.id === nextUser.id ? nextUser : item))
    if (currentUser.value?.id === nextUser.id) {
      persistSession(nextUser, authToken.value)
    }
    return nextUser
  }

  const toggleTheme = () => {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
    localStorage.setItem(THEME_KEY, theme.value)
    applyTheme(theme.value)
  }

  const setDemoMode = (nextValue) => {
    demoMode.value = Boolean(nextValue)
    localStorage.setItem(DEMO_MODE_KEY, String(demoMode.value))
    if (demoMode.value) {
      syncFromStorage()
    } else {
      stopAutoMonitor()
      isAutoMonitor.value = false
      localStorage.setItem(AUTO_MONITOR_KEY, 'false')
      void syncFromServer()
    }
    addLog('系统设置', '切换演示模式', '成功', demoMode.value ? '已开启演示模式' : '已关闭演示模式')
  }

  const syncFromServer = async () => {
    if (demoMode.value) {
      syncFromStorage()
      return
    }
    if (serverSyncPromise) return serverSyncPromise

    serverSyncPromise = (async () => {
      const [historyResult, devices] = await Promise.all([
        queryHistoryPage({ page: 1, pageSize: 200 }),
        remoteDeviceService.getList(),
      ])
      const records = Array.isArray(historyResult?.records)
        ? historyResult.records.slice().reverse()
        : []

      historyData.value = buildHistoryState(records)
      sensorTableData.value = buildSensorTable(records[records.length - 1] || null)
      alarmLogs.value = buildServerAlarmLogs(records)
      deviceSummary.value = buildDeviceSummary(devices)
      return { records, devices }
    })()

    try {
      return await serverSyncPromise
    } finally {
      serverSyncPromise = null
    }
  }

  const syncFromStorage = () => {
    if (!demoMode.value) return syncFromServer()

    ensureMonitorStorage()
    const history = readJson(HISTORY_KEY, [])
    const logs = readJson(LOGS_KEY, [])
    const devices = readJson(DEVICES_KEY, [])

    historyData.value = buildHistoryState(history)
    sensorTableData.value = buildSensorTable(history[history.length - 1] || null)
    alarmLogs.value = buildAlarmLogs(logs)
    deviceSummary.value = buildDeviceSummary(devices)
  }

  const refreshData = (source = '手动采集') => {
    if (!demoMode.value) return syncFromServer()

    ensureMonitorStorage()

    const history = readJson(HISTORY_KEY, [])
    const logs = readJson(LOGS_KEY, [])
    const devices = readJson(DEVICES_KEY, [])
    const prev = history[history.length - 1] || {}
    const nextRecord = createNextRecord(prev)
    const nextHistory = [...history, nextRecord].slice(-200)

    writeJson(HISTORY_KEY, nextHistory)
    writeJson(DEVICES_KEY, maybeUpdateDevices(devices))

    const nextLogs = [...logs]
    createAlarmEntries(nextRecord).forEach((msg) => {
      nextLogs.push({
        time: formatDateTime().split(' ')[1],
        module: '环境监测',
        status: '告警',
        msg,
        detail: msg,
      })
    })
    writeJson(LOGS_KEY, nextLogs.slice(-100))

    syncFromStorage()
    addLog('监测中心', source, '成功', `新增采样记录 ${nextRecord.time}`)
  }

  const stopAutoMonitor = () => {
    if (autoTimer) {
      clearInterval(autoTimer)
      autoTimer = null
    }
  }

  const startAutoMonitor = () => {
    stopAutoMonitor()
    if (!demoMode.value) {
      isAutoMonitor.value = false
      localStorage.setItem(AUTO_MONITOR_KEY, 'false')
      void syncFromServer()
      return
    }
    refreshData('自动实时监测')
    autoTimer = setInterval(() => {
      refreshData('自动实时监测')
    }, AUTO_INTERVAL)
  }

  const toggleAutoMonitor = (forceValue) => {
    const nextValue = typeof forceValue === 'boolean' ? forceValue : !isAutoMonitor.value
    isAutoMonitor.value = nextValue
    localStorage.setItem(AUTO_MONITOR_KEY, String(nextValue))

    if (nextValue && demoMode.value) {
      startAutoMonitor()
    } else {
      stopAutoMonitor()
      if (!demoMode.value) {
        isAutoMonitor.value = false
        localStorage.setItem(AUTO_MONITOR_KEY, 'false')
      }
    }
  }

  const refreshWeatherDrivenBaseline = async () => {
    try {
      const baseline = await getWeatherBaseline()
      weatherBaseline.value = baseline || null
      setZhenjiangWeatherBaseline(baseline || null)
      applyClimateSummary(getZhenjiangClimateSummary(new Date(), baseline || null))
    } catch (error) {
      console.warn('Weather baseline fetch failed, fallback to monthly climate:', error?.message || error)
      weatherBaseline.value = null
      setZhenjiangWeatherBaseline(null)
      applyClimateSummary(getZhenjiangClimateSummary(new Date()))
    }
  }

  const resetMonitorStorage = () => {
    if (!demoMode.value) {
      void syncFromServer()
      return
    }
    stopAutoMonitor()
    clearMonitorStorage()
    syncFromStorage()
    if (isAutoMonitor.value) {
      startAutoMonitor()
    }
    addLog('系统设置', '重置监测数据', '成功', '已重建本地监测历史、告警与设备列表')
  }

  applyTheme(theme.value)
  void (async () => {
    await Promise.all([refreshWeatherDrivenBaseline(), restoreSession()])
    if (demoMode.value) {
      ensureMonitorStorage()
      syncFromStorage()
    } else {
      await syncFromServer()
    }

    if (isAutoMonitor.value) {
      startAutoMonitor()
    }
  })()

  return {
    authToken,
    currentUser,
    isLogin,
    isAdmin,
    isVisitor,
    isAuthReady,
    users,
    theme,
    demoMode,
    login,
    logout,
    register,
    restoreSession,
    updateProfile,
    loadUsers,
    updateUser,
    toggleTheme,
    setDemoMode,
    isAutoMonitor,
    chartMetric,
    isSimulating,
    simParams,
    historyData,
    sensorTableData,
    alarmLogs,
    deviceSummary,
    weatherBaseline,
    syncFromServer,
    syncFromStorage,
    refreshData,
    refreshWeatherDrivenBaseline,
    resetMonitorStorage,
    toggleAutoMonitor,
    startAutoMonitor,
    stopAutoMonitor,
  }
})
