import * as THREE from 'three'

export const PLANT_ASSET_URL = '/assets/tea-tree-single.glb'
const TEA_LEAF_COLORS = ['#327544', '#387b48', '#3d804c', '#347746']
const LEAF_COLOR_LOW = new THREE.Color('#315f38')
const LEAF_COLOR_HIGH = new THREE.Color('#5a9a50')
const LEAF_COLOR_STRESSED = new THREE.Color('#9a8742')
const TERRAIN_Y_OFFSET = -0.08
const FIELD_LAYOUT = {
  rowCount: 9,
  plantsPerRow: 26,
  plantSpacing: 1,
  rowSpacing: 2.5,
  startX: -12.5,
  startZ: -10,
}

function getPlotColor(plot, mode) {
  if (mode === 'predict') {
    if (plot.activeForecast?.riskLevel === 'high') return '#d9485f'
    if (plot.activeForecast?.riskLevel === 'medium') return '#d69c2f'
    return '#4f9f52'
  }

  if (!plot.realtime?.online) return '#6b7280'
  if (plot.healthScore >= 80) return '#4f9f52'
  if (plot.healthScore >= 60) return '#d69c2f'
  return '#d9485f'
}

export function terrainHeight(x, z) {
  const uphillGrade = x * 0.042 - z * 0.082
  const broadShoulder = 0.58 * Math.sin((x + 5) * 0.09) * Math.cos((z - 1) * 0.075)
  const rollingRelief = 0.28 * Math.cos((x - z) * 0.11)
  const surfaceVariation = 0.08 * Math.sin((x + z) * 0.33)
  return uphillGrade + broadShoulder + rollingRelief + surfaceVariation
}

export function terrainSurfaceHeight(x, z) {
  return terrainHeight(x, z) + TERRAIN_Y_OFFSET
}

export function createTerrain() {
  const geometry = new THREE.PlaneGeometry(36, 30, 72, 60)
  const position = geometry.attributes.position
  for (let index = 0; index < position.count; index += 1) {
    const x = position.getX(index)
    const worldZ = -position.getY(index)
    position.setZ(index, terrainHeight(x, worldZ))
  }
  const colors = []
  const lowColor = new THREE.Color('#61794b')
  const midColor = new THREE.Color('#78945b')
  const highColor = new THREE.Color('#a0bd76')
  for (let index = 0; index < position.count; index += 1) {
    const height = position.getZ(index)
    const blend = THREE.MathUtils.clamp((height + 2.7) / 5.4, 0, 1)
    const color = blend < 0.5
      ? lowColor.clone().lerp(midColor, blend * 2)
      : midColor.clone().lerp(highColor, (blend - 0.5) * 2)
    colors.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const terrain = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  )
  terrain.rotation.x = -Math.PI / 2
  terrain.position.y = TERRAIN_Y_OFFSET
  terrain.receiveShadow = true
  return terrain
}

export function createTerrainSkirt() {
  const halfWidth = 18
  const halfDepth = 15
  const bottom = -2.8
  const edgeSegments = 36
  const perimeter = []

  for (let index = 0; index < edgeSegments; index += 1) {
    const progress = index / edgeSegments
    perimeter.push([-halfWidth + progress * halfWidth * 2, -halfDepth])
  }
  for (let index = 0; index < edgeSegments; index += 1) {
    const progress = index / edgeSegments
    perimeter.push([halfWidth, -halfDepth + progress * halfDepth * 2])
  }
  for (let index = 0; index < edgeSegments; index += 1) {
    const progress = index / edgeSegments
    perimeter.push([halfWidth - progress * halfWidth * 2, halfDepth])
  }
  for (let index = 0; index < edgeSegments; index += 1) {
    const progress = index / edgeSegments
    perimeter.push([-halfWidth, halfDepth - progress * halfDepth * 2])
  }

  const vertices = []
  const indices = []
  perimeter.forEach(([x, z], index) => {
    vertices.push(x, terrainSurfaceHeight(x, z), z, x, bottom, z)
    const next = (index + 1) % perimeter.length
    indices.push(index * 2, next * 2, index * 2 + 1, next * 2, next * 2 + 1, index * 2 + 1)
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const skirt = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: '#566148', roughness: 1, flatShading: true })
  )
  skirt.receiveShadow = true
  return skirt
}

