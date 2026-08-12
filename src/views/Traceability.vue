<template>
  <div class="trace-page">
    <el-card shadow="never" class="hero-card">
      <div class="hero">
        <div>
          <p class="eyebrow">Traceability Workspace</p>
          <h2>质量追溯中心</h2>
          <p class="hero-copy">
            以批次为主线串联鲜叶来源、加工节点、环境快照、质量判断和扫码结果页，形成可回看、可展示、可留档的追溯档案。
          </p>
        </div>
        <div class="hero-actions">
          <el-button @click="previewMobileResult">预览扫码结果页</el-button>
          <el-tag v-if="monitorStore.isVisitor" type="info" effect="plain">游客只读</el-tag>
          <el-button type="primary" :disabled="monitorStore.isVisitor" @click="generate">生成批次追溯档案</el-button>
        </div>
      </div>

      <div class="hero-tags">
        <el-tag effect="plain" type="success">累计档案 {{ records.length }} 份</el-tag>
        <el-tag effect="plain" type="warning">当前评分 {{ qualityScore }} 分</el-tag>
        <el-tag effect="plain" :type="riskTagType">{{ riskLabel }}</el-tag>
        <el-tag effect="plain">最近采样 {{ latestSampleTime }}</el-tag>
      </div>
    </el-card>

    <el-row :gutter="16" class="metric-row equal-card-row">
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="追溯批次数" :value="records.length" />
          <div class="metric-hint">已建立的批次档案</div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="在线设备" :value="onlineDevices" />
          <div class="metric-hint">共 {{ totalDevices }} 台设备</div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="最近告警" :value="recentAlerts.length" />
          <div class="metric-hint">最近 5 条异常提示</div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="环境评分" :value="qualityScore" />
          <div class="metric-hint">{{ qualitySuggestion }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="content-grid">
      <el-col :xs="24" :xl="11">
        <el-card shadow="hover" class="section-card">
          <template #header>
            <div class="section-header">
              <div>
                <h3>批次建档</h3>
                <p>建立一条完整批次档案，后续二维码和移动端结果页都会直接复用这份信息。</p>
              </div>
            </div>
          </template>

          <el-form :model="form" label-width="98px">
            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="批次编号">
                  <el-input v-model="form.batchNo" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="采样时间">
                  <el-input v-model="form.sampleTime" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="来源地块">
                  <el-select
                    v-model="form.origin"
                    filterable
                    allow-create
                    default-first-option
                    style="width: 100%"
                  >
                    <el-option v-for="item in originOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="茶类品种">
                  <el-input v-model="form.variety" placeholder="如 龙井群体种 / 福鼎大白 / 金观音" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="加工阶段">
                  <el-select v-model="form.process" style="width: 100%">
                    <el-option v-for="item in processOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="批次等级">
                  <el-select v-model="form.quality" style="width: 100%">
                    <el-option v-for="item in qualityOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
            </el-row>

            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="负责人">
                  <el-input v-model="form.owner" placeholder="如 巡园组 / 初制班长 / 质检员" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="去向建议">
                  <el-input v-model="form.recommendation" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-row :gutter="12">
              <el-col :span="12">
                <el-form-item label="鲜叶重量">
                  <el-input v-model="form.freshWeight" placeholder="如 360kg" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="含水判断">
                  <el-input v-model="form.moisture" placeholder="如 偏嫩偏润 / 适中 / 偏干" />
                </el-form-item>
              </el-col>
            </el-row>

            <el-form-item label="追溯说明">
              <el-input
                v-model="form.notes"
                type="textarea"
                :rows="3"
                placeholder="补充当前批次的采摘说明、加工安排、异常备注或质检结论。"
              />
            </el-form-item>

            <el-form-item label="验收要点">
              <el-input
                v-model="form.acceptance"
                type="textarea"
                :rows="2"
                placeholder="如 鲜叶完整率、含杂率、入厂时效、做青/杀青条件等。"
              />
            </el-form-item>

            <div class="actions">
              <el-button type="primary" :disabled="monitorStore.isVisitor" @click="generate">保存追溯档案</el-button>
              <el-button :disabled="monitorStore.isVisitor" @click="fillFromTemplate('green')">套用绿茶模板</el-button>
              <el-button :disabled="monitorStore.isVisitor" @click="fillFromTemplate('black')">套用红茶模板</el-button>
              <el-button @click="exportExcel">导出台账</el-button>
            </div>
          </el-form>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="13">
        <div class="side-stack">
          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>扫码结果预览</h3>
                  <p>二维码会指向该批次的移动端结果页，适合展示给管理端、现场人员或访客查看。</p>
                </div>
              </div>
            </template>

            <div class="qr-box">
              <QRCodeVue :value="qrValue" :size="200" level="H" />
              <div class="qr-meta">
                <h4>{{ form.batchNo }}</h4>
                <p>来源地块：{{ form.origin }}</p>
                <p>加工阶段：{{ form.process }}</p>
                <p>批次等级：{{ form.quality }}</p>
                <p>评分：{{ qualityScore }} 分 · {{ riskLabel }}</p>
                <p class="break-all">扫码地址：{{ qrValue }}</p>
                <div class="link-actions">
                  <el-button link type="primary" @click="previewMobileResult">查看移动端结果页</el-button>
                </div>
              </div>
            </div>
          </el-card>

          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>质量诊断与环境快照</h3>
                  <p>将当前监测数据直接纳入追溯档案，方便回看当时环境状态。</p>
                </div>
              </div>
            </template>

            <div class="diagnostic-grid">
              <div class="diagnostic-card">
                <span>综合评分</span>
                <strong>{{ qualityScore }}</strong>
                <p>{{ qualitySuggestion }}</p>
              </div>
              <div class="diagnostic-card">
                <span>风险等级</span>
                <strong>{{ riskLabel }}</strong>
                <p>{{ riskSummary }}</p>
              </div>
              <div class="diagnostic-card">
                <span>最近采样</span>
                <strong>{{ latestSampleTime }}</strong>
                <p>将写入该批次追溯快照</p>
              </div>
            </div>

            <el-table :data="sensorSnapshotRows" size="small" stripe>
              <el-table-column prop="name" label="指标" width="120" />
              <el-table-column prop="value" label="当前值" width="120" />
              <el-table-column prop="unit" label="单位" width="90" />
              <el-table-column prop="comment" label="判断" min-width="180" />
            </el-table>
          </el-card>

          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>追溯链路建议</h3>
                  <p>用更接近实际业务的节点方式描述当前批次是如何被记录和流转的。</p>
                </div>
              </div>
            </template>

            <el-steps direction="vertical" :active="4" finish-status="success">
              <el-step
                v-for="item in traceSteps"
                :key="item.title"
                :title="item.title"
                :description="item.description"
              />
            </el-steps>
          </el-card>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :xl="10">
        <el-card shadow="hover" class="section-card">
          <template #header>
            <div class="section-header">
              <div>
                <h3>异常与处置提示</h3>
                <p>最近告警会同步进入批次档案，用于后续复盘和展示。</p>
              </div>
            </div>
          </template>

          <div v-if="recentAlerts.length" class="alert-list">
            <div v-for="(item, index) in recentAlerts" :key="index" class="alert-card">
              <div class="alert-title">{{ item.title || item.message || `告警 ${index + 1}` }}</div>
              <p>{{ item.detail || item.content || '建议尽快复核该时段监测条件。' }}</p>
            </div>
          </div>
          <el-empty v-else description="当前没有明显异常告警，可正常生成追溯档案。" />
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="14">
        <el-card shadow="hover" class="section-card">
          <template #header>
            <div class="section-header">
              <div>
                <h3>追溯档案台账</h3>
                <p>保存后的档案可直接回查、导出和跳转到对应扫码结果页。</p>
              </div>
              <el-tag type="info">{{ records.length }} 条</el-tag>
            </div>
          </template>

          <el-table :data="records" stripe>
            <el-table-column prop="batchNo" label="批次编号" min-width="150" />
            <el-table-column prop="origin" label="来源地块" min-width="160" />
            <el-table-column prop="process" label="加工阶段" min-width="140" />
            <el-table-column prop="quality" label="等级" width="100" />
            <el-table-column prop="recommendation" label="去向建议" min-width="180" show-overflow-tooltip />
            <el-table-column prop="sampleTime" label="采样时间" min-width="160" />
            <el-table-column label="操作" width="150">
              <template #default="{ row }">
                <el-button link type="primary" @click="loadRecord(row)">载入</el-button>
                <el-button link type="success" @click="openRowMobileResult(row)">查看</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import QRCodeVue from 'qrcode.vue'
import * as XLSX from 'xlsx'
import { addLog } from '@/utils/logger'
import { useMonitorStore } from '@/stores/monitorStore'
import { buildTraceabilityUrl, getTraceabilityRecords, saveTraceabilityRecord } from '@/utils/traceability'

const route = useRoute()
const router = useRouter()
const monitorStore = useMonitorStore()

const processOptions = [
  '鲜叶采收',
  '摊放待制',
  '杀青准备',
  '揉捻与做形',
  '发酵控制',
  '干燥复火',
  '质检分级',
  '仓储待出库',
]

const qualityOptions = ['特优', '优级', '一级', '二级', '待复核']

function buildDefaultBatchNo() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `TG-${y}${m}${d}-A01`
}

