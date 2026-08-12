<template>
  <div class="mobile-page">
    <div class="phone-shell">
      <div class="phone-status">
        <span>09:41</span>
        <span>5G · 92%</span>
      </div>

      <el-alert
        v-if="requestedBatch && !currentRecord"
        type="warning"
        :closable="false"
        show-icon
        title="未找到对应批次记录"
        description="当前批次可能尚未生成追溯码，或本地追溯记录已被清理，页面已回退到最新可用结果。"
      />

      <section class="hero-card">
        <div class="hero-top">
          <div>
            <p class="hero-kicker">Tea Result</p>
            <h1>鲜叶检测结果</h1>
          </div>
          <el-tag :type="gradeTagType" effect="dark">{{ qualityLevel }}</el-tag>
        </div>

        <div class="score-row">
          <div class="score-block">
            <strong>{{ qualityScore }}</strong>
            <span>综合评分</span>
          </div>
          <div class="hero-meta">
            <span>批次 {{ batchNo }}</span>
            <span>{{ sampleTime }}</span>
          </div>
        </div>

        <div class="summary-panel">
          <div class="summary-item">
            <span>推荐用途</span>
            <strong>{{ usageRecommendation }}</strong>
          </div>
          <div class="summary-item">
            <span>采样区域</span>
            <strong>{{ nodeName }}</strong>
          </div>
          <div class="summary-item">
            <span>风险状态</span>
            <strong>{{ riskLabel }}</strong>
          </div>
        </div>
      </section>

      <section class="section-card">
        <div class="section-head">
          <h2>结果解读</h2>
          <span>{{ gradeDescription }}</span>
        </div>
        <p class="section-text">{{ resultExplanation }}</p>
        <div class="chip-list">
          <span v-for="item in highlightTags" :key="item" class="chip">{{ item }}</span>
        </div>
      </section>

      <section class="section-card">
        <div class="section-head">
          <h2>环境快照</h2>
          <span>{{ latestMetricTime }}</span>
        </div>
        <div class="metric-grid">
          <article v-for="item in visibleSensorItems" :key="item.name" class="metric-card">
            <span>{{ item.name }}</span>
            <strong>{{ item.value }} {{ item.unit }}</strong>
            <em :class="item.status">{{ item.status === 'warning' ? '预警' : '正常' }}</em>
          </article>
        </div>
      </section>

      <section class="section-card">
        <div class="section-head">
          <h2>处理建议</h2>
          <span>按当前结果生成</span>
        </div>
        <div class="recommend-list">
          <article v-for="item in actionSuggestions" :key="item.title" class="recommend-card">
            <strong>{{ item.title }}</strong>
            <p>{{ item.detail }}</p>
          </article>
        </div>
      </section>

      <section class="section-card">
        <div class="section-head">
          <h2>告警与风险</h2>
          <span>{{ recentAlerts.length }} 条</span>
        </div>
        <div v-if="recentAlerts.length" class="alert-list">
          <article v-for="item in recentAlerts" :key="`${item.time}-${item.msg}`" class="alert-card">
            <strong>{{ item.time }}</strong>
            <p>{{ item.msg }}</p>
          </article>
        </div>
        <div v-else class="empty-box">当前没有新增异常告警，可按标准流程进入收储或加工环节。</div>
      </section>

      <section class="section-card">
        <div class="section-head">
          <h2>追溯摘要</h2>
          <span>移动端查看</span>
        </div>
        <div class="trace-list">
          <div class="trace-item">
            <span>批次编号</span>
            <strong>{{ batchNo }}</strong>
          </div>
          <div class="trace-item">
            <span>原料来源</span>
            <strong>{{ nodeName }}</strong>
          </div>
          <div class="trace-item">
            <span>建议流向</span>
            <strong>{{ usageRecommendation }}</strong>
          </div>
          <div class="trace-item">
            <span>在线设备</span>
            <strong>{{ onlineDeviceText }}</strong>
          </div>
        </div>
      </section>

      <div class="bottom-actions">
        <el-button plain @click="router.push('/traceability')">查看追溯</el-button>
        <el-button plain @click="router.push('/history')">历史记录</el-button>
        <el-button type="primary" @click="router.push('/home')">进入系统</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMonitorStore } from '@/stores/monitorStore'
import { findTraceabilityRecord, getLatestTraceabilityRecord } from '@/utils/traceability'

const route = useRoute()
const router = useRouter()
const store = useMonitorStore()

const requestedBatch = computed(() => String(route.query.batch || ''))

const currentRecord = computed(() => {
  if (requestedBatch.value) {
    return findTraceabilityRecord(requestedBatch.value) || null
  }
  return getLatestTraceabilityRecord()
})

const visibleSensorItems = computed(() => {
  if (Array.isArray(currentRecord.value?.sensorTable) && currentRecord.value.sensorTable.length) {
    return currentRecord.value.sensorTable.slice(0, 6)
  }
  return Array.isArray(store.sensorTableData) ? store.sensorTableData.slice(0, 6) : []
})