export function createTeaRows(plantAsset) {
  const rows = new THREE.Group()
  const plants = []

  for (let rowIndex = 0; rowIndex < FIELD_LAYOUT.rowCount; rowIndex += 1) {
    const z = FIELD_LAYOUT.startZ + rowIndex * FIELD_LAYOUT.rowSpacing
    for (let column = 0; column < FIELD_LAYOUT.plantsPerRow; column += 1) {
      const x = FIELD_LAYOUT.startX + column * FIELD_LAYOUT.plantSpacing + (rowIndex % 2 ? 0.12 : 0)
      const plant = plantAsset.clone(true)
      const scale = 0.84 + ((rowIndex + column) % 4) * 0.016
      plant.scale.multiplyScalar(scale)
      plant.scale.x *= 1.18 + (column % 3) * 0.012
      plant.scale.y *= 0.92 + (column % 3) * 0.02
      plant.scale.z *= 1.02 + (rowIndex % 3) * 0.012
      plant.rotation.y = ((column * 2 + rowIndex) % 7) * 0.31
      const materials = []
      plant.traverse((object) => {
        if (object.isMesh) {
          const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material]
          const clonedMaterials = sourceMaterials.map((material) => material.clone())
          object.material = Array.isArray(object.material) ? clonedMaterials : clonedMaterials[0]
          clonedMaterials.forEach((material) => {
            if (material.color) {
              material.color.set(
                TEA_LEAF_COLORS[(rowIndex * 2 + Math.floor(column / 3)) % TEA_LEAF_COLORS.length]
              )
              materials.push({ material, currentColor: material.color.clone() })
            }
            material.side = THREE.DoubleSide
          })
          object.castShadow = true
          object.receiveShadow = true
        }
      })
      const appearancePivot = new THREE.Group()
      appearancePivot.name = `TeaPlantAppearance-${rowIndex}-${column}`
      appearancePivot.add(plant)
      const windPivot = new THREE.Group()
      windPivot.userData.windPhase = (rowIndex * FIELD_LAYOUT.plantsPerRow + column) * 0.41
      windPivot.userData.windPivot = true
      windPivot.position.set(x, terrainSurfaceHeight(x, z) - 0.015, z)
      windPivot.add(appearancePivot)
      const plantState = {
        rowIndex,
        column,
        x,
        z,
        windPivot,
        plant,
        appearancePivot,
        baseScale: plant.scale.clone(),
        targetScale: plant.scale.clone(),
        materials,
        targetColor: materials[0]?.currentColor.clone() || new THREE.Color('#3d804c'),
        targetDroop: 0,
        targetSideDroop: 0,
        assignedPlotId: '',
        treatmentId: 'baseline',
        treatmentName: 'baseline',
      }
      windPivot.userData.plantState = plantState
      plants.push(plantState)
      rows.add(windPivot)
    }
  }
  rows.userData.isTeaRows = true
  rows.userData.plants = plants
  return rows
}

export function isPlantInsideRegion(plant, region) {
  if (!region || typeof region !== 'object') return false
  if (Array.isArray(region.rows) && !region.rows.includes(plant.rowIndex)) return false
  if (Array.isArray(region.columns) && !region.columns.includes(plant.column)) return false
  if (Number.isFinite(Number(region.minX)) && plant.x < Number(region.minX)) return false
  if (Number.isFinite(Number(region.maxX)) && plant.x > Number(region.maxX)) return false
  if (Number.isFinite(Number(region.minZ)) && plant.z < Number(region.minZ)) return false
  if (Number.isFinite(Number(region.maxZ)) && plant.z > Number(region.maxZ)) return false
  return Boolean(
    Array.isArray(region.rows) ||
      Array.isArray(region.columns) ||
      Number.isFinite(Number(region.minX)) ||
      Number.isFinite(Number(region.maxX)) ||
      Number.isFinite(Number(region.minZ)) ||
      Number.isFinite(Number(region.maxZ))
  )
}

