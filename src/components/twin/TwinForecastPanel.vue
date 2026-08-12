<template>
  <el-card shadow="never" class="panel-card">
    <template #header>
      <div class="panel-header">
        <span>模型预测</span>
        <el-button size="small" type="primary" @click="$emit('predict')">重新预测</el-button>
      </div>
    </template>

    <div class="model-box">
      <div class="model-title">当前数据链路</div>
      <template v-if="modelSummary">
        <div class="model-name">后端传感器模型</div>
        <div class="model-meta">{{ modelSummary.modelVersion }} · {{ modelSummary.importedAt }}</div>
        <div class="model-desc">已加载训练模型，实时预测优先使用数据库传感器数据与后端计算结果。</div>
      </template>
      <template v-else>
        <div class="model-desc">当前使用后端传感器生长指数模型，结果来自数据库中的真实历史记录。</div>
      </template>
    </div>

    <el-empty v-if="!forecast" description="暂无预测结果" />

    <template v-else>
      <div class="forecast-main">
        <div>
          <div class="forecast-label">未来 {{ forecast.futureDays }} 天鲜叶预测</div>
          <div class="forecast-value">
            {{ forecast.predictedFreshLeafMass }}<span>指数分</span>
          </div>
        </div>
        <el-tag :type="riskTypeMap[forecast.riskLevel] || 'info'">
          {{ riskLabelMap[forecast.riskLevel] || forecast.riskLevel }}
        </el-tag>
      </div>

      <div class="confidence-row">
        <div>预测置信度</div>
        <el-progress :percentage="Math.round((forecast.confidence || 0) * 100)" />
      </div>

      <div class="state-grid">
        <div class="state-item">
          <span>长势状态</span>
          <strong>{{ forecast.growthState || '--' }}</strong>
        </div>
        <div class="state-item">
          <span>预测增速</span>
          <strong>{{ forecast.predictedGrowthRate || '--' }}</strong>
        </div>
      </div>

      <div class="action-box">{{ forecast.recommendedAction }}</div>

      <el-divider>影响因子</el-divider>
      <div v-for="item in forecast.topFactors || []" :key="item.name" class="factor-row">
        <span>{{ item.name }}</span>
        <span>{{ Math.round(item.weight * 100) }}%</span>
      </div>

      <el-divider>模型信息</el-divider>
      <div class="meta-row"><span>结果来源</span><span>{{ sourceLabelMap[forecast.source] || forecast.source }}</span></div>
      <div class="meta-row"><span>模型版本</span><span>{{ forecast.modelVersion }}</span></div>
      <div class="meta-row"><span>更新时间</span><span>{{ forecast.updatedAt }}</span></div>
    </template>
  </el-card>
</template>

<script setup>
defineProps({
  forecast: {
    type: Object,
    default: null,
  },
  modelSummary: {
    type: Object,
    default: null,
  },
})

defineEmits(['predict'])

const riskTypeMap = {
  low: 'success',
  medium: 'warning',
  high: 'danger',
}

const riskLabelMap = {
  low: '低风险',
  medium: '中风险',
  high: '高风险',
}

const sourceLabelMap = {
  'imported-model': '导入训练模型',
  'mock-baseline': '平台基线模型',
  'backend-sensor-model': '后端传感器模型',
}
</script>

<style scoped>
.panel-card {
  border: none;
  border-radius: 8px;
}

.panel-header,
.forecast-main,
.meta-row,
.factor-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.model-box {
  margin-bottom: 16px;
  background: #f8fbf7;
  border: 1px solid #e4f1e3;
  border-radius: 6px;
  padding: 12px;
}

.model-title {
  font-size: 12px;
  color: #7a8799;
}

.model-name {
  margin-top: 8px;
  font-size: 16px;
  font-weight: 700;
  color: #1f2d3d;
}

.model-meta,
.model-desc,
.forecast-label {
  color: #7a8799;
  font-size: 12px;
}

.model-desc {
  margin-top: 8px;
  line-height: 1.7;
}

.forecast-value {
  margin-top: 8px;
  font-size: 28px;
  font-weight: 700;
  color: #1f2d3d;
}

.forecast-value span {
  font-size: 13px;
  margin-left: 6px;
  color: #7a8799;
}

.confidence-row {
  margin-top: 16px;
}

.state-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}

.state-item {
  background: #f7fbf7;
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: #5f6c7b;
}

.action-box {
  margin-top: 14px;
  background: #f8fbf7;
  border: 1px solid #e4f1e3;
  border-radius: 6px;
  padding: 12px;
  color: #49605a;
  line-height: 1.7;
}

.factor-row,
.meta-row {
  color: #475569;
  margin-bottom: 8px;
}
</style>
