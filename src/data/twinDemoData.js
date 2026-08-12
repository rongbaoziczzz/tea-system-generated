function calcHealthScore({ online, soilMoisture, battery, pestRisk, freshLeafIndex }) {
  let score = 0
  score += online ? 30 : 5
  score += Math.max(0, 25 - Math.abs(soilMoisture - 62))
  score += Math.min(20, battery * 0.2)
  score += Math.max(0, 15 - pestRisk * 12)
  score += Math.min(10, freshLeafIndex / 8)
  return Math.max(0, Math.min(100, Math.round(score)))
}

export function buildDemoPlots() {
  const basePlots = [
    {
      id: 'A-01',
      name: 'A区 1 号地块',
      zone: 'A区（平地茶园）',
      area: 2.4,
      teaVariety: '龙井43',
      growthStage: '旺长期',
      x: -7,
      z: -2,
      realtime: {
        online: true,
        temperature: 26.4,
        humidity: 79,
        soilMoisture: 65,
        battery: 92,
        rssi: -51,
        leafColorIndex: 0.84,
        freshLeafIndex: 66,
        lastUpdated: '2026-03-20 10:00:00',
      },
      forecast: {
        next1d: 69,
        next3d: 76,
        next7d: 88,
        growthRate: 0.082,
        confidence: 0.89,
        riskLevel: 'low',
        recommendedAction: '保持当前灌溉频率，8 小时后复核鲜叶指数。',
        topFactors: [
          { name: '前 3 日均温', weight: 0.31 },
          { name: '土壤水分', weight: 0.24 },
          { name: '叶色指数', weight: 0.18 },
        ],
      },
      history: [61, 62, 63, 65, 64, 66, 67, 69],
      pestRisk: 0.18,
    },
    {
      id: 'A-02',
      name: 'A区 2 号地块',
      zone: 'A区（平地茶园）',
      area: 2.1,
      teaVariety: '福鼎大白',
      growthStage: '旺长期',
      x: -2.5,
      z: 1.5,
      realtime: {
        online: true,
        temperature: 27.1,
        humidity: 76,
        soilMoisture: 58,
        battery: 87,
        rssi: -56,
        leafColorIndex: 0.79,
        freshLeafIndex: 61,
        lastUpdated: '2026-03-20 10:00:00',
      },
      forecast: {
        next1d: 63,
        next3d: 69,
        next7d: 74,
        growthRate: 0.069,
        confidence: 0.86,
        riskLevel: 'low',
        recommendedAction: '适度增加补水，保持平地排水通畅。',
        topFactors: [
          { name: '土壤水分', weight: 0.33 },
          { name: '空气湿度', weight: 0.2 },
          { name: '光照强度', weight: 0.16 },
        ],
      },
      history: [56, 57, 59, 58, 60, 61, 62, 63],
      pestRisk: 0.16,
    },
    {
      id: 'B-01',
      name: 'B区 1 号地块',
      zone: 'B区（坡地茶园）',
      area: 1.9,
      teaVariety: '龙井43',
      growthStage: '恢复期',
      x: 2.5,
      z: -2,
      realtime: {
        online: true,
        temperature: 25.3,
        humidity: 83,
        soilMoisture: 53,
        battery: 75,
        rssi: -65,
        leafColorIndex: 0.73,
        freshLeafIndex: 54,
        lastUpdated: '2026-03-20 10:00:00',
      },
      forecast: {
        next1d: 56,
        next3d: 60,
        next7d: 68,
        growthRate: 0.052,
        confidence: 0.82,
        riskLevel: 'medium',
        recommendedAction: '坡地失水偏快，建议提高灌溉频率并排查保水情况。',
        topFactors: [
          { name: '坡位差异', weight: 0.29 },
          { name: '土壤含水率', weight: 0.27 },
          { name: '前 3 日降雨', weight: 0.17 },
        ],
      },
      history: [49, 50, 51, 52, 53, 54, 55, 56],
      pestRisk: 0.28,
    },
    {
      id: 'B-02',
      name: 'B区 2 号地块',
      zone: 'B区（坡地茶园）',
      area: 2.2,
      teaVariety: '乌牛早',
      growthStage: '恢复期',
      x: 7,
      z: 1.2,
      realtime: {
        online: false,
        temperature: 24.7,
        humidity: 81,
        soilMoisture: 48,
        battery: 39,
        rssi: -88,
        leafColorIndex: 0.68,
        freshLeafIndex: 47,
        lastUpdated: '2026-03-20 09:42:00',
      },
      forecast: {
        next1d: 44,
        next3d: 46,
        next7d: 52,
        growthRate: 0.031,
        confidence: 0.71,
        riskLevel: 'high',
        recommendedAction: '设备离线且鲜叶增速偏低，优先巡检网关与坡地供电。',
        topFactors: [
          { name: '设备离线时长', weight: 0.35 },
          { name: '土壤水分', weight: 0.22 },
          { name: '低电量', weight: 0.19 },
        ],
      },
      history: [46, 45, 45, 46, 47, 46, 45, 44],
      pestRisk: 0.42,
    },
  ]

  return basePlots.map((plot) => ({
    ...plot,
    healthScore: calcHealthScore({
      online: plot.realtime.online,
      soilMoisture: plot.realtime.soilMoisture,
      battery: plot.realtime.battery,
      pestRisk: plot.pestRisk,
      freshLeafIndex: plot.realtime.freshLeafIndex,
    }),
  }))
}

export function buildDemoTimeline() {
  return [
    { key: 'now', label: '当前' },
    { key: '1d', label: '未来 1 天' },
    { key: '3d', label: '未来 3 天' },
    { key: '7d', label: '未来 7 天' },
  ]
}

export function buildDemoOverview(plots) {
  const onlineCount = plots.filter((item) => item.realtime.online).length
  const avgHealth = Math.round(plots.reduce((sum, item) => sum + item.healthScore, 0) / plots.length)
  const avgFreshLeaf = Math.round(
    plots.reduce((sum, item) => sum + item.realtime.freshLeafIndex, 0) / plots.length
  )
  const avgPrediction3d = Math.round(
    plots.reduce((sum, item) => sum + item.forecast.next3d, 0) / plots.length
  )

  return {
    parkName: '江苏大学茶博园',
    updatedAt: '2026-03-20 10:00:00',
    summary: {
      plotCount: plots.length,
      onlineRate: Math.round((onlineCount / plots.length) * 100),
      avgHealth,
      avgFreshLeaf,
      avgPrediction3d,
    },
  }
}

export function findDemoPlotById(plotId) {
  return buildDemoPlots().find((item) => item.id === plotId) || buildDemoPlots()[0]
}