export function findPlantPlot(plant, plots) {
  const regionalMatch = plots.find((plot) => isPlantInsideRegion(plant, plot.sceneRegion))
  if (regionalMatch) return regionalMatch

  let nearestPlot = null
  let nearestDistance = Infinity
  plots.forEach((plot) => {
    const plotX = Number(plot.x)
    const plotZ = Number(plot.z)
    if (!Number.isFinite(plotX) || !Number.isFinite(plotZ)) return
    const distance = (plant.x - plotX) ** 2 + (plant.z - plotZ) ** 2
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestPlot = plot
    }
  })
  return nearestPlot
}

function resolveTargetColor(appearance) {
  const leafColor = THREE.MathUtils.clamp(Number(appearance?.leafColorIndex ?? 0.55), 0, 1)
  const stress = THREE.MathUtils.clamp(Number(appearance?.stressIndex ?? 0), 0, 1)
  return LEAF_COLOR_LOW.clone().lerp(LEAF_COLOR_HIGH, leafColor).lerp(LEAF_COLOR_STRESSED, stress * 0.72)
}

export function updatePlantTargets(teaRowsGroup, plots = []) {
  const plants = teaRowsGroup?.userData?.plants || []
  plants.forEach((plantState) => {
    const plot = findPlantPlot(plantState, plots)
    const appearance = plot?.sceneAppearance || {}
    const density = THREE.MathUtils.clamp(Number(appearance.leafDensity ?? 0.65), 0, 1)
    const width = THREE.MathUtils.clamp(Number(appearance.canopyWidthScale ?? 1), 0.65, 1.45)
    const height = THREE.MathUtils.clamp(Number(appearance.canopyHeightScale ?? 1), 0.65, 1.45)
    const depth = THREE.MathUtils.clamp(Number(appearance.canopyDepthScale ?? 1), 0.65, 1.45)
    const densityWidth = THREE.MathUtils.lerp(0.92, 1.04, density)
    const densityHeight = THREE.MathUtils.lerp(0.94, 1.03, density)
    const densityDepth = THREE.MathUtils.lerp(0.88, 1.06, density)

    plantState.targetScale.set(
      plantState.baseScale.x * width * densityWidth,
      plantState.baseScale.y * height * densityHeight,
      plantState.baseScale.z * depth * densityDepth
    )
    plantState.targetColor.copy(resolveTargetColor(appearance))
    const droop = THREE.MathUtils.clamp(Number(appearance.droop ?? 0), 0, 1)
    plantState.targetDroop = droop * 0.14
    plantState.targetSideDroop = Math.sin(plantState.rowIndex * 1.7 + plantState.column * 0.9) * droop * 0.035
    plantState.assignedPlotId = plot?.id || ''
    plantState.treatmentId = appearance.treatmentId || plot?.treatmentId || plot?.id || 'baseline'
    plantState.treatmentName = appearance.treatmentName || plot?.treatmentName || plantState.treatmentId
  })
}

export function createPlotMarker(plot, mode) {
  const group = new THREE.Group()
  const baseColor = new THREE.Color(getPlotColor(plot, mode))
  const marker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: baseColor, roughness: 0.8, transparent: true, opacity: 0.86 })
  )
  marker.position.y = 0.1
  marker.castShadow = true
  group.add(marker)

  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 0.62, 32),
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  )
  selectionRing.rotation.x = -Math.PI / 2
  selectionRing.position.y = 0.16
  selectionRing.name = 'selectionRing'
  group.add(selectionRing)

  group.userData.plotId = plot.id
  group.position.set(plot.x, terrainSurfaceHeight(plot.x, plot.z), plot.z)
  group.traverse((child) => {
    child.userData.plotId = plot.id
  })

  return group
}

export function disposeObject(object) {
  object.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose()
    }

    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach((material) => material.dispose())
      } else {
        child.material.dispose()
      }
    }
  })
}

