import { describe, expect, it } from 'vitest'
import {
  getAbnormalSensorFields,
  getSensorAlarmMessages,
  isSensorRecordAnomaly,
} from '../../shared/sensorRules'

describe('sensor rules', () => {
  it('uses one rule set for normal readings', () => {
    const record = { temp: 25, hum: 70, co2: 600, light: 4200, soil: 60, wind: 2 }
    expect(isSensorRecordAnomaly(record)).toBe(false)
    expect(getAbnormalSensorFields(record)).toEqual([])
  })

  it('reports every out-of-range reading', () => {
    const record = { temp: 36, hum: 40, co2: 1600, light: 9000, wind: 9 }
    expect(getAbnormalSensorFields(record)).toEqual([
      '空气温度',
      '空气湿度',
      'CO2 浓度',
      '光照强度',
      '风速',
    ])
    expect(getSensorAlarmMessages(record)).toHaveLength(5)
  })
})