const recentAlerts = computed(() => {
  if (Array.isArray(currentRecord.value?.alarmLogs)) {
    return currentRecord.value.alarmLogs.slice(0, 3)
  }
  return Array.isArray(store.alarmLogs) ? store.alarmLogs.slice(0, 3) : []
})

const onlineDevices = computed(() =>
  (
    Array.isArray(currentRecord.value?.deviceSummary)
      ? currentRecord.value.deviceSummary
      : Array.isArray(store.deviceSummary)
        ? store.deviceSummary
        : []
  ).filter((item) => item.online).length
)

const totalDevices = computed(() =>
  Array.isArray(currentRecord.value?.deviceSummary)
    ? currentRecord.value.deviceSummary.length
    : store.deviceSummary?.length || 0
)

const latestMetricTime = computed(() => {
  if (currentRecord.value?.sampleTime) return currentRecord.value.sampleTime
  const list = store.historyData?.times || []
  return list.length ? list[list.length - 1] : '--'
})

const latestMetrics = computed(() => {
  const history = store.historyData || {}
  const last = (key, fallback = 0) => {
    const list = Array.isArray(history[key]) ? history[key] : []
    return list.length ? Number(list[list.length - 1] || fallback) : fallback
  }
  return {
    temp: last('temp'),
    hum: last('hum'),
    light: last('light'),
    rain: last('rain'),
    wind: last('wind'),
    co2: last('co2'),
  }
})

