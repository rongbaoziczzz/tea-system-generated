<template>
  <el-card shadow="never" class="toolbar-card">
    <div class="toolbar-row">
      <div class="toolbar-left">
        <div>
          <div class="toolbar-title">数字孪生控制台</div>
          <div class="toolbar-subtitle">
            统一管理实时场景、模型预测、茶树状态映射和训练模型导入。
          </div>
        </div>

        <el-segmented
          :model-value="mode"
          :options="modeOptions"
          @change="$emit('update:mode', $event)"
        />

        <el-select
          :model-value="futureDays"
          size="small"
          style="width: 128px"
          @change="$emit('update:futureDays', $event)"
        >
          <el-option :value="1" label="未来 1 天" />
          <el-option :value="3" label="未来 3 天" />
          <el-option :value="7" label="未来 7 天" />
        </el-select>
      </div>

      <div class="toolbar-right">
        <el-tag type="success">{{ sceneTitle }}</el-tag>
        <el-tag :type="autoRefresh ? 'primary' : 'info'">
          {{ autoRefresh ? '自动刷新开启' : '自动刷新关闭' }}
        </el-tag>
        <el-tag :type="modelSummary ? 'warning' : 'info'">
          {{ modelSummary ? `${modelSummary.modelName} · ${modelSummary.modelVersion}` : '平台基线模型' }}
        </el-tag>

        <el-tag v-if="readonly" type="info" effect="plain">游客只读</el-tag>

        <input
          ref="fileInputRef"
          type="file"
          accept=".json,application/json"
          class="hidden-input"
          @change="handleFileChange"
        />

        <el-button :loading="loading || modelLoading" :disabled="readonly" @click="openFilePicker">导入模型</el-button>
        <el-button
          v-if="modelSummary"
          :loading="modelLoading"
          type="danger"
          plain
          :disabled="readonly"
          @click="$emit('remove-model')"
        >
          移除模型
        </el-button>
        <el-button :loading="loading" :disabled="readonly" @click="$emit('toggle-auto-refresh')">
          {{ autoRefresh ? '停止自动刷新' : '开启自动刷新' }}
        </el-button>
        <el-button type="primary" :loading="loading" @click="$emit('refresh')">刷新孪生数据</el-button>
      </div>
    </div>

  </el-card>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  mode: {
    type: String,
    default: 'realtime',
  },
  futureDays: {
    type: Number,
    default: 3,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  modelLoading: {
    type: Boolean,
    default: false,
  },
  autoRefresh: {
    type: Boolean,
    default: true,
  },
  sceneTitle: {
    type: String,
    default: '实时生长态势',
  },
  modelSummary: {
    type: Object,
    default: null,
  },
  readonly: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'refresh',
  'update:mode',
  'update:futureDays',
  'toggle-auto-refresh',
  'import-model',
  'remove-model',
])

const fileInputRef = ref(null)

const modeOptions = [
  { label: '实时模式', value: 'realtime' },
  { label: '预测模式', value: 'predict' },
]

function openFilePicker() {
  if (props.readonly) return
  fileInputRef.value?.click()
}

function handleFileChange(event) {
  const [file] = event.target.files || []
  if (file) {
    emit('import-model', file)
  }
  event.target.value = ''
}
</script>

<style scoped>
.toolbar-card {
  border: none;
  border-radius: 8px;
}

.toolbar-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-title {
  font-size: 18px;
  font-weight: 700;
  color: #1f2d3d;
}

.toolbar-subtitle {
  color: #7a8799;
  font-size: 13px;
  margin-top: 4px;
}

.hidden-input {
  display: none;
}

@media (max-width: 640px) {
  .toolbar-card :deep(.el-card__body) {
    padding: 16px;
  }

  .toolbar-left,
  .toolbar-right {
    width: 100%;
  }

  .toolbar-right :deep(.el-button) {
    margin-left: 0;
  }

}
</style>
