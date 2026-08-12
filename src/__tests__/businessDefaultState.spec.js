import { describe, expect, it } from 'vitest'
import { createDefaultState } from '@/domain/business/defaultState'

const createSequentialId = () => {
  let sequence = 0
  return (prefix) => `${prefix}-${++sequence}`
}

describe('business default state', () => {
  it('creates all persisted business collections with generated identifiers', () => {
    const state = createDefaultState(createSequentialId())

    expect(Object.keys(state)).toEqual([
      'plans',
      'workOrders',
      'strategies',
      'bases',
      'utilizationStats',
      'utilizationProjects',
      'economicsSegments',
      'knowledgeItems',
    ])

    const records = [
      ...state.plans,
      ...state.workOrders,
      ...state.strategies,
      ...state.bases,
      ...state.utilizationProjects,
      ...state.economicsSegments,
      ...state.knowledgeItems,
    ]

    expect(records.length).toBeGreaterThan(0)
    expect(
      records.every((item) => typeof item.id === 'string' && item.id.length > 0)
    ).toBe(true)
    expect(new Set(records.map((item) => item.id)).size).toBe(records.length)
  })

  it('returns fresh mutable collections for each store session', () => {
    const first = createDefaultState(createSequentialId())
    const second = createDefaultState(createSequentialId())

    expect(first).not.toBe(second)
    expect(first.plans).not.toBe(second.plans)
    expect(first.plans[0]).not.toBe(second.plans[0])

    first.plans[0].progress = 0
    expect(second.plans[0].progress).not.toBe(0)
  })
})
