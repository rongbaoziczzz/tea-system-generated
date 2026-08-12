import { ref } from 'vue'
import { getHistoryDailySummary, queryHistoryPage } from '@/api/history'

export const useHistoryDashboardSummary = () => {
  const loading = ref(false)
  const error = ref(null)

  const refresh = async () => {
    if (loading.value) return null

    loading.value = true
    error.value = null

    try {
      const today = new Date()
      const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
        .map((value, index) => (index === 0 ? String(value) : String(value).padStart(2, '0')))
        .join('-')

      const [allData, todayData, weekData] = await Promise.all([
        queryHistoryPage({ page: 1, pageSize: 1 }),
        queryHistoryPage({ date, page: 1, pageSize: 5000 }),
        getHistoryDailySummary({ days: 7 }),
      ])

      return { allData, todayData, weekData }
    } catch (requestError) {
      error.value = requestError
      throw requestError
    } finally {
      loading.value = false
    }
  }

  return { loading, error, refresh }
}
