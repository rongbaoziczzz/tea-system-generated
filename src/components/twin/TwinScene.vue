<template>
  <el-card shadow="never" class="scene-card">
    <template #header>
      <div class="scene-header">
        <div>
          <div class="scene-title">茶园孪生场景</div>
          <div class="scene-subtitle">
            茶树冠层大小、颜色和密度会随着实时状态或模型预测结果变化。
          </div>
        </div>
        <el-tag>{{ mode === 'realtime' ? '实时映射' : '模型预测映射' }}</el-tag>
      </div>
    </template>

    <div class="scene-wrap">
      <div ref="sceneRef" class="scene-canvas"></div>
      <div class="scene-legend">
        <div class="legend-title">图例</div>
        <div class="legend-item"><span class="dot dot-good"></span>长势稳定 / 低风险</div>
        <div class="legend-item"><span class="dot dot-medium"></span>需要关注 / 中风险</div>
        <div class="legend-item"><span class="dot dot-bad"></span>长势偏弱 / 高风险</div>
        <div class="legend-item"><span class="dot dot-offline"></span>设备离线</div>
      </div>
    </div>
  </el-card>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTwinScene } from '@/composables/useTwinScene'

const props = defineProps({
  plots: {
    type: Array,
    default: () => [],
  },
  mode: {
    type: String,
    default: 'realtime',
  },
  selectedPlotId: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['select-plot'])
const sceneRef = ref(null)
const scene = useTwinScene(sceneRef, (plotId) => emit('select-plot', plotId))

onMounted(async () => {
  await nextTick()
  scene.init()
  scene.setPlots(props.plots, props.mode)
  scene.setSelection(props.selectedPlotId)
})

watch(
  () => props.plots,
  (value) => {
    scene.setPlots(value, props.mode)
  },
  { deep: true }
)

watch(
  () => props.mode,
  () => {
    scene.setPlots(props.plots, props.mode)
  }
)

watch(
  () => props.selectedPlotId,
  (value) => {
    scene.setSelection(value)
  }
)

onBeforeUnmount(() => {
  scene.destroy()
})
</script>

<style scoped>
.scene-card {
  border: none;
  border-radius: 8px;
}

.scene-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.scene-title {
  font-size: 16px;
  font-weight: 700;
  color: #1f2d3d;
}

.scene-subtitle {
  font-size: 12px;
  color: #7a8799;
  margin-top: 4px;
}

.scene-wrap {
  position: relative;
}

.scene-canvas {
  width: 100%;
  height: 520px;
  border-radius: 6px;
  overflow: hidden;
  background: linear-gradient(180deg, #d8eadb 0%, #b9dcae 58%, #a9d39d 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.42);
}

.scene-legend {
  position: absolute;
  left: 16px;
  bottom: 16px;
  background: rgba(255, 255, 255, 0.92);
  border-radius: 6px;
  padding: 12px 14px;
  box-shadow: 0 8px 20px rgba(31, 45, 61, 0.08);
}

.legend-title {
  font-size: 12px;
  font-weight: 700;
  color: #203040;
  margin-bottom: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #5d6b7b;
  font-size: 12px;
  margin-bottom: 6px;
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.dot-good {
  background: #4f9f52;
}

.dot-medium {
  background: #d69c2f;
}

.dot-bad {
  background: #d9485f;
}

.dot-offline {
  background: #6b7280;
}

@media (max-width: 640px) {
  .scene-header {
    align-items: flex-start;
  }

  .scene-canvas {
    height: 360px;
  }

  .scene-legend {
    left: 10px;
    bottom: 10px;
    padding: 9px 10px;
  }

  .legend-item {
    margin-bottom: 4px;
    font-size: 11px;
  }
}
</style>
