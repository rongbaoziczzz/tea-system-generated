<template>
  <el-row :gutter="16">
    <el-col v-for="card in cards" :key="card.key" :xs="12" :sm="12" :lg="6">
      <el-card shadow="hover" class="stat-card">
        <div class="stat-title">{{ card.title }}</div>
        <div class="stat-value">
          {{ card.value }}<span class="suffix">{{ card.suffix }}</span>
        </div>
        <div class="stat-desc">{{ card.desc }}</div>
      </el-card>
    </el-col>
  </el-row>
</template>

<script setup>
defineProps({
  cards: {
    type: Array,
    default: () => [],
  },
})
</script>

<style scoped>
.stat-card {
  min-height: 126px;
  margin-bottom: 16px;
  border-radius: 8px;
  border: none;
}

.stat-title {
  color: #7a8799;
  font-size: 13px;
}

.stat-value {
  margin-top: 10px;
  font-size: 28px;
  font-weight: 700;
  color: #203040;
}

.suffix {
  font-size: 14px;
  margin-left: 4px;
  color: #7a8799;
}

.stat-desc {
  margin-top: 10px;
  color: #95a0b2;
  font-size: 12px;
}

@media (max-width: 640px) {
  .stat-card {
    min-height: 112px;
    margin-bottom: 12px;
  }

  .stat-card :deep(.el-card__body) {
    padding: 14px;
  }

  .stat-value {
    margin-top: 8px;
    font-size: 24px;
  }

  .stat-desc {
    margin-top: 8px;
    line-height: 1.45;
  }
}
</style>
