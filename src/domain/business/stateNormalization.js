import { createDefaultState } from './defaultState'

const PLAN_STATUS = ['待执行', '执行中', '已完成']
const PRIORITY_LEVELS = ['高', '中', '低']
const WORK_ORDER_STATUS = ['待派发', '处理中', '已完成']
const STRATEGY_STATUS = ['待评估', '执行中', '已采纳']

export function normalizePlanStatus(value) {
  const text = String(value || '')
  if (PLAN_STATUS.includes(text)) return text
  if (text.includes('完成')) return '已完成'
  if (text.includes('执行') || text.includes('进行')) return '执行中'
  return '待执行'
}

export function normalizePriority(value) {
  const text = String(value || '')
  if (PRIORITY_LEVELS.includes(text)) return text
  if (text.includes('高') || text.includes('急')) return '高'
  if (text.includes('低')) return '低'
  return '中'
}

export function normalizeWorkOrderStatus(value) {
  const text = String(value || '')
  if (WORK_ORDER_STATUS.includes(text)) return text
  if (text.includes('完成')) return '已完成'
  if (text.includes('处理') || text.includes('执行')) return '处理中'
  return '待派发'
}

export function normalizeStrategyStatus(value) {
  const text = String(value || '')
  if (STRATEGY_STATUS.includes(text)) return text
  if (text.includes('采纳')) return '已采纳'
  if (text.includes('执行') || text.includes('推进')) return '执行中'
  return '待评估'
}

export function normalizeProgress(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : fallback
}

function normalizeNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

export function normalizeBusinessState(raw, createId) {
  const base = createDefaultState(createId)
  const source = raw && typeof raw === 'object' ? raw : {}
  const next = {
    ...base,
    ...source,
  }

  next.plans = Array.isArray(source.plans)
    ? source.plans.map((item) => {
        const status = normalizePlanStatus(item.status)
        const defaultProgress =
          status === '已完成' ? 100 : status === '执行中' ? 55 : 0

        return {
          ...item,
          id: item.id || createId('plan'),
          status,
          priority: normalizePriority(item.priority),
          progress: normalizeProgress(item.progress, defaultProgress),
          resources: item.resources || '待补充',
          outputTarget: item.outputTarget || '待补充',
          acceptance: item.acceptance || '按作业规范验收',
          nextAction: item.nextAction || '根据执行结果决定是否派生成工单',
          linkedSegment: item.linkedSegment || '',
        }
      })
    : base.plans

  next.workOrders = Array.isArray(source.workOrders)
    ? source.workOrders.map((item) => ({
        ...item,
        id: item.id || createId('wo'),
        priority: normalizePriority(item.priority),
        status: normalizeWorkOrderStatus(item.status),
        sourcePlanId: item.sourcePlanId || '',
        zone: item.zone || '',
        linkedSegment: item.linkedSegment || '',
      }))
    : base.workOrders

  next.strategies = Array.isArray(source.strategies)
    ? source.strategies.map((item) => ({
        ...item,
        id: item.id || createId('strategy'),
        priority: normalizePriority(item.priority),
        status: normalizeStrategyStatus(item.status),
        direction: item.direction || '经营优化',
        target: item.target || '提升经营稳定性',
      }))
    : base.strategies

  next.bases = Array.isArray(source.bases)
    ? source.bases.map((item) => ({
        ...item,
        id: item.id || createId('base'),
        area: normalizeNumber(item.area),
      }))
    : base.bases

  next.utilizationStats = Array.isArray(source.utilizationStats)
    ? source.utilizationStats.map((item) => ({
        ...item,
        id: item.id || createId('util'),
      }))
    : base.utilizationStats

  next.utilizationProjects = Array.isArray(source.utilizationProjects)
    ? source.utilizationProjects.map((item) => ({
        ...item,
        id: item.id || createId('uproject'),
        progress: normalizeProgress(item.progress, 0),
      }))
    : base.utilizationProjects

  next.economicsSegments = Array.isArray(source.economicsSegments)
    ? source.economicsSegments.map((item) => ({
        ...item,
        id: item.id || createId('eco'),
        revenue: normalizeNumber(item.revenue),
        cost: normalizeNumber(item.cost),
      }))
    : base.economicsSegments

  next.knowledgeItems = Array.isArray(source.knowledgeItems)
    ? source.knowledgeItems.map((item) => ({
        ...item,
        id: item.id || createId('knowledge'),
      }))
    : base.knowledgeItems

  return next
}