function buildDefaultOrigin() {
  return monitorStore.deviceSummary?.[0]?.name || 'A区示范茶园'
}

function buildDefaultRecommendation() {
  return '建议优先进入标准化加工线，并保留本批次质量复核记录'
}

function latestHistoryTime() {
  const list = monitorStore.historyData?.times || []
  return list.length ? list[list.length - 1] : new Date().toLocaleString()
}

function createDefaultForm() {
  return {
    batchNo: buildDefaultBatchNo(),
    sampleTime: latestHistoryTime(),
    origin: buildDefaultOrigin(),
    variety: '龙井群体种',
    process: '鲜叶采收',
    quality: '优级',
    owner: '现场质检员',
    recommendation: buildDefaultRecommendation(),
    freshWeight: '320kg',
    moisture: '适中',
    notes: '本批次默认采用当前监测环境快照生成追溯档案，可用于后续扫码展示和批次复盘。',
    acceptance: '鲜叶完整率、含杂率和入厂时效满足生产要求后进入下一工序。',
  }
}

const form = reactive(createDefaultForm())
const records = ref(getTraceabilityRecords())

const originOptions = computed(() => {
  const bases = (monitorStore.deviceSummary || []).map((item) => item.name).filter(Boolean)
  return [...new Set([buildDefaultOrigin(), ...bases])]
})

