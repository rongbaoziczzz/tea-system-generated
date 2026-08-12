<template>
  <el-card shadow="never" class="panel-card">
    <template #header>
      <div class="panel-header">
        <span>对象档案</span>
        <el-tag type="success" v-if="plot?.realtime?.online">在线</el-tag>
        <el-tag type="info" v-else>离线</el-tag>
      </div>
    </template>

    <el-empty v-if="!plot" description="请选择地块" />

    <template v-else>
      <div class="panel-title">{{ plot.name }}</div>
      <div class="panel-subtitle">{{ plot.zone }} · {{ plot.teaVariety }}</div>

      <el-descriptions :column="2" border size="small" class="desc-box">
        <el-descriptions-item label="地块编号">{{ plot.id }}</el-descriptions-item>
        <el-descriptions-item label="面积">{{ formatMetric(plot.area, ' 亩') }}</el-descriptions-item>
        <el-descriptions-item label="生育阶段">{{ plot.growthStage }}</el-descriptions-item>
        <el-descriptions-item label="健康度">{{ formatMetric(plot.healthScore, ' 分') }}</el-descriptions-item>
        <el-descriptions-item label="生长指数">{{ formatMetric(plot.realtime.freshLeafIndex) }}</el-descriptions-item>
        <el-descriptions-item label="更新时间">{{ formatMetric(plot.realtime.lastUpdated) }}</el-descriptions-item>
      </el-descriptions>

      <div class="metric-grid">
        <div class="metric-item">
          <div class="metric-label">温度</div>
          <div class="metric-value">{{ formatMetric(plot.realtime.temperature, '℃') }}</div>
        </div>
        <div class="metric-item">
          <div class="metric-label">湿度</div>
          <div class="metric-value">{{ formatMetric(plot.realtime.humidity, '%') }}</div>
        </div>
        <div class="metric-item">
          <div class="metric-label">土壤水分</div>
          <div class="metric-value">{{ formatMetric(plot.realtime.soilMoisture, '%') }}</div>
        </div>
        <div class="metric-item">
          <div class="metric-label">叶色指数</div>
          <div class="metric-value">{{ formatMetric(plot.realtime.leafColorIndex) }}</div>
        </div>
      </div>

      <el-divider>预测映射状态</el-divider>
      <div class="device-row">
        <div>预测长势</div>
        <div>{{ forecast?.growthState || '--' }}</div>
      </div>
      <div class="device-row">
        <div>冠层宽度</div>
        <div>{{ forecast?.predictedCanopyWidth || '--' }}</div>
      </div>
      <div class="device-row">
        <div>叶片密度</div>
        <div>{{ forecast?.predictedLeafDensity || '--' }}</div>
      </div>

      <el-divider>感知层状态</el-divider>
      <div class="device-row">
        <div>网关状态</div>
        <div>{{ detail?.deviceStatus?.gateway || '--' }}</div>
      </div>
      <div class="device-row">
        <div>传感器数量</div>
        <div>{{ detail?.deviceStatus?.sensorCount || '--' }}</div>
      </div>
      <div class="device-row">
        <div>异常传感器</div>
        <div>{{ detail?.deviceStatus?.abnormalSensors || 0 }}</div>
      </div>
    </template>
  </el-card>
</template>

<script setup>
defineProps({
  plot: {
    type: Object,
    default: null,
  },
  detail: {
    type: Object,
    default: null,
  },
  forecast: {
    type: Object,
    default: null,
  },
})

function formatMetric(value, suffix = '') {
  return value === null || value === undefined || value === '' ? '暂无数据' : `${value}${suffix}`
}
</script>

<style scoped>
.panel-card {
  border: none;
  border-radius: 8px;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 18px;
  font-weight: 700;
  color: #1f2d3d;
}

.panel-subtitle {
  margin-top: 4px;
  color: #7a8799;
  font-size: 13px;
}

.desc-box {
  margin-top: 14px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.metric-item {
  border-radius: 6px;
  background: #f7fbf7;
  padding: 12px;
}

.metric-label {
  font-size: 12px;
  color: #7a8799;
}

.metric-value {
  margin-top: 8px;
  font-weight: 700;
  font-size: 18px;
  color: #203040;
}

.device-row {
  display: flex;
  justify-content: space-between;
  color: #475569;
  margin-bottom: 8px;
}
</style>
