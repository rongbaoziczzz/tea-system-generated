import { describe, expect, it } from 'vitest'
import { predictWithImportedModel } from '@/api/twin'
import { buildTwinAppearance, normalizeAppearanceMapping } from '@/domain/twinAppearance'

describe('twin appearance mapping', () => {
  it('maps model outputs into bounded visual channels', () => {
    const appearance = buildTwinAppearance({
      mode: 'predict',
      plot: { id: 'T-01', realtime: { freshLeafIndex: 60, leafColorIndex: 0.7, online: true } },
      forecast: {
        predictedCanopyWidth: 2.9,
        predictedCanopyHeight: 1.45,
        predictedLeafDensity: 1.2,
        predictedLeafColor: 0.98,
        predictedStressIndex: 1.4,
        predictedDroop: -0.2,
        treatmentId: 'auxin-high',
      },
    })

    expect(appearance.canopyWidthScale).toBe(1.2)
    expect(appearance.canopyHeightScale).toBe(1.2)
    expect(appearance.leafDensity).toBe(1)
    expect(appearance.leafColorIndex).toBe(1)
    expect(appearance.stressIndex).toBe(1)
    expect(appearance.droop).toBe(0)
    expect(appearance.treatmentId).toBe('auxin-high')
  })

  it('supports custom output field mappings', () => {
    const mapping = normalizeAppearanceMapping({
      canopyWidthScale: { field: 'outputs.width', input: [0, 10], output: [0.7, 1.3] },
    })
    const appearance = buildTwinAppearance({
      mode: 'predict',
      plot: { id: 'T-02', realtime: { freshLeafIndex: 50 } },
      forecast: { outputs: { width: 5 } },
      mapping,
    })

    expect(appearance.canopyWidthScale).toBe(1)
  })

  it('falls back to realtime values when optional model outputs are absent', () => {
    const appearance = buildTwinAppearance({
      plot: {
        id: 'T-03',
        healthScore: 40,
        realtime: { freshLeafIndex: 70, leafColorIndex: 0.8, online: false },
      },
    })

    expect(appearance.canopyWidthScale).toBeGreaterThan(0.9)
    expect(appearance.stressIndex).toBeGreaterThan(0.5)
    expect(appearance.source).toBe('realtime')
  })

  it('uses the treatment assigned to a plot when calculating imported model outputs', () => {
    const model = {
      modelName: 'treatment-test',
      modelVersion: '1.0.0',
      predictionMode: 'delta',
      featureOrder: ['treatmentDose'],
      weights: { treatmentDose: 2 },
      intercept: 0,
      constraints: { minPrediction: 20, maxPrediction: 120 },
      appearanceModels: {
        canopyWidth: {
          featureOrder: ['treatmentDose'],
          weights: { treatmentDose: 0.4 },
          intercept: 1.2,
          constraints: { min: 1.2, max: 2.9 },
        },
      },
      plotTreatments: {
        'A-01': {
          treatmentId: 'dose-high',
          treatmentName: '高剂量处理',
          features: { treatmentDose: 1.5 },
        },
      },
    }
    const plot = {
      id: 'A-01',
      healthScore: 80,
      pestRisk: 0.1,
      realtime: {
        online: true,
        freshLeafIndex: 60,
        leafColorIndex: 0.72,
        soilMoisture: 60,
        battery: 90,
      },
    }

    const forecast = predictWithImportedModel(model, plot, 3)

    expect(forecast.predictedFreshLeafMass).toBe(63)
    expect(forecast.predictedCanopyWidth).toBe(1.8)
    expect(forecast.treatmentId).toBe('dose-high')
    expect(forecast.treatmentName).toBe('高剂量处理')
  })
})