const onlineDevices = computed(
  () => (monitorStore.deviceSummary || []).filter((item) => item.status === 'online').length
)
const totalDevices = computed(() => (monitorStore.deviceSummary || []).length)
const recentAlerts = computed(() => (monitorStore.alarmLogs || []).slice(0, 5))
const latestSampleTime = computed(() => form.sampleTime || latestHistoryTime())

const sensorMetrics = computed(() => {
  const rows = Array.isArray(monitorStore.sensorTableData) ? monitorStore.sensorTableData : []
  return rows.map((item) => ({
    ...item,
    numericValue: Number(item.value),
  }))
})

const qualityScore = computed(() => {
  const temp = findMetricValue(['温度', '气温'], 26)
  const hum = findMetricValue(['湿度', '相对湿度'], 72)
  const light = findMetricValue(['光照', '光照强度'], 4200)
  const co2 = findMetricValue(['CO2', '二氧化碳'], 540)
  let score = 90
  if (temp > 32 || temp < 10) score -= 8
  if (hum > 88 || hum < 48) score -= 6
  if (light > 9500 || light < 800) score -= 4
  if (co2 > 1200) score -= 3
  if (recentAlerts.value.length >= 2) score -= 5
  return Math.max(60, Math.min(97, Math.round(score)))
})

const riskLabel = computed(() => {
  if (qualityScore.value >= 90) return '低风险'
  if (qualityScore.value >= 80) return '中风险'
  return '需重点复核'
})

const riskTagType = computed(() => {
  if (qualityScore.value >= 90) return 'success'
  if (qualityScore.value >= 80) return 'warning'
  return 'danger'
})

const qualitySuggestion = computed(() => {
  if (qualityScore.value >= 90) return '环境状态稳定，适合直接留样与建档。'
  if (qualityScore.value >= 80) return '建议增加人工复核，确认鲜叶状态后再流转。'
  return '建议优先复核环境异常、鲜叶完整率和加工衔接时效。'
})

