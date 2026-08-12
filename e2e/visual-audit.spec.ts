import { expect, test } from '@playwright/test'

const desktopRoutes = [
  ['home', '/home'],
  ['data-screen', '/data-screen'],
  ['device', '/device'],
  ['digital-twin', '/digital-twin'],
  ['traceability', '/traceability'],
  ['economics', '/economics'],
  ['history', '/history'],
  ['knowledge', '/knowledge'],
  ['plan', '/plan'],
  ['profile', '/profile'],
  ['settings', '/settings'],
  ['strategy', '/strategy'],
  ['system-log', '/system-log'],
  ['tea-base', '/tea-base'],
  ['tea-utilization', '/tea-utilization'],
  ['user', '/user'],
  ['work-order', '/work-order'],
]

const mobileRoutes = desktopRoutes

async function findClippedText(page) {
  return page.evaluate(() => {
    const selectors = [
      'button',
      '[role="button"]',
      '.el-tag',
      '.el-statistic__head',
      '.el-statistic__content',
      '.el-form-item__label',
      '.el-table__header-wrapper th .cell',
      '.el-card__header',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
    ]
    const ignoredContainers = [
      '.el-table__body-wrapper',
      '.el-scrollbar__wrap',
      '.el-select-dropdown',
      '.el-dropdown-menu',
    ].join(',')

    return [...document.querySelectorAll(selectors.join(','))]
      .filter((element) => {
        const text = element.textContent?.trim()
        if (!text || element.closest(ignoredContainers)) return false

        const rect = element.getBoundingClientRect()
        if (rect.width <= 1 || rect.height <= 1) return false

        const style = getComputedStyle(element)
        if (style.visibility === 'hidden' || style.display === 'none') return false
        if (style.textOverflow === 'ellipsis') return false
        if (['auto', 'scroll'].includes(style.overflowX)) return false
        if (['auto', 'scroll'].includes(style.overflowY)) return false

        const clipsX = ['hidden', 'clip'].includes(style.overflowX)
        const clipsY = ['hidden', 'clip'].includes(style.overflowY)
        return (
          (clipsX && element.scrollWidth > element.clientWidth + 1) ||
          (clipsY && element.scrollHeight > element.clientHeight + 1)
        )
      })
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        className: element.className?.toString().slice(0, 120) || '',
        text: element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 80) || '',
        client: `${element.clientWidth}x${element.clientHeight}`,
        scroll: `${element.scrollWidth}x${element.scrollHeight}`,
      }))
  })
}

async function findChartEdgeCollisions(page) {
  return page.evaluate(() => {
    return [...document.querySelectorAll('[_echarts_instance_]')].flatMap((host, hostIndex) => {
      const hostRect = host.getBoundingClientRect()
      if (hostRect.width <= 1 || hostRect.height <= 1) return []

      return [...host.querySelectorAll('canvas')].flatMap((canvas, canvasIndex) => {
        const context = canvas.getContext('2d')
        if (!context || canvas.width <= 1 || canvas.height <= 1) return []

        try {
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
          const margin = Math.max(2, Math.ceil(window.devicePixelRatio * 2))
          const edgeCounts = { left: 0, right: 0, top: 0, bottom: 0 }

          for (let y = 0; y < canvas.height; y += 1) {
            for (let x = 0; x < margin; x += 1) {
              if (pixels[(y * canvas.width + x) * 4 + 3] > 0) edgeCounts.left += 1
              if (pixels[(y * canvas.width + canvas.width - 1 - x) * 4 + 3] > 0) {
                edgeCounts.right += 1
              }
            }
          }

          for (let x = 0; x < canvas.width; x += 1) {
            for (let y = 0; y < margin; y += 1) {
              if (pixels[(y * canvas.width + x) * 4 + 3] > 0) edgeCounts.top += 1
              if (pixels[((canvas.height - 1 - y) * canvas.width + x) * 4 + 3] > 0) {
                edgeCounts.bottom += 1
              }
            }
          }

          return Object.entries(edgeCounts)
            .filter(([, count]) => count > 12)
            .map(([edge, count]) => ({
              host: host.className?.toString().slice(0, 120) || `chart-${hostIndex}`,
              canvas: canvasIndex,
              edge,
              pixels: count,
            }))
        } catch {
          return []
        }
      })
    })
  })
}

