<template>
  <el-card shadow="never" class="timeline-card">
    <template #header>
      <div class="timeline-header">
        <span>时间维度</span>
        <span class="timeline-desc">在当前、未来 1 天、3 天、7 天之间切换同一地块的模型状态。</span>
      </div>
    </template>

    <el-radio-group :model-value="value" @change="$emit('update:value', $event)">
      <el-radio-button v-for="item in items" :key="item.key" :value="item.key">
        {{ item.label }}
      </el-radio-button>
    </el-radio-group>
  </el-card>
</template>

<script setup>
defineProps({
  items: {
    type: Array,
    default: () => [],
  },
  value: {
    type: String,
    default: '3d',
  },
})

defineEmits(['update:value'])
</script>

<style scoped>
.timeline-card {
  border: none;
  border-radius: 8px;
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.timeline-desc {
  color: #7a8799;
  font-size: 12px;
}
</style>
