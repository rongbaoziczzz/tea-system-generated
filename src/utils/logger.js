import { ref } from 'vue'

const LOG_KEY = 'tea_system_logs'

export const logVersion = ref(0)

function bumpLogVersion() {
  logVersion.value += 1
}

export function getLogs() {
  try {
    const raw = localStorage.getItem(LOG_KEY)
    return raw ? JSON.parse(raw) : []
  } catch (error) {
    console.warn('读取系统日志失败:', error)
    return []
  }
}

export function addLog(module, action, result = '成功', detail = '') {
  const logs = getLogs()
  logs.unshift({
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    module,
    action,
    result,
    detail,
    time: new Date().toLocaleString(),
  })
  localStorage.setItem(LOG_KEY, JSON.stringify(logs.slice(0, 500)))
  bumpLogVersion()
}

export function clearLogs() {
  localStorage.removeItem(LOG_KEY)
  bumpLogVersion()
}

export function seedLogs() {
  if (getLogs().length > 0) return

  addLog('系统', '初始化系统', '成功', '创建默认演示数据')
  addLog('设备管理', '载入设备列表', '成功', '已从本地缓存读取设备数据')
}