const riskSummary = computed(() => {
  if (recentAlerts.value.length) {
    return `当前有 ${recentAlerts.value.length} 条近期告警，建议随档案一并留存。`
  }
  return '当前环境未见明显异常，可作为标准批次样本。'
})

const qrValue = computed(() => buildTraceabilityUrl(form.batchNo))

const sensorSnapshotRows = computed(() =>
  sensorMetrics.value.slice(0, 6).map((item) => ({
    name: item.name,
    value: item.value,
    unit: item.unit || '--',
    comment: metricComment(item.name, Number(item.value)),
  }))
)

const traceSteps = computed(() => [
  {
    title: '来源建档',
    description: `${form.origin} · ${form.variety || '待补充品种'} · 负责人 ${form.owner || '待指定'}`,
  },
  {
    title: '环境快照采集',
    description: `以 ${latestSampleTime.value} 的监测数据作为当前批次快照，评分 ${qualityScore.value} 分。`,
  },
  {
    title: '加工与质检登记',
    description: `${form.process} · 等级 ${form.quality} · 验收要点已写入档案。`,
  },
  {
    title: '扫码结果生成',
    description: '生成二维码并同步到移动端结果页，便于访客或现场人员扫码查看。',
  },
])

function findMetricValue(names, fallback) {
  const row = sensorMetrics.value.find((item) => names.includes(item.name))
  const value = Number(row?.value)
  return Number.isFinite(value) ? value : fallback
}

function metricComment(name, value) {
  if (!Number.isFinite(value)) return '当前指标未识别'
  if (name.includes('温')) {
    if (value > 32) return '温度偏高，需注意鲜叶失水和摊放时效'
    if (value < 10) return '温度偏低，注意采后环境稳定'
    return '温度处于常见采样区间'
  }
  if (name.includes('湿')) {
    if (value > 88) return '湿度偏高，注意闷黄和杂味风险'
    if (value < 48) return '湿度偏低，注意鲜叶失水过快'
    return '湿度较为平稳'
  }
  if (name.includes('光')) {
    if (value > 9500) return '光照较强，建议关注鲜叶失水与采后转运'
    return '光照条件可作为现场参考'
  }
  if (String(name).toUpperCase().includes('CO2')) {
    return value > 1200 ? 'CO2 偏高，建议核查环境通风' : 'CO2 处于可接受范围'
  }
  return '建议结合现场记录综合判断'
}

function buildSnapshot() {
  return {
    batchNo: form.batchNo,
    origin: form.origin,
    process: form.process,
    quality: form.quality,
    recommendation: form.recommendation,
    notes: form.notes,
    sampleTime: form.sampleTime || latestSampleTime.value,
    qualityScore: qualityScore.value,
    sensorTable: sensorSnapshotRows.value.map((item) => ({
      name: item.name,
      value: item.value,
      unit: item.unit,
      comment: item.comment,
    })),
    alarmLogs: Array.isArray(monitorStore.alarmLogs) ? monitorStore.alarmLogs.slice(0, 5) : [],
    deviceSummary: Array.isArray(monitorStore.deviceSummary) ? monitorStore.deviceSummary : [],
    historyTimes: monitorStore.historyData?.times || [],
    variety: form.variety,
    owner: form.owner,
    freshWeight: form.freshWeight,
    moisture: form.moisture,
    acceptance: form.acceptance,
  }
}

function reloadRecords() {
  records.value = getTraceabilityRecords()
}

function generate() {
  if (monitorStore.isVisitor) {
    ElMessage.warning('游客只能查看追溯档案，不能新建或修改批次。')
    return
  }
  if (!form.batchNo || !form.origin || !form.process || !form.quality) {
    ElMessage.warning('请补全批次编号、来源地块、加工阶段和批次等级后再保存。')
    return
  }

  saveTraceabilityRecord(buildSnapshot())
  reloadRecords()
  ElMessage.success('追溯档案已保存，并可用于扫码结果页展示。')
  addLog('质量追溯', '保存追溯档案', '追溯中心', form.batchNo)
}

function exportExcel() {
  const ws = XLSX.utils.json_to_sheet(records.value)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'traceability')
  XLSX.writeFile(wb, 'traceability-records.xlsx')
  addLog('质量追溯', '导出追溯台账', '追溯中心', 'traceability-records.xlsx')
}

