import { describe, expect, it } from 'vitest'
import {
  findPlantPlot,
  isPlantInsideRegion,
  terrainHeight,
  terrainSurfaceHeight,
} from '@/rendering/twinSceneObjects'

describe('twin scene layout', () => {
  it('keeps the rendered terrain surface aligned with its configured offset', () => {
    const points = [
      [0, 0],
      [-12.5, -10],
      [12.5, 10],
      [4.2, -3.7],
    ]

    points.forEach(([x, z]) => {
      expect(terrainSurfaceHeight(x, z) - terrainHeight(x, z)).toBeCloseTo(
        -0.08,
        8
      )
      expect(Number.isFinite(terrainSurfaceHeight(x, z))).toBe(true)
    })
  })

  it('uses explicit treatment regions before nearest-plot assignment', () => {
    const plant = { rowIndex: 2, column: 8, x: 1, z: 3 }
    const plots = [
      { id: 'nearest', x: 1.1, z: 3.1 },
      { id: 'region', x: 20, z: 20, sceneRegion: { rows: [2] } },
    ]

    expect(isPlantInsideRegion(plant, plots[1].sceneRegion)).toBe(true)
    expect(findPlantPlot(plant, plots)?.id).toBe('region')
  })

  it('falls back to the nearest valid plot when no region matches', () => {
    const plant = { rowIndex: 0, column: 0, x: -2, z: 1 }
    const plots = [
      { id: 'far', x: 8, z: 8 },
      { id: 'near', x: -1.5, z: 1.2 },
      { id: 'invalid', x: 'unknown', z: null },
    ]

    expect(findPlantPlot(plant, plots)?.id).toBe('near')
  })
})
