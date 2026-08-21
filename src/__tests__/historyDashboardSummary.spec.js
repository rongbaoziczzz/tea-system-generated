import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getHistoryDailySummary, queryHistoryPage } from '@/api/history'
import { useHistoryDashboardSummary } from '@/composables/useHistoryDashboardSummary'

vi.mock('@/api/history', () => ({
  getHistoryDailySummary: vi.fn(),
  queryHistoryPage: vi.fn(),
}))

describe('useHistoryDashboardSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    queryHistoryPage.mockImplementation(({ date }) =>
      Promise.resolve(date ? { records: [{ id: 2 }] } : { total: 3 })
    )
    getHistoryDailySummary.mockResolvedValue({ labels: ['08-01'], values: [3] })
  })

  it('loads the shared all, today and seven-day summaries', async () => {
    const summary = useHistoryDashboardSummary()
    const result = await summary.refresh()

    expect(result).toEqual({
      allData: { total: 3 },
      todayData: { records: [{ id: 2 }] },
      weekData: { labels: ['08-01'], values: [3] },
    })
    expect(queryHistoryPage).toHaveBeenCalledTimes(2)
    expect(getHistoryDailySummary).toHaveBeenCalledWith({ days: 7 })
    expect(summary.loading.value).toBe(false)
    expect(summary.error.value).toBe(null)
  })

  it('deduplicates overlapping refresh calls', async () => {
    const resolvers = []
    queryHistoryPage.mockImplementation(() => new Promise((resolve) => { resolvers.push(resolve) }))

    const summary = useHistoryDashboardSummary()
    const first = summary.refresh()
    const second = summary.refresh()

    expect(second).toBe(first)
    resolvers.forEach((resolve) => resolve({ total: 1, records: [] }))
    await Promise.all([first, second])
    expect(queryHistoryPage).toHaveBeenCalledTimes(2)
  })
})
