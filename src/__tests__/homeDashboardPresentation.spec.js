import { describe, expect, it } from 'vitest'
import {
  buildEnvironmentChartOption,
  calculateChemicalPrediction,
  calculateSensoryPrediction,
  getSimulationAdvice,
  getSimulationScenario,
} from '@/domain/home/dashboardPresentation'

describe('home dashboard presentation', () => {
  it('returns isolated scenario parameters', () => {
    const first = getSimulationScenario('normal')
    const second = getSimulationScenario('normal')

    expect(first).toEqual({ temp: 24.5, light: 4500, hum: 68 })
    expect(first).not.toBe(second)
    expect(getSimulationScenario('missing')).toBeNull()
  })

  it('calculates stable chemical and sensory predictions', () => {
    const params = { temp: 24.5, light: 4500, hum: 68 }

    expect(calculateChemicalPrediction(params)).toEqual([
      20.3, 3.3, 4, 174, 1.8,
    ])
    expect(calculateSensoryPrediction(params)).toEqual([
      5.9, 6.7, 3.6, 5.3, 6.3,
    ])
  })

  it('creates actionable advice only for exceeded thresholds', () => {
    expect(getSimulationAdvice({ temp: 36, light: 8000, hum: 30 })).toEqual([
      '开启喷灌系统降温',
      '光照过强，展开遮阳网',
      '空气干燥，增加喷雾频次',
    ])
    expect(getSimulationAdvice({ temp: 24, light: 4500, hum: 68 })).toEqual([])
  })

  it('builds the selected environment series without mutating history', () => {
    const history = { times: ['10:00'], co2: [520], o2: [20.8] }
    const option = buildEnvironmentChartOption('gas', history)

    expect(option.xAxis.data).toEqual(['10:00'])
    expect(option.series.map((item) => item.name)).toEqual(['CO2', '氧气'])
    expect(option.series[0].data).toBe(history.co2)
    expect(option.yAxis).toHaveLength(2)
  })

  it('builds a root-zone soil moisture series', () => {
    const history = { times: ['10:00'], soil: [57.1] }
    const option = buildEnvironmentChartOption('soil', history)

    expect(option.series).toHaveLength(1)
    expect(option.series[0].name).toBe('根区土壤湿度')
    expect(option.series[0].data).toBe(history.soil)
  })
})
