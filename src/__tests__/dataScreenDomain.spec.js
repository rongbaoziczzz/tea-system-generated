import { describe, expect, it } from 'vitest'
import {
  calcTeaQuality,
  escapeHtml,
  formatNow,
  getLatestMetric,
  getValidDevices,
  toNumber,
} from '@/domain/dashboard/dataScreen'

describe('data screen domain helpers', () => {
  it('formats dashboard time and normalizes numeric values', () => {
    expect(formatNow(new Date(2026, 7, 4, 9, 5, 7))).toBe('2026-08-04 09:05:07')
    expect(toNumber('12.5')).toBe(12.5)
    expect(toNumber('invalid', 3)).toBe(3)
    expect(getLatestMetric([1, '2.5'])).toBe(2.5)
    expect(getLatestMetric([], 8)).toBe(8)
  })

  it('keeps calculated tea quality values inside supported ranges', () => {
    const [polyphenol, amino, caffeine, catechin, chlorophyll] = calcTeaQuality(
      100,
      999999
    )

    expect(polyphenol).toBeGreaterThanOrEqual(10)
    expect(polyphenol).toBeLessThanOrEqual(30)
    expect(amino).toBeGreaterThanOrEqual(2)
    expect(caffeine).toBeLessThanOrEqual(5)
    expect(catechin).toBeLessThanOrEqual(200)
    expect(chlorophyll).toBeLessThanOrEqual(3)
  })

  it('filters invalid map devices and escapes popup content', () => {
    const devices = [
      { name: 'valid', lat: '32.2', lng: 119.5 },
      { name: 'missing longitude', lat: 32.2 },
      { name: 'invalid', lat: 'north', lng: 119.5 },
    ]

    expect(getValidDevices(devices)).toEqual([devices[0]])
    expect(escapeHtml('<img src="x" onerror=\'alert(1)\'>&')).toBe(
      '&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;'
    )
  })
})