async function prepareSession(page) {
  await page.addInitScript(() => {
    localStorage.setItem('tea_system_token', 'visual-audit-token')
    localStorage.setItem(
      'tea_system_user',
      JSON.stringify({ id: 1, username: 'admin', name: '系统管理员', role: 'admin' })
    )
    localStorage.setItem('tea_demo_mode', 'true')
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
}

test('primary pages stay within desktop and mobile viewports', async ({ page }) => {
  test.setTimeout(180_000)
  await prepareSession(page)

  await page.setViewportSize({ width: 1440, height: 900 })
  for (const [name, route] of desktopRoutes) {
    await page.goto(route)
    await page.waitForTimeout(name === 'digital-twin' ? 1200 : name === 'device' ? 900 : 350)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${name} desktop horizontal overflow`).toBeLessThanOrEqual(1)
    const clippedText = await findClippedText(page)
    expect(clippedText, `${name} desktop clipped text`).toEqual([])
    const chartEdgeCollisions = await findChartEdgeCollisions(page)
    expect(chartEdgeCollisions, `${name} desktop chart edge collision`).toEqual([])

    if (name === 'digital-twin') {
      const sceneBottomGap = await page.evaluate(() => {
        const card = document.querySelector('.scene-card')
        const canvas = document.querySelector('.scene-canvas')
        if (!card || !canvas) return 0
        return card.getBoundingClientRect().bottom - canvas.getBoundingClientRect().bottom
      })
      expect(sceneBottomGap, 'digital twin scene card bottom whitespace').toBeLessThanOrEqual(40)
    }

    if (name === 'traceability') {
      const metricHeightSpread = await page.evaluate(() => {
        const heights = [...document.querySelectorAll('.metric-card')].map(
          (item) => item.getBoundingClientRect().height
        )
        return heights.length ? Math.max(...heights) - Math.min(...heights) : 0
      })
      expect(metricHeightSpread, 'traceability metric cards stay aligned').toBeLessThanOrEqual(1)
    }

    const equalCardRowSpreads = await page.evaluate(() =>
      [...document.querySelectorAll('.equal-card-row')].flatMap((row) => {
        const groups = new Map()
        const cards = [...row.children]
          .map((column) => column.querySelector(':scope > .el-card'))
          .filter(Boolean)

        cards.forEach((card) => {
          const top = Math.round(card.getBoundingClientRect().top)
          const group = groups.get(top) || []
          group.push(card.getBoundingClientRect().height)
          groups.set(top, group)
        })

        return [...groups.values()]
          .filter((heights) => heights.length > 1)
          .map((heights) => Math.max(...heights) - Math.min(...heights))
      })
    )
    expect(
      Math.max(0, ...equalCardRowSpreads),
      `${name} desktop equal-card rows stay aligned`
    ).toBeLessThanOrEqual(1)

    await page.screenshot({ path: `test-results/audit-${name}-desktop.png` })
  }

  await page.setViewportSize({ width: 390, height: 844 })
  for (const [name, route] of mobileRoutes) {
    await page.goto(route)
    await page.waitForTimeout(name === 'digital-twin' ? 1200 : name === 'device' ? 900 : 350)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `${name} mobile horizontal overflow`).toBeLessThanOrEqual(1)
    const clippedText = await findClippedText(page)
    expect(clippedText, `${name} mobile clipped text`).toEqual([])
    const chartEdgeCollisions = await findChartEdgeCollisions(page)
    expect(chartEdgeCollisions, `${name} mobile chart edge collision`).toEqual([])
    const equalCardRowSpreads = await page.evaluate(() =>
      [...document.querySelectorAll('.equal-card-row')].flatMap((row) => {
        const groups = new Map()
        const cards = [...row.children]
          .map((column) => column.querySelector(':scope > .el-card'))
          .filter(Boolean)

        cards.forEach((card) => {
          const top = Math.round(card.getBoundingClientRect().top)
          const group = groups.get(top) || []
          group.push(card.getBoundingClientRect().height)
          groups.set(top, group)
        })

        return [...groups.values()]
          .filter((heights) => heights.length > 1)
          .map((heights) => Math.max(...heights) - Math.min(...heights))
      })
    )
    expect(
      Math.max(0, ...equalCardRowSpreads),
      `${name} mobile equal-card rows stay aligned`
    ).toBeLessThanOrEqual(1)
    await page.screenshot({ path: `test-results/audit-${name}-mobile.png` })
  }
})
