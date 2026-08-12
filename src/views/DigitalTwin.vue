<template>
  <div class="digital-twin-page">
    <TwinToolbar
      :mode="mode"
      :future-days="futureDays"
      :loading="loading"
      :model-loading="modelLoading"
      :auto-refresh="autoRefresh"
      :scene-title="currentSceneTitle"
      :model-summary="importedModel"
      :readonly="store.isVisitor"
      @refresh="store.refreshAll"
      @update:mode="handleModeChange"
      @update:futureDays="handleFutureDaysChange"
      @toggle-auto-refresh="toggleAutoRefresh"
      @import-model="handleImportModel"
      @remove-model="handleRemoveModel"
    />

    <TwinStatCards :cards="summaryCards" />

    <el-row :gutter="16" class="main-row">
      <el-col
        :xs="24"
        :lg="selectedPlot || currentForecast ? 16 : 24"
        class="twin-scene-column"
      >
        <TwinScene
          :plots="scenePlots"
          :mode="mode"
          :selected-plot-id="selectedPlotId"
          @select-plot="handleSelectPlot"
        />
      </el-col>

      <el-col
        v-if="selectedPlot || currentForecast"
        :xs="24"
        :lg="8"
        class="twin-side-column"
      >
        <div class="twin-side-scroll">
          <TwinInfoPanel :plot="selectedPlot" :detail="selectedPlotDetail" :forecast="currentForecast" />
          <div class="panel-gap"></div>
          <TwinForecastPanel
            :forecast="currentForecast"
            :model-summary="importedModel"
            @predict="handlePredict"
          />
        </div>
      </el-col>
    </el-row>

    <TwinTimeline :items="timeline" :value="playhead" @update:value="handlePlayheadChange" />

    <TwinTrendChart
      v-if="selectedPlot || currentForecast"
      :plot="selectedPlot"
      :forecast="currentForecast"
      :mode="mode"
    />
  </div>
</template>

<script setup>
import { ElMessage } from 'element-plus'
import TwinToolbar from '@/components/twin/TwinToolbar.vue'
import TwinStatCards from '@/components/twin/TwinStatCards.vue'
import TwinScene from '@/components/twin/TwinScene.vue'
import TwinInfoPanel from '@/components/twin/TwinInfoPanel.vue'
import TwinForecastPanel from '@/components/twin/TwinForecastPanel.vue'
import TwinTrendChart from '@/components/twin/TwinTrendChart.vue'
import TwinTimeline from '@/components/twin/TwinTimeline.vue'
import { useTwinData } from '@/composables/useTwinData'

const {
  store,
  loading,
  modelLoading,
  timeline,
  selectedPlotId,
  selectedPlot,
  selectedPlotDetail,
  currentForecast,
  mode,
  playhead,
  futureDays,
  summaryCards,
  scenePlots,
  currentSceneTitle,
  autoRefresh,
  importedModel,
  toggleAutoRefresh,
} = useTwinData()

function handleSelectPlot(plotId) {
  store.loadSelectedPlot(plotId)
}

function handleModeChange(nextMode) {
  store.setMode(nextMode)
}

function handleFutureDaysChange(days) {
  const nextPlayhead = days === 1 ? '1d' : days === 7 ? '7d' : '3d'
  store.setPlayhead(nextPlayhead)
}

function handlePlayheadChange(nextPlayhead) {
  store.setPlayhead(nextPlayhead)
}

async function handlePredict() {
  if (store.isVisitor) {
    ElMessage.warning('游客仅可查看数字孪生结果，不能触发预测。')
    return
  }
  await store.predictSelectedPlot()
  ElMessage.success('已完成当前地块的模型预测')
}

async function handleImportModel(file) {
  if (store.isVisitor) {
    ElMessage.warning('游客仅可查看数字孪生结果，不能导入模型。')
    return
  }
  try {
    const model = await store.importModel(file)
    ElMessage.success(`模型导入成功：${model.modelName} ${model.modelVersion}`)
  } catch (error) {
    ElMessage.error(error.message || '模型导入失败')
  }
}

async function handleRemoveModel() {
  if (store.isVisitor) {
    ElMessage.warning('游客仅可查看数字孪生结果，不能删除模型。')
    return
  }
  await store.clearImportedModel()
  ElMessage.success('已移除训练模型，恢复平台基线预测')
}
</script>

<style scoped>
.digital-twin-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.main-row {
  margin-top: 0;
  align-items: stretch;
}

.panel-gap {
  height: 16px;
}

.twin-scene-column,
.twin-side-column {
  display: flex;
  min-height: 0;
}

.twin-scene-column :deep(.scene-card) {
  width: 100%;
}

.twin-side-scroll {
  width: 100%;
  height: 0;
  min-height: 100%;
  padding-right: 6px;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}

.twin-side-scroll::-webkit-scrollbar {
  width: 6px;
}

.twin-side-scroll::-webkit-scrollbar-thumb {
  border-radius: 6px;
  background: #c8d3cc;
}

@media (max-width: 1199px) {
  .main-row {
    row-gap: 12px;
  }

  .twin-scene-column,
  .twin-side-column {
    display: block;
  }

  .twin-side-scroll {
    height: auto;
    min-height: 0;
    padding-right: 0;
    overflow: visible;
  }
}

@media (max-width: 768px) {
  .digital-twin-page {
    gap: 12px;
  }
}
</style>