const sampleTime = computed(() => {
  if (currentRecord.value?.sampleTime) return currentRecord.value.sampleTime
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const hh = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${d} ${hh}:${mm}`
})

const batchNo = computed(() => {
  if (currentRecord.value?.batchNo) return currentRecord.value.batchNo
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `TG-${y}${m}${d}-A01`
})

const nodeName = computed(() => currentRecord.value?.origin || store.deviceSummary?.[0]?.name || '茶园A区1号监测点')

const qualityScore = computed(() => {
  if (currentRecord.value?.qualityScore) return Number(currentRecord.value.qualityScore)
  const { temp, hum, light, rain, wind, co2 } = latestMetrics.value
  let score = 88

  if (temp > 34 || temp < 8) score -= 8
  if (hum > 90 || hum < 45) score -= 6
  if (light > 9000) score -= 4
  if (rain > 15) score -= 5
  if (wind > 8) score -= 4
  if (co2 > 1500) score -= 5
  if (recentAlerts.value.length >= 2) score -= 4

  return Math.max(62, Math.min(96, Math.round(score)))
})

const qualityLevel = computed(() => {
  if (qualityScore.value >= 90) return '一级鲜叶'
  if (qualityScore.value >= 82) return '二级鲜叶'
  if (qualityScore.value >= 72) return '三级鲜叶'
  return '待复核'
})

const gradeTagType = computed(() => {
  if (qualityScore.value >= 90) return 'success'
  if (qualityScore.value >= 82) return 'warning'
  if (qualityScore.value >= 72) return 'info'
  return 'danger'
})

const usageRecommendation = computed(() => {
  if (currentRecord.value?.recommendation) return currentRecord.value.recommendation
  if (qualityScore.value >= 90) return '优先进入名优茶加工'
  if (qualityScore.value >= 82) return '适合工夫茶与拼配加工'
  if (qualityScore.value >= 72) return '适合茶饮原料与综合利用'
  return '建议人工复核后再分流'
})

const riskLabel = computed(() => {
  if (!recentAlerts.value.length) return '低风险'
  if (recentAlerts.value.length === 1) return '中等风险'
  return '需关注'
})

const gradeDescription = computed(() => {
  if (qualityScore.value >= 90) return '品质较优'
  if (qualityScore.value >= 82) return '可稳定利用'
  if (qualityScore.value >= 72) return '建议分级处理'
  return '需人工复核'
})

const resultExplanation = computed(() => {
  if (currentRecord.value?.notes) {
    return currentRecord.value.notes
  }
  if (qualityScore.value >= 90) {
    return '当前环境指标整体平稳，鲜叶活性和加工价值较好，适合优先导入高值化加工链。'
  }
  if (qualityScore.value >= 82) {
    return '当前样本可满足常规加工和拼配利用要求，建议结合批次分级结果进行用途分流。'
  }
  if (qualityScore.value >= 72) {
    return '当前结果更适合进入茶饮原料或综合利用通道，建议关注采后周转和加工窗口。'
  }
  return '当前环境或样本波动较大，建议先做人工复核，再决定是否进入收储和加工环节。'
})

const highlightTags = computed(() => {
  const tags = [qualityLevel.value, usageRecommendation.value]
  if (latestMetrics.value.temp > 30) tags.push('温度偏高')
  if (latestMetrics.value.hum > 85) tags.push('湿度偏高')
  if (recentAlerts.value.length) tags.push('存在告警记录')
  if (!recentAlerts.value.length) tags.push('环境稳定')
  return tags
})

const actionSuggestions = computed(() => {
  const suggestions = []

  if (qualityScore.value >= 90) {
    suggestions.push({
      title: '优先高值化加工',
      detail: '建议优先进入名优茶或高等级产品线，尽量缩短鲜叶等待时间，避免品质回落。',
    })
  } else if (qualityScore.value >= 82) {
    suggestions.push({
      title: '进行批次分级',
      detail: '建议结合人工拣剔和批次复核，将较优部分保留在工夫茶或中高等级加工链路中。',
    })
  } else {
    suggestions.push({
      title: '转入综合利用通道',
      detail: '建议重点考虑茶饮原料、拼配、袋泡或其他综合利用方向，控制原料周转时间。',
    })
  }

  suggestions.push({
    title: '关注环境告警',
    detail: recentAlerts.value.length
      ? '当前存在环境告警记录，建议先核对采样点设备状态和人工巡检结果。'
      : '当前未发现新增异常告警，可按标准流程继续流转。',
  })

  suggestions.push({
    title: '同步追溯记录',
    detail: '建议将当前批次结果与来源地块、检测时间和推荐用途同步到追溯链路中，便于后续查询。',
  })

  return suggestions
})

const onlineDeviceText = computed(() => `${onlineDevices.value}/${totalDevices.value} 在线`)
</script>

<style scoped>
.mobile-page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  padding: 20px 12px 40px;
  background:
    radial-gradient(circle at top, rgba(58, 126, 86, 0.16), transparent 28%),
    linear-gradient(180deg, #eef5ef 0%, #f7faf8 100%);
}

.phone-shell {
  width: 100%;
  max-width: 390px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px;
  border-radius: 32px;
  background: #0f1b16;
  box-shadow: 0 24px 70px rgba(15, 27, 22, 0.18);
}

.phone-status {
  display: flex;
  justify-content: space-between;
  padding: 2px 8px 0;
  color: rgba(255, 255, 255, 0.88);
  font-size: 12px;
}

.hero-card,
.section-card {
  border-radius: 24px;
  background: #ffffff;
}

.hero-card {
  padding: 18px 18px 16px;
  background:
    radial-gradient(circle at top right, rgba(211, 181, 112, 0.18), transparent 24%),
    linear-gradient(145deg, #194a33 0%, #205c3d 60%, #2b724a 100%);
  color: #f7fbf7;
}

.hero-top,
.section-head,
.score-row,
.trace-item {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.hero-kicker {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.72);
}

.hero-card h1,
.section-head h2 {
  margin: 0;
}

.hero-card h1 {
  font-size: 24px;
}

.score-row {
  align-items: flex-end;
  margin-top: 18px;
}

.score-block strong {
  display: block;
  font-size: 42px;
  line-height: 1;
}

.score-block span,
.hero-meta span,
.section-head span,
.summary-item span,
.metric-card span,
.trace-item span {
  color: rgba(255, 255, 255, 0.76);
  font-size: 12px;
}

.hero-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.summary-panel {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}

.summary-item {
  padding: 12px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.12);
}

.summary-item strong {
  display: block;
  margin-top: 8px;
  color: #fff;
  font-size: 14px;
  line-height: 1.5;
}

.section-card {
  padding: 16px;
}

.section-head {
  align-items: center;
  margin-bottom: 12px;
}

.section-head h2 {
  font-size: 17px;
  color: #17392a;
}

.section-head span {
  color: #738076;
}

.section-text {
  margin: 0;
  line-height: 1.8;
  color: #5d695f;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.chip {
  padding: 6px 10px;
  border-radius: 999px;
  background: #edf5ee;
  color: #2b5a3e;
  font-size: 12px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.metric-card,
.recommend-card,
.alert-card,
.trace-item {
  padding: 12px;
  border-radius: 18px;
  background: #f8faf7;
  border: 1px solid #e8eee5;
}

.metric-card strong,
.trace-item strong {
  display: block;
  margin: 8px 0 6px;
  color: #17392a;
  font-size: 14px;
}

.metric-card em {
  font-style: normal;
  font-size: 12px;
}

.metric-card em.normal {
  color: #2e8b57;
}

.metric-card em.warning {
  color: #c07a23;
}

.recommend-list,
.alert-list,
.trace-list {
  display: grid;
  gap: 10px;
}

.recommend-card strong,
.alert-card strong {
  color: #17392a;
}

.recommend-card p,
.alert-card p {
  margin: 8px 0 0;
  color: #5e695f;
  line-height: 1.7;
}

.empty-box {
  padding: 14px;
  border-radius: 18px;
  background: #f8faf7;
  color: #5d695f;
  line-height: 1.8;
}

.bottom-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.bottom-actions :deep(.el-button) {
  min-height: 42px;
  border-radius: 14px;
}
</style>
