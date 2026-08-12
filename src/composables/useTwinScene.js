import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader'
import {
  PLANT_ASSET_URL,
  createPlotMarker,
  createTeaRows,
  createTerrain,
  createTerrainSkirt,
  disposeObject,
  updatePlantTargets,
} from '@/rendering/twinSceneObjects'

export function useTwinScene(containerRef, onSelectPlot) {
  const state = {
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    frameId: null,
    resizeHandler: null,
    clickHandler: null,
    plotMeshes: new Map(),
    raycaster: new THREE.Raycaster(),
    pointer: new THREE.Vector2(),
    selectedPlotId: '',
    plantAsset: null,
    assetPromise: null,
    teaRowsGroup: null,
    environmentGroup: null,
    latestPlots: [],
    latestMode: 'realtime',
    lastRenderTime: 0,
    minFrameInterval: 0,
    shadowsEnabled: true,
  }

  function loadPlantAsset() {
    if (state.plantAsset) return Promise.resolve(state.plantAsset)
    if (state.assetPromise) return state.assetPromise
    state.assetPromise = new Promise((resolve) => {
      const loader = new GLTFLoader()
      loader.load(
        PLANT_ASSET_URL,
        (gltf) => {
          const source = gltf.scene
          const bounds = new THREE.Box3().setFromObject(source)
          const size = bounds.getSize(new THREE.Vector3())
          const center = bounds.getCenter(new THREE.Vector3())
          const normalizer = 1.55 / Math.max(size.y, 0.001)
          source.scale.setScalar(normalizer)
          source.position.set(-center.x * normalizer, -bounds.min.y * normalizer, -center.z * normalizer)

          const root = new THREE.Group()
          root.name = 'TeaTreeGroundAnchor'
          root.add(source)
          root.traverse((object) => {
            if (object.isMesh) {
              object.castShadow = true
              object.receiveShadow = true
            }
          })
          state.plantAsset = root
          console.info('[twin-scene] custom tea asset loaded:', PLANT_ASSET_URL)
          resolve(root)
        },
        undefined,
        (error) => {
          console.warn('[twin-scene] custom tea asset unavailable; using botanical fallback:', error?.message || error)
          resolve(null)
        }
      )
    })
    return state.assetPromise
  }

  function init() {
    const container = containerRef.value
    if (!container) return

    const width = container.clientWidth || 800
    const height = container.clientHeight || 520

    state.scene = new THREE.Scene()
    state.scene.background = new THREE.Color('#d8eadb')
    state.scene.fog = new THREE.Fog('#d8eadb', 20, 42)

    state.camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000)
    state.camera.position.set(0, 8.6, 21.5)

    state.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    const gl = state.renderer.getContext()
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const rendererName = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : ''
    const isSoftwareRenderer = /swiftshader|software/i.test(String(rendererName))
    state.minFrameInterval = isSoftwareRenderer ? 80 : 0
    state.shadowsEnabled = !isSoftwareRenderer
    state.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    state.renderer.setSize(width, height)
    state.renderer.outputColorSpace = THREE.SRGBColorSpace
    state.renderer.toneMapping = THREE.ACESFilmicToneMapping
    state.renderer.toneMappingExposure = 1.08
    state.renderer.shadowMap.enabled = state.shadowsEnabled
    container.appendChild(state.renderer.domElement)

    state.controls = new OrbitControls(state.camera, state.renderer.domElement)
    state.controls.enableDamping = true
    state.controls.maxPolarAngle = Math.PI / 2.15
    state.controls.minDistance = 9
    state.controls.maxDistance = 28
    state.controls.target.set(0, 0.85, 0)

    const ambient = new THREE.HemisphereLight('#f7fff6', '#7e9f79', 2.1)
    state.scene.add(ambient)

    const directional = new THREE.DirectionalLight('#fff6df', 2.4)
    directional.position.set(-8, 20, 10)
    directional.castShadow = state.shadowsEnabled
    directional.shadow.mapSize.set(1024, 1024)
    directional.shadow.camera.left = -18
    directional.shadow.camera.right = 18
    directional.shadow.camera.top = 16
    directional.shadow.camera.bottom = -16
    state.scene.add(directional)

    state.environmentGroup = new THREE.Group()
    state.environmentGroup.add(createTerrain(), createTerrainSkirt())
    state.scene.add(state.environmentGroup)
    loadPlantAsset().then((asset) => {
      if (!state.scene || !asset) return
      state.teaRowsGroup = createTeaRows(asset)
      state.scene.add(state.teaRowsGroup)
      updatePlantTargets(state.teaRowsGroup, state.latestPlots)
    })

    bindEvents()
    animate()
  }

  function bindEvents() {
    state.resizeHandler = () => {
      const container = containerRef.value
      if (!container || !state.camera || !state.renderer) return
      const width = container.clientWidth || 800
      const height = container.clientHeight || 520
      state.camera.aspect = width / height
      state.camera.updateProjectionMatrix()
      state.renderer.setSize(width, height)
    }

    state.clickHandler = (event) => {
      const dom = state.renderer?.domElement
      if (!dom) return
      const rect = dom.getBoundingClientRect()
      state.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      state.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      state.raycaster.setFromCamera(state.pointer, state.camera)
      const intersects = state.raycaster.intersectObjects([...state.plotMeshes.values()], true)
      if (intersects.length > 0) {
        const plotId = intersects[0].object.userData.plotId
        if (plotId) onSelectPlot?.(plotId)
      }
    }

    window.addEventListener('resize', state.resizeHandler)
    state.renderer.domElement.addEventListener('click', state.clickHandler)
  }

  function clearPlots() {
    state.plotMeshes.forEach((mesh) => {
      state.scene.remove(mesh)
      disposeObject(mesh)
    })
    state.plotMeshes.clear()
  }

  function setPlots(plots = [], mode = 'realtime') {
    state.latestPlots = Array.isArray(plots) ? plots : []
    state.latestMode = mode
    if (!state.scene) return
    clearPlots()

    state.latestPlots.forEach((plot) => {
      const plotGroup = createPlotMarker(plot, mode)
      state.scene.add(plotGroup)
      state.plotMeshes.set(plot.id, plotGroup)
    })

    updatePlantTargets(state.teaRowsGroup, state.latestPlots)
    setSelection(state.selectedPlotId)
  }

  function setSelection(plotId) {
    state.selectedPlotId = plotId
    state.plotMeshes.forEach((mesh, id) => {
      const ring = mesh.getObjectByName('selectionRing')
      const isSelected = id === plotId
      if (ring) {
        ring.material.opacity = isSelected ? 0.95 : 0
        ring.material.color = new THREE.Color(isSelected ? '#fef3c7' : '#ffffff')
      }
      mesh.scale.setScalar(isSelected ? 1.06 : 1)
    })
  }

  function animate(frameTime = performance.now()) {
    state.frameId = requestAnimationFrame(animate)
    if (frameTime - state.lastRenderTime < state.minFrameInterval) return
    state.lastRenderTime = frameTime
    const time = frameTime * 0.001
    const plants = state.teaRowsGroup?.userData?.plants || []
    plants.forEach((plantState) => {
      const windPhase = plantState.windPivot.userData.windPhase || 0
      plantState.windPivot.rotation.z = Math.sin(time * 1.15 + windPhase) * 0.025
      plantState.windPivot.rotation.y = Math.cos(time * 0.8 + windPhase) * 0.018
      if (plantState.plant.scale.distanceToSquared(plantState.targetScale) > 0.000001) {
        plantState.plant.scale.lerp(plantState.targetScale, 0.075)
      }
      plantState.appearancePivot.rotation.x = THREE.MathUtils.lerp(
        plantState.appearancePivot.rotation.x,
        plantState.targetDroop,
        0.065
      )
      plantState.appearancePivot.rotation.z = THREE.MathUtils.lerp(
        plantState.appearancePivot.rotation.z,
        plantState.targetSideDroop,
        0.065
      )
      plantState.materials.forEach((entry) => {
        const colorDelta =
          Math.abs(entry.currentColor.r - plantState.targetColor.r) +
          Math.abs(entry.currentColor.g - plantState.targetColor.g) +
          Math.abs(entry.currentColor.b - plantState.targetColor.b)
        if (colorDelta > 0.001) {
          entry.currentColor.lerp(plantState.targetColor, 0.07)
          entry.material.color.copy(entry.currentColor)
        }
      })
    })
    state.controls?.update()
    state.renderer?.render(state.scene, state.camera)
  }

  function destroy() {
    if (state.frameId) cancelAnimationFrame(state.frameId)
    window.removeEventListener('resize', state.resizeHandler)
    state.renderer?.domElement?.removeEventListener('click', state.clickHandler)
    clearPlots()
    if (state.teaRowsGroup) {
      state.scene?.remove(state.teaRowsGroup)
      disposeObject(state.teaRowsGroup)
      state.teaRowsGroup = null
    }
    if (state.environmentGroup) {
      state.scene?.remove(state.environmentGroup)
      disposeObject(state.environmentGroup)
      state.environmentGroup = null
    }
    state.controls?.dispose()
    state.renderer?.dispose()
    if (state.renderer?.domElement?.parentNode) {
      state.renderer.domElement.parentNode.removeChild(state.renderer.domElement)
    }
    state.scene = null
  }

  return {
    init,
    setPlots,
    setSelection,
    destroy,
  }
}

