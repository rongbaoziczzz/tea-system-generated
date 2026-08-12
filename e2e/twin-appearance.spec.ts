import path from 'node:path'
import { expect, test } from '@playwright/test'

const plots = [
  ['A-01', 'A区 1 号地块', -7, -2, 66, 0.84, 88, true, 0.18],
  ['A-02', 'A区 2 号地块', -2.5, 1.5, 61, 0.79, 74, true, 0.16],
  ['B-01', 'B区 1 号地块', 2.5, -2, 54, 0.73, 62, true, 0.28],
  ['B-02', 'B区 2 号地块', 7, 1.2, 47, 0.68, 42, false, 0.42],
].map(([id, name, x, z, freshLeafIndex, leafColorIndex, healthScore, online, pestRisk]) => ({
  id,
  name,
  zone: String(id).startsWith('A') ? 'A区（平地茶园）' : 'B区（坡地茶园）',
  x,
  z,
  healthScore,
  pestRisk,
  growthStage: Number(freshLeafIndex) >= 60 ? '旺长期' : '恢复期',
  realtime: {
    online,
    temperature: 25,
    humidity: 76,
    soilMoisture: 60,
    battery: online ? 85 : 40,
    leafColorIndex,
    freshLeafIndex,
  },
  forecast: {
    next1d: Number(freshLeafIndex) + 2,
    next3d: Number(freshLeafIndex) + 6,
    next7d: Number(freshLeafIndex) + 10,
    riskLevel: online ? 'low' : 'high',
    confidence: 0.84,
    growthRate: 0.06,
    topFactors: [],
  },
  history: [Number(freshLeafIndex) - 3, Number(freshLeafIndex)],
}))

test('imported treatment model drives the digital twin scene', async ({ page }) => {
  test.setTimeout(180_000)
  const browserErrors: string[] = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text())
  })
  await page.addInitScript(() => {
    localStorage.setItem('tea_system_token', 'e2e-token')
    localStorage.setItem(
      'tea_system_user',
      JSON.stringify({ id: 1, username: 'admin', displayName: '管理员', role: 'admin' })
    )
    localStorage.setItem('tea_demo_mode', 'true')
    localStorage.removeItem('tea_twin_growth_model')
  })

  await page.route(/^http:\/\/127\.0\.0\.1:\d+\/api\//, (route) =>
    route.fulfill({ json: { data: null } })
  )
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { data: { id: 1, username: 'admin', displayName: '管理员', role: 'admin' } } })
  )
  await page.route('**/api/users**', (route) => route.fulfill({ json: { data: [] } }))
  await page.route('**/api/twin/**', (route) => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname.endsWith('/overview')) {
      return route.fulfill({
        json: {
          data: {
            parkName: '端到端测试茶园',
            updatedAt: '2026-08-03 20:00:00',
            summary: { plotCount: 4, onlineRate: 75, avgHealth: 67, avgPrediction3d: 63 },
          },
        },
      })
    }
    if (pathname.endsWith('/timeline')) {
      return route.fulfill({
        json: { data: [{ key: 'now', label: '当前' }, { key: '3d', label: '未来 3 天' }] },
      })
    }
    if (pathname.endsWith('/plots')) return route.fulfill({ json: { data: plots } })

    const plotId = decodeURIComponent(pathname.split('/').at(-1) || 'A-01')
    const plot = plots.find((item) => item.id === plotId) || plots[0]
    if (pathname.includes('/forecast/')) {
      return route.fulfill({
        json: {
          data: {
            plotId: plot.id,
            futureDays: 3,
            predictedFreshLeafMass: Number(plot.realtime.freshLeafIndex) + 6,
            predictedLeafDensity: Number(plot.realtime.freshLeafIndex) / 100,
            predictedLeafColor: plot.realtime.leafColorIndex,
            predictedCanopyWidth: 1.2 + Number(plot.realtime.freshLeafIndex) / 70,
            predictedCanopyHeight: 0.65 + Number(plot.realtime.freshLeafIndex) / 125,
            predictedStressIndex: plot.realtime.online ? 0.15 : 0.8,
            predictedDroop: plot.realtime.online ? 0.1 : 0.6,
            confidence: 0.84,
            riskLevel: plot.realtime.online ? 'low' : 'high',
            topFactors: [],
          },
        },
      })
    }
    return route.fulfill({ json: { data: plot } })
  })

  await page.goto('/digital-twin')
  await expect(page).toHaveURL(/\/digital-twin$/)
  await expect(page.getByText('茶园孪生场景')).toBeVisible()
  const fileChooserPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: '导入模型' }).click()
  const fileChooser = await fileChooserPromise
  await fileChooser.setFiles(path.resolve('public/examples/tea-growth-appearance-model.json'))
  await expect(page.getByText('appearance-demo-1.0.0').first()).toBeVisible({ timeout: 15_000 })
  await page.getByText('预测模式', { exact: true }).click()
  await expect(page.getByText('模型预测映射')).toBeVisible()

  const canvas = page.locator('.scene-canvas canvas')
  await expect(canvas).toHaveCount(1)
  await page.waitForTimeout(500)
  const canvasPng = await canvas.screenshot({
    path: 'test-results/twin-appearance-model-linked.png',
  })
  expect(canvasPng.byteLength).toBeGreaterThan(10_000)

  await page.setViewportSize({ width: 5400, height: 2700 })
  await page.waitForTimeout(300)
  const layoutMetrics = await page.evaluate(() => {
    const timeline = document.querySelector('.timeline-card')
    const chart = document.querySelector('.chart-card')
    const sceneColumn = document.querySelector('.twin-scene-column')
    const sideColumn = document.querySelector('.twin-side-column')
    const sideScroll = document.querySelector('.twin-side-scroll')
    return {
      lowerPanelGap:
        timeline && chart
          ? chart.getBoundingClientRect().top - timeline.getBoundingClientRect().bottom
          : 0,
      columnHeightSpread:
        sceneColumn && sideColumn
          ? Math.abs(
              sceneColumn.getBoundingClientRect().height - sideColumn.getBoundingClientRect().height
            )
          : 0,
      sideScrollHeightSpread:
        sideColumn && sideScroll
          ? Math.abs(
              sideColumn.getBoundingClientRect().height - sideScroll.getBoundingClientRect().height
            )
          : 0,
      sideOverflow: sideScroll ? getComputedStyle(sideScroll).overflowY : '',
    }
  })
  expect(layoutMetrics.lowerPanelGap, 'zoomed-out digital twin lower panel spacing').toBeLessThanOrEqual(20)
  expect(layoutMetrics.columnHeightSpread, 'digital twin columns stay equal height').toBeLessThanOrEqual(1)
  expect(layoutMetrics.sideScrollHeightSpread, 'digital twin side scroll fills its column').toBeLessThanOrEqual(1)
  expect(layoutMetrics.sideOverflow).toBe('auto')
  await page.screenshot({ path: 'test-results/audit-digital-twin-33-percent.png' })
  expect(browserErrors).toEqual([])
})
