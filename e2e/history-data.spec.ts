import { expect, test } from '@playwright/test'

test('history opens with all stored records instead of an empty today filter', async ({ page }) => {
  let queryUrl = ''

  await page.addInitScript(() => {
    localStorage.setItem('tea_system_token', 'history-test-token')
    localStorage.setItem(
      'tea_system_user',
      JSON.stringify({ id: 1, username: 'admin', name: '系统管理员', role: 'admin' })
    )
  })
  await page.route(/^http:\/\/127\.0\.0\.1:\d+\/api\//, (route) =>
    route.fulfill({ json: { data: null } })
  )
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: { data: { id: 1, username: 'admin', name: '系统管理员', role: 'admin' } },
    })
  )
  await page.route('**/api/users**', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/history/weather-baseline', (route) =>
    route.fulfill({ json: { data: null } })
  )
  await page.route('**/api/history/nodes', (route) =>
    route.fulfill({ json: { data: [{ nodeCode: 'TEA-A-01', nodeName: '茶园A区1号监测点' }] } })
  )
  await page.route('**/api/history/query**', (route) => {
    queryUrl = route.request().url()
    return route.fulfill({
      json: {
        data: {
          total: 1,
          records: [
            {
              id: 1,
              nodeCode: 'TEA-A-01',
              nodeName: '茶园A区1号监测点',
              temp: 24.5,
              hum: 68,
              co2: 520,
              light: 4200,
              rain: 0,
              wind: 1.8,
              sourceDevice: 'sensor-01',
              isAnomaly: 0,
              recordedAt: '2026-08-03 08:54:58',
            },
          ],
        },
      },
    })
  })
  await page.route('**/api/history/timeline**', (route) =>
    route.fulfill({
      json: { data: [{ timeLabel: '08:54:58', temp: 24.5, hum: 68, co2: 520 }] },
    })
  )

  await page.goto('/history')

  await expect(page.getByText('2026-08-03 08:54:58').first()).toBeVisible()
  expect(new URL(queryUrl).searchParams.has('date')).toBe(false)
})

test('current monitoring snapshot can be submitted to history storage', async ({ page }) => {
  let collectPayload = null

  await page.addInitScript(() => {
    localStorage.setItem('tea_system_token', 'history-test-token')
    localStorage.setItem(
      'tea_system_user',
      JSON.stringify({ id: 1, username: 'admin', name: '系统管理员', role: 'admin' })
    )
  })
  await page.route(/^http:\/\/127\.0\.0\.1:\d+\/api\//, (route) =>
    route.fulfill({ json: { data: null } })
  )
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      json: { data: { id: 1, username: 'admin', name: '系统管理员', role: 'admin' } },
    })
  )
  await page.route('**/api/users**', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/history/weather-baseline', (route) =>
    route.fulfill({ json: { data: null } })
  )
  await page.route('**/api/history/nodes', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/history/query**', (route) =>
    route.fulfill({ json: { data: { total: 0, records: [] } } })
  )
  await page.route('**/api/history/timeline**', (route) =>
    route.fulfill({ json: { data: [] } })
  )
  await page.route('**/api/history/collect', async (route) => {
    collectPayload = route.request().postDataJSON()
    return route.fulfill({ json: { data: { source: 'current', count: 1, records: [] } } })
  })

  await page.goto('/history')
  await page.getByRole('button', { name: '立即采集入库' }).click()

  await expect(page.getByText('最近写入来源：当前监测快照')).toBeVisible()
  expect(collectPayload?.source).toBe('current')
  expect(collectPayload?.currentRecords).toHaveLength(1)
  expect(collectPayload?.currentRecords[0]).toEqual(
    expect.objectContaining({
      nodeCode: 'TEA-A-01',
      sourceDevice: 'monitor-dashboard-current',
    })
  )
})
