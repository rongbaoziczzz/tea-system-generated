import { describe, expect, it } from 'vitest'
import {
  normalizeBusinessState,
  normalizePlanStatus,
  normalizePriority,
  normalizeProgress,
  normalizeStrategyStatus,
  normalizeWorkOrderStatus,
} from '@/domain/business/stateNormalization'

const createSequentialId = () => {
  let sequence = 0
  return (prefix) => `${prefix}-${++sequence}`
}

describe('business state normalization', () => {
  it('maps legacy status and priority labels to supported values', () => {
    expect(normalizePlanStatus('已经完成')).toBe('已完成')
    expect(normalizePlanStatus('正在进行')).toBe('执行中')
    expect(normalizePlanStatus('未知')).toBe('待执行')
    expect(normalizeWorkOrderStatus('执行任务')).toBe('处理中')
    expect(normalizeWorkOrderStatus('完成')).toBe('已完成')
    expect(normalizeStrategyStatus('推进中')).toBe('执行中')
    expect(normalizeStrategyStatus('正式采纳')).toBe('已采纳')
    expect(normalizePriority('紧急')).toBe('高')
    expect(normalizePriority('低优先')).toBe('低')
    expect(normalizePriority('未知')).toBe('中')
  })

  it('limits progress to the supported range and keeps its fallback', () => {
    expect(normalizeProgress(-10)).toBe(0)
    expect(normalizeProgress(140)).toBe(100)
    expect(normalizeProgress('65')).toBe(65)
    expect(normalizeProgress('invalid', 35)).toBe(35)
  })

  it('normalizes identifiers, defaults and numeric fields without mutating input', () => {
    const raw = {
      plans: [{ name: '旧计划', status: '正在进行', priority: '紧急' }],
      workOrders: [],
      strategies: [],
      bases: [{ name: '试验地', area: '12.5' }],
      utilizationStats: [],
      utilizationProjects: [{ name: '项目', progress: 120 }],
      economicsSegments: [
        { name: '春茶', revenue: '42.8', cost: 'not-a-number' },
      ],
      knowledgeItems: [],
    }
    const snapshot = structuredClone(raw)

    const state = normalizeBusinessState(raw, createSequentialId())

    expect(raw).toEqual(snapshot)
    expect(state.plans[0]).toMatchObject({
      id: expect.stringMatching(/^plan-/),
      status: '执行中',
      priority: '高',
      progress: 55,
      resources: '待补充',
    })
    expect(state.bases[0].area).toBe(12.5)
    expect(state.utilizationProjects[0].progress).toBe(100)
    expect(state.economicsSegments[0]).toMatchObject({
      revenue: 42.8,
      cost: 0,
    })
  })

  it('restores missing collections from a fresh default state', () => {
    const first = normalizeBusinessState({}, createSequentialId())
    const second = normalizeBusinessState(null, createSequentialId())

    expect(first.plans.length).toBeGreaterThan(0)
    expect(first.workOrders.length).toBeGreaterThan(0)
    expect(first.plans).not.toBe(second.plans)
    expect(first.plans[0]).not.toBe(second.plans[0])
  })
})
