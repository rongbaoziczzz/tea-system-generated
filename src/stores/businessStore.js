import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getBusinessState, saveBusinessState } from '@/api/business'
import { ROLE_ADMIN, ROLE_RESEARCHER } from '@/constants/roles'
import { addLog } from '@/utils/logger'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { createDefaultState } from '@/domain/business/defaultState'
import {
  normalizeBusinessState,
  normalizePlanStatus,
  normalizePriority,
  normalizeProgress,
  normalizeStrategyStatus,
  normalizeWorkOrderStatus,
} from '@/domain/business/stateNormalization'

const LEGACY_STORAGE_KEY = STORAGE_KEYS.BUSINESS_CENTER
const REMOTE_SAVE_DELAY_MS = 500

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (error) {
    console.warn(`读取 ${key} 失败:`, error)
    return fallback
  }
}

function readDemoMode() {
  return localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true'
}

function readCurrentUser() {
  return readJson(STORAGE_KEYS.AUTH_USER, null)
}

function getStorageKey(demoMode) {
  if (demoMode) return STORAGE_KEYS.BUSINESS_CENTER_DEMO
  const userId = readCurrentUser()?.id || 'anonymous'
  return `${STORAGE_KEYS.BUSINESS_CENTER_CACHE}:${userId}`
}

