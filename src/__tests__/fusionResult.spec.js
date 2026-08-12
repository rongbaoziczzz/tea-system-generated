import { describe, expect, it } from 'vitest'
import {
  parseSpectrumCsv,
  parseSpectrumCsvText,
} from '@/domain/device/fusionResult'

describe('fusion spectrum result parser', () => {
  it('extracts valid paired spectrum values and ignores malformed rows', () => {
    const metrics = parseSpectrumCsvText(
      'wavelength,intensity\n400,0.12\ninvalid,0.9\n500,1.236\n600,0.8'
    )

    expect(metrics).toEqual({
      samplePoints: 3,
      wavelengthStart: 400,
      wavelengthEnd: 600,
      peakIntensity: 1.24,
    })
  })

  it('rejects empty files and files without numeric spectrum pairs', () => {
    expect(() => parseSpectrumCsvText('')).toThrow('CSV 内容为空')
    expect(() => parseSpectrumCsvText('x,y\na,b')).toThrow('没有有效')
  })

  it('builds an import record from a browser file', async () => {
    const content = 'wave,value\n410,0.4\n520,0.9'
    const file = {
      name: 'sample.csv',
      size: new TextEncoder().encode(content).length,
      text: async () => content,
    }

    const result = await parseSpectrumCsv(file)

    expect(result).toMatchObject({
      resultType: 'spectrum-csv',
      fileName: 'sample.csv',
      metrics: {
        samplePoints: 2,
        wavelengthStart: 410,
        wavelengthEnd: 520,
        peakIntensity: 0.9,
      },
    })
    expect(result.capturedAt).toBeTruthy()
  })
})