function previewMobileResult() {
  router.push({
    path: '/mobile-result',
    query: { batch: form.batchNo },
  })
}

function openRowMobileResult(row) {
  router.push({
    path: '/mobile-result',
    query: { batch: row.batchNo },
  })
}

function loadRecord(row) {
  Object.assign(form, {
    ...createDefaultForm(),
    ...row,
    sampleTime: row.sampleTime || latestHistoryTime(),
  })
  ElMessage.success(`已载入批次 ${row.batchNo}。`)
}

function fillFromTemplate(type) {
  if (monitorStore.isVisitor) {
    ElMessage.warning('游客只能查看追溯档案，不能套用或修改模板。')
    return
  }
  if (type === 'green') {
    Object.assign(form, {
      ...form,
      process: '杀青准备',
      quality: '优级',
      recommendation: '建议进入名优绿茶加工线，优先做杀青与理条参数复核',
      acceptance: '杀青前鲜叶匀整、无明显红变，入厂衔接时间可控。',
      notes: '适用于绿茶类批次，重点关注鲜叶嫩度、摊放时间和杀青衔接。',
    })
    ElMessage.success('已套用绿茶追溯模板。')
    return
  }

  Object.assign(form, {
    ...form,
    process: '发酵控制',
    quality: '一级',
    recommendation: '建议进入红茶发酵线，并加强温湿度与香气节点记录',
    acceptance: '发酵前原料均匀，环境记录完整，香气与叶色变化可追溯。',
    notes: '适用于红茶类批次，重点记录揉捻、发酵和干燥过程的衔接情况。',
  })
  ElMessage.success('已套用红茶追溯模板。')
}

function applyDraftFromQuery() {
  const query = route.query || {}
  if (!Object.keys(query).length) return

  const origin = String(query.origin || '')
  const owner = String(query.owner || '')
  const process = String(query.process || '')
  const recommendation = String(query.recommendation || '')
  const notes = String(query.notes || '')
  const rawBatch = String(query.batch || '')

  Object.assign(form, {
    ...form,
    batchNo: rawBatch ? rawBatch.replace(/\s+/g, '-').slice(0, 40) : form.batchNo,
    origin: origin || form.origin,
    owner: owner || form.owner,
    process: process || form.process,
    recommendation: recommendation || form.recommendation,
    notes: notes || form.notes,
    sampleTime: latestHistoryTime(),
  })
}

onMounted(() => {
  applyDraftFromQuery()
})
</script>

<style scoped>
.trace-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.section-card {
  border-radius: 8px;
}

.hero,
.section-header,
.actions,
.hero-actions,
.hero-tags {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #7d8a6f;
}

.hero h2,
.section-header h3,
.qr-meta h4 {
  margin: 0;
}

.hero-copy,
.section-header p,
.metric-hint,
.qr-meta p,
.diagnostic-card p,
.alert-card p {
  margin: 8px 0 0;
  color: #5f6b63;
  line-height: 1.7;
}

.hero-tags {
  margin-top: 18px;
  justify-content: flex-start;
}

.metric-row {
  row-gap: 16px;
}

.metric-row > .el-col {
  display: flex;
}

.metric-card {
  width: 100%;
  height: 100%;
}

.content-grid {
  align-items: stretch;
}

.side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qr-box {
  display: flex;
  align-items: center;
  gap: 24px;
}

.qr-meta {
  flex: 1;
}

.break-all {
  word-break: break-all;
}

.diagnostic-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.diagnostic-card,
.alert-card {
  padding: 14px 16px;
  border-radius: 6px;
  background: linear-gradient(180deg, #f8fbf6 0%, #f2f7ef 100%);
  border: 1px solid #e5eedf;
}

.diagnostic-card span {
  display: block;
  font-size: 13px;
  color: #76826f;
}

.diagnostic-card strong {
  display: block;
  margin-top: 6px;
  font-size: 20px;
  color: #243127;
}

.alert-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.alert-title {
  font-weight: 600;
  color: #243127;
}

@media (max-width: 980px) {
  .qr-box,
  .hero,
  .section-header {
    flex-direction: column;
  }

  .diagnostic-grid {
    grid-template-columns: 1fr;
  }
}
</style>