function readCachedState(demoMode) {
  const storageKey = getStorageKey(demoMode)
  const legacyState = readJson(LEGACY_STORAGE_KEY, null)
  const fallback = demoMode ? legacyState || createDefaults() : createDefaults()
  return readJson(storageKey, fallback)
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`
}

function createDefaults() {
  return createDefaultState(createId)
}

export const useBusinessStore = defineStore('business', () => {
  const activeDemoMode = ref(readDemoMode())
  const state = ref(
    normalizeBusinessState(readCachedState(activeDemoMode.value), createId)
  )
  const hydrated = ref(activeDemoMode.value)
  const syncError = ref('')
  const version = ref(null)
  const pendingRequests = ref(0)
  const sessionVersion = ref(0)
  const syncing = computed(() => pendingRequests.value > 0)
  const canEdit = computed(() => {
    sessionVersion.value
    if (activeDemoMode.value) return true
    const role = readCurrentUser()?.role
    return role === ROLE_ADMIN || role === ROLE_RESEARCHER
  })

  let mutationRevision = 0
  let remoteSaveTimer = null
  let remoteSavePromise = null
  let saveQueued = false
  let hydrationPromise = null
  let activeSessionIdentity = getSessionIdentity()

  function hasRemoteSession() {
    return Boolean(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN))
  }

  function getSessionIdentity() {
    const user = readCurrentUser()
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) || ''
    return `${user?.id || ''}:${token}`
  }

  function cacheState() {
    localStorage.setItem(
      getStorageKey(activeDemoMode.value),
      JSON.stringify(state.value)
    )
  }

  function setDirty(value) {
    const dirtyKey = `${STORAGE_KEYS.BUSINESS_CENTER_DIRTY}:${readCurrentUser()?.id || 'anonymous'}`
    if (value) {
      localStorage.setItem(dirtyKey, 'true')
    } else {
      localStorage.removeItem(dirtyKey)
    }
  }

  function isDirty() {
    const dirtyKey = `${STORAGE_KEYS.BUSINESS_CENTER_DIRTY}:${readCurrentUser()?.id || 'anonymous'}`
    return localStorage.getItem(dirtyKey) === 'true'
  }

  function describeSyncError(error) {
    if (error?.response?.status === 409) {
      return '业务数据已被其他用户更新，请刷新页面后再修改'
    }
    return (
      error?.response?.data?.message || error?.message || '业务数据同步失败'
    )
  }

  function scheduleRemoteSave() {
    if (activeDemoMode.value || !hasRemoteSession() || !canEdit.value) return
    if (remoteSaveTimer) clearTimeout(remoteSaveTimer)
    remoteSaveTimer = setTimeout(() => {
      remoteSaveTimer = null
      void flushRemoteSave()
    }, REMOTE_SAVE_DELAY_MS)
  }

  async function flushRemoteSave() {
    if (activeDemoMode.value || !hasRemoteSession() || !canEdit.value)
      return null
    if (remoteSavePromise) {
      saveQueued = true
      return remoteSavePromise
    }

    if (remoteSaveTimer) {
      clearTimeout(remoteSaveTimer)
      remoteSaveTimer = null
    }

    const revisionAtStart = mutationRevision
    const snapshot = JSON.parse(JSON.stringify(state.value))
    pendingRequests.value += 1
    remoteSavePromise = saveBusinessState(snapshot, version.value)

    try {
      const result = await remoteSavePromise
      version.value = Number(result?.version || version.value || 1)
      syncError.value = ''
      if (mutationRevision === revisionAtStart) {
        setDirty(false)
      } else {
        saveQueued = true
      }
      return result
    } catch (error) {
      syncError.value = describeSyncError(error)
      saveQueued = error?.response?.status === 409 ? false : saveQueued
      return null
    } finally {
      pendingRequests.value -= 1
      remoteSavePromise = null
      if (saveQueued) {
        saveQueued = false
        scheduleRemoteSave()
      }
    }
  }

  async function hydrate(options = {}) {
    sessionVersion.value += 1
    const nextDemoMode = options.demoMode ?? readDemoMode()
    const nextSessionIdentity = getSessionIdentity()
    if (nextSessionIdentity !== activeSessionIdentity) {
      activeSessionIdentity = nextSessionIdentity
      state.value = normalizeBusinessState(
        readCachedState(nextDemoMode),
        createId
      )
      mutationRevision += 1
      version.value = null
      syncError.value = ''
      setDirty(false)
    }

    if (nextDemoMode !== activeDemoMode.value) {
      activeDemoMode.value = nextDemoMode
      state.value = normalizeBusinessState(
        readCachedState(nextDemoMode),
        createId
      )
      mutationRevision += 1
      version.value = null
      syncError.value = ''
    }

    if (activeDemoMode.value) {
      hydrated.value = true
      cacheState()
      return state.value
    }

    if (!hasRemoteSession()) {
      hydrated.value = false
      return state.value
    }

    if (hydrationPromise && !options.force) return hydrationPromise

    const sessionIdentity = getSessionIdentity()
    const revisionAtStart = mutationRevision
    pendingRequests.value += 1
    hydrationPromise = getBusinessState()

    try {
      const result = await hydrationPromise
      if (sessionIdentity !== getSessionIdentity() || activeDemoMode.value)
        return state.value

      version.value = result ? Number(result.version || 1) : null
      const preserveLocalChanges =
        isDirty() || mutationRevision !== revisionAtStart
      if (result?.state && !preserveLocalChanges) {
        state.value = normalizeBusinessState(result.state, createId)
        cacheState()
      } else if ((!result || preserveLocalChanges) && canEdit.value) {
        setDirty(true)
        scheduleRemoteSave()
      }

      hydrated.value = true
      syncError.value = ''
      return state.value
    } catch (error) {
      if (sessionIdentity === getSessionIdentity()) {
        syncError.value = describeSyncError(error)
      }
      return state.value
    } finally {
      pendingRequests.value -= 1
      hydrationPromise = null
    }
  }

  function persist(action, detail) {
    mutationRevision += 1
    cacheState()
    if (!activeDemoMode.value) {
      setDirty(true)
      scheduleRemoteSave()
    }
    if (action) {
      addLog('业务中台', action, '业务模块', detail || '')
    }
  }

  const plans = computed(() => state.value.plans)
  const workOrders = computed(() => state.value.workOrders)
  const strategies = computed(() => state.value.strategies)
  const bases = computed(() => state.value.bases)
  const utilizationStats = computed(() => state.value.utilizationStats)
  const utilizationProjects = computed(() => state.value.utilizationProjects)
  const economicsSegments = computed(() => state.value.economicsSegments)
  const knowledgeItems = computed(() => state.value.knowledgeItems)

  function upsertById(collectionKey, payload, logAction) {
    if (!activeDemoMode.value && !canEdit.value) return null
    const list = state.value[collectionKey]
    const normalizedPayload = {
      ...payload,
      id: payload.id || createId(collectionKey),
    }
    const index = list.findIndex((item) => item.id === normalizedPayload.id)
    if (index >= 0) {
      list.splice(index, 1, { ...list[index], ...normalizedPayload })
    } else {
      list.unshift(normalizedPayload)
    }
    persist(logAction, payload.title || payload.name)
    return normalizedPayload
  }

  function removeById(collectionKey, id, logAction) {
    if (!activeDemoMode.value && !canEdit.value) return null
    const list = state.value[collectionKey]
    const index = list.findIndex((item) => item.id === id)
    if (index < 0) return
    const target = list[index]
    list.splice(index, 1)
    persist(logAction, target.title || target.name)
    return target
  }

  function savePlan(payload) {
    upsertById(
      'plans',
      {
        ...payload,
        status: normalizePlanStatus(payload.status),
        priority: normalizePriority(payload.priority),
        progress: normalizeProgress(payload.progress, 0),
      },
      payload.id ? '更新作业计划' : '新增作业计划'
    )
  }

  function removePlan(id) {
    removeById('plans', id, '删除作业计划')
  }

  function saveWorkOrder(payload) {
    upsertById(
      'workOrders',
      {
        ...payload,
        priority: normalizePriority(payload.priority),
        status: normalizeWorkOrderStatus(payload.status),
      },
      payload.id ? '更新工单' : '新增工单'
    )
  }

  function removeWorkOrder(id) {
    removeById('workOrders', id, '删除工单')
  }

  function createWorkOrderFromPlan(plan) {
    if (!activeDemoMode.value && !canEdit.value) return null
    const order = {
      id: createId('wo'),
      title: `${plan.name} 执行工单`,
      owner: plan.owner,
      priority: normalizePriority(
        plan.priority || (plan.status === '执行中' ? '高' : '中')
      ),
      status: '待派发',
      source: `作业计划：${plan.name}`,
      sourcePlanId: plan.id || '',
      zone: plan.zone || '',
      linkedSegment: plan.linkedSegment || '',
      dueDate: plan.deadline,
      detail: plan.detail || '',
    }
    state.value.workOrders.unshift(order)
    persist('计划派生成工单', order.title)
    return order
  }

  function createPlanFromBase(base, overrides = {}) {
    if (!activeDemoMode.value && !canEdit.value) return null
    const plan = {
      id: createId('plan'),
      name: `${base.name} 巡园与作业安排`,
      owner: base.manager || '待指派',
      deadline: overrides.deadline || `${new Date().getFullYear()}-04-27 17:00`,
      status: '待执行',
      type: '茶园巡查',
      zone: base.name,
      priority: '中',
      progress: 0,
      resources: overrides.resources || '巡园组 2 人',
      outputTarget: overrides.outputTarget || '形成地块巡查与作业建议',
      linkedSegment: overrides.linkedSegment || '',
      acceptance: overrides.acceptance || '完成地块状态记录与任务建议',
      detail: overrides.detail || base.task || '结合地块状态安排下一步作业。',
      nextAction: overrides.nextAction || '根据巡查结果决定是否派生成工单',
    }
    state.value.plans.unshift(plan)
    persist('基地生成作业计划', plan.name)
    return plan
  }

  function saveStrategy(payload) {
    upsertById(
      'strategies',
      {
        ...payload,
        priority: normalizePriority(payload.priority),
        status: normalizeStrategyStatus(payload.status),
      },
      payload.id ? '更新经营策略' : '新增经营策略'
    )
  }

  function removeStrategy(id) {
    removeById('strategies', id, '删除经营策略')
  }

  function saveBase(payload) {
    upsertById('bases', payload, payload.id ? '更新茶园基地' : '新增茶园基地')
  }

  function saveUtilizationProject(payload) {
    upsertById(
      'utilizationProjects',
      { ...payload, progress: normalizeProgress(payload.progress, 0) },
      payload.id ? '更新利用项目' : '新增利用项目'
    )
  }

  function removeUtilizationProject(id) {
    removeById('utilizationProjects', id, '删除利用项目')
  }

  function saveEconomicsSegment(payload) {
    upsertById(
      'economicsSegments',
      {
        ...payload,
        revenue: Number(payload.revenue || 0),
        cost: Number(payload.cost || 0),
      },
      payload.id ? '更新经营盘条目' : '新增经营盘条目'
    )
  }

  function removeEconomicsSegment(id) {
    removeById('economicsSegments', id, '删除经营盘条目')
  }

  function saveKnowledgeItem(payload) {
    upsertById(
      'knowledgeItems',
      payload,
      payload.id ? '更新知识条目' : '新增知识条目'
    )
  }

  function removeKnowledgeItem(id) {
    removeById('knowledgeItems', id, '删除知识条目')
  }

  return {
    syncing,
    syncError,
    hydrated,
    version,
    canEdit,
    plans,
    workOrders,
    strategies,
    bases,
    utilizationStats,
    utilizationProjects,
    economicsSegments,
    knowledgeItems,
    hydrate,
    flushRemoteSave,
    savePlan,
    removePlan,
    saveWorkOrder,
    removeWorkOrder,
    createWorkOrderFromPlan,
    createPlanFromBase,
    saveStrategy,
    removeStrategy,
    saveBase,
    saveUtilizationProject,
    removeUtilizationProject,
    saveEconomicsSegment,
    removeEconomicsSegment,
    saveKnowledgeItem,
    removeKnowledgeItem,
  }
})
