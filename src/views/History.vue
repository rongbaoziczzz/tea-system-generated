<template>
  <div class="history-container">
    <el-card shadow="never" class="history-card">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <h3><el-icon><Clock /></el-icon> 历史记录中心</h3>
            <el-tag v-if="collectorStatus" :type="collectorStatusType" effect="plain" class="live-tag">
              <span v-if="collectorStatus.running" class="dot"></span>{{ collectorStatusLabel }}
            </el-tag>
            <el-tag v-if="lastCollectSource" type="success" effect="plain">
              最近写入来源：{{ lastCollectSourceLabel }}
            </el-tag>
            <el-tag v-if="!store.demoMode" type="primary" effect="plain" class="live-tag">
              <span :class="['dot', { active: realtimePolling }]" />传感器实时同步
            </el-tag>
          </div>

          <div class="header-right">
            <el-date-picker
              v-model="searchDate"
              type="date"
              placeholder="选择日期"
              format="YYYY年MM月DD日"
              value-format="YYYY-MM-DD"
              :disabled-date="disabledFutureDate"
              style="width: 180px"
              @change="handleFilterChange"
            />

            <el-select
              v-model="selectedNodeCode"
              placeholder="选择监测节点"
              clearable
              filterable
              style="width: 200px"
              @change="handleFilterChange"
            >
              <el-option
                v-for="item in nodeOptions"
                :key="item.nodeCode"
                :label="`${item.nodeCode} - ${item.nodeName}`"
                :value="item.nodeCode"
              />
            </el-select>

            <el-button type="primary" :loading="collecting" :disabled="store.isVisitor" icon="Plus" @click="handleCollect">
              立即采集入库
            </el-button>

            <el-button type="success" plain icon="Download" @click="exportExcel">
              导出 Excel
            </el-button>

            <el-button type="danger" plain :disabled="!store.isAdmin" icon="Delete" @click="clearHistory">
              清空记录
            </el-button>
          </div>
        </div>
      </template>

      <div class="stats-row">
        <div class="stat-item">
          <div class="stat-label">历史记录总数</div>
          <div class="stat-value">{{ total }}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">监测节点数量</div>
          <div class="stat-value">{{ nodeOptions.length }}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">当前页异常条数</div>
          <div class="stat-value danger">{{ anomalyCount }}</div>
        </div>
        <div class="stat-item">
          <div class="stat-label">最近入库时间</div>
          <div class="stat-value latest">{{ latestUploadTime }}</div>
        </div>
      </div>

      <div v-if="historyLoadError" class="service-error">
        <el-alert :closable="false" type="error" show-icon :title="historyLoadError" />
        <el-button type="primary" plain :loading="tableLoading || timelineLoading" @click="reloadAll">
          重新加载
        </el-button>
      </div>

      <div class="replay-section" v-loading="timelineLoading">
        <div class="chart-box" ref="replayChartRef"></div>

        <div class="controls" v-if="timelineData.length > 0">
          <el-button-group>
            <el-button
              type="primary"
              :icon="isPlaying ? 'VideoPause' : 'VideoPlay'"
              @click="togglePlay"
            >
              {{ isPlaying ? '暂停回放' : '开始回放' }}
            </el-button>
            <el-button icon="RefreshLeft" @click="resetPlay">重置</el-button>
          </el-button-group>

          <div class="progress-bar">
            <span class="time-label">{{ playTimeStr }}</span>
            <el-slider
              v-model="playIndex"
              :max="Math.max(0, timelineData.length - 1)"
              :format-tooltip="formatTooltip"
              @input="handleSliderInput"
            />
          </div>

          <el-radio-group v-model="playSpeed" size="small">
            <el-radio-button :label="500">1x</el-radio-button>
            <el-radio-button :label="250">2x</el-radio-button>
            <el-radio-button :label="100">4x</el-radio-button>
          </el-radio-group>
        </div>

        <el-empty
          v-if="!timelineLoading && timelineData.length === 0"
          :description="emptyDescription"
          :image-size="100"
        />
      </div>

      <el-divider content-position="left">监测记录表</el-divider>

      <el-table
        :data="tableRows"
        border
        stripe
        style="width: 100%"
        size="small"
        v-loading="tableLoading"
      >
        <el-table-column prop="recordedAt" label="记录时间" width="180" />
        <el-table-column prop="nodeCode" label="节点编码" width="120" />
        <el-table-column prop="nodeName" label="节点名称" width="170" />
        <el-table-column prop="temp" label="温度(°C)" width="100" />
        <el-table-column prop="hum" label="湿度(%)" width="100" />
        <el-table-column prop="co2" label="CO2(ppm)" width="110" />
        <el-table-column prop="o2" label="O2(%)" width="90">
          <template #default="scope">{{ formatOptionalMetric(scope.row.o2) }}</template>
        </el-table-column>
        <el-table-column prop="light" label="光照(Lux)" width="110" />
        <el-table-column prop="soil" label="土壤湿度(%)" width="120">
          <template #default="scope">{{ formatOptionalMetric(scope.row.soil) }}</template>
        </el-table-column>
        <el-table-column prop="rain" label="降雨(mm)" width="100" />
        <el-table-column prop="wind" label="风速(m/s)" width="100" />
        <el-table-column prop="sourceDevice" label="数据来源" min-width="160" />
        <el-table-column label="状态" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.isAnomaly ? 'danger' : 'success'" size="small">
              {{ scope.row.isAnomaly ? '异常' : '正常' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-row">
        <el-pagination
          background
          layout="total, prev, pager, next"
          :total="total"
          :page-size="pageSize"
          v-model:current-page="currentPage"
          @current-change="loadPageData"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { Clock } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import echarts from '@/utils/echarts'
import * as XLSX from 'xlsx'
import { getApiErrorMessage } from '@/api/http'
import { buildCurrentMonitoringSnapshot } from '@/domain/history/currentSnapshot'
import {
  getHistoryNodes,
  queryHistoryPage,
  getHistoryTimeline,
  clearHistoryRecords,
  collectHistoryRecords,
  getHistoryCollectorStatus,
  getHistoryHead,
} from '@/api/history'
import { useMonitorStore } from '@/stores/monitorStore'

const store = useMonitorStore()

const DEFAULT_NODE_CODE = 'TEA-A-01'
const DEFAULT_NODE_NAME = '茶园A区1号监测点'

const searchDate = ref('')
const selectedNodeCode = ref('')
const nodeOptions = ref([])

const total = ref(0)
const tableRows = ref([])
const timelineData = ref([])
const lastCollectSource = ref('')
const collectorStatus = ref(null)

const tableLoading = ref(false)
const timelineLoading = ref(false)
const collecting = ref(false)
const tableError = ref('')
const timelineError = ref('')

const currentPage = ref(1)
const pageSize = ref(10)

const replayChartRef = ref(null)
let replayChart = null

const isPlaying = ref(false)
const playIndex = ref(0)
const playSpeed = ref(500)
let playTimer = null
let collectorStatusTimer = null
let realtimeHistoryTimer = null
let latestHistoryId = null

const realtimePolling = ref(false)
const REALTIME_POLL_INTERVAL = 5000

const todayStr = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const disabledFutureDate = (time) => time.getTime() > Date.now()

const shouldAutoRefresh = computed(
  () => (!searchDate.value || searchDate.value === todayStr()) && store.isAutoMonitor
)

const collectorStatusLabel = computed(() => {
  if (collectorStatus.value?.push?.lastError) return '传感器推送异常'
  if (collectorStatus.value?.push?.lastSuccessAt) return '传感器推送正常'
  if (collectorStatus.value?.push?.enabled && !collectorStatus.value?.enabled) return '等待传感器推送'
  if (!collectorStatus.value?.enabled) return '手动采集'
  if (collectorStatus.value.running) return '后台采集中'
  if (collectorStatus.value.lastError) return '后台采集异常'
  if (collectorStatus.value.lastSuccessAt) return '后台采集正常'
  return '等待首次采集'
})

const collectorStatusType = computed(() => {
  if (collectorStatus.value?.lastError || collectorStatus.value?.push?.lastError) return 'danger'
  if (collectorStatus.value?.push?.lastSuccessAt) return 'success'
  return collectorStatus.value?.enabled ? 'success' : 'info'
})

const anomalyCount = computed(() =>
  tableRows.value.filter((item) => Number(item.isAnomaly) === 1).length
)

const latestUploadTime = computed(() => tableRows.value[0]?.recordedAt || '--')

const lastCollectSourceLabel = computed(() => {
  if (lastCollectSource.value === 'sensor') return '实时传感器'
  if (lastCollectSource.value === 'sensor-push') return '传感器主动上传'
  if (lastCollectSource.value === 'current') return '当前监测快照'
  return '本地数据'
})

const historyLoadError = computed(() => tableError.value || timelineError.value)

const emptyDescription = computed(() =>
  searchDate.value ? '所选日期和监测节点下没有历史记录' : '数据库中还没有历史记录'
)

const playTimeStr = computed(() => timelineData.value[playIndex.value]?.timeLabel || '00:00:00')

const formatTooltip = (val) => timelineData.value[val]?.timeLabel || ''

const formatOptionalMetric = (value) => {
  const numeric = Number(value)
  return value === null || value === undefined || value === '' || !Number.isFinite(numeric)
    ? '--'
    : numeric
}

const currentNodeName = computed(() => {
  if (!selectedNodeCode.value) return DEFAULT_NODE_NAME
  return nodeOptions.value.find((item) => item.nodeCode === selectedNodeCode.value)?.nodeName || DEFAULT_NODE_NAME
})

const buildCurrentMonitorRecord = () => {
  return buildCurrentMonitoringSnapshot({
    historyData: store.historyData,
    nodeCode: selectedNodeCode.value || DEFAULT_NODE_CODE,
    nodeName: currentNodeName.value,
  })
}

const initChart = () => {
  if (replayChart) {
    replayChart.dispose()
    replayChart = null
  }

  if (!replayChartRef.value) return

  replayChart = echarts.init(replayChartRef.value)
  replayChart.setOption({
    title: {
      text: '历史数据回放曲线',
      left: 'center',
      textStyle: { fontSize: 14, color: '#666' },
    },
    tooltip: { trigger: 'axis' },
    legend: { data: ['温度', '湿度', 'CO2'], top: 28 },
    grid: { top: 76, left: 56, right: 56, bottom: 36, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: [],
      axisLine: { lineStyle: { color: '#999' } },
    },
    yAxis: [
      { type: 'value', name: '温湿度', nameGap: 16, position: 'left', min: 0 },
      {
        type: 'value',
        name: 'CO2',
        nameGap: 16,
        position: 'right',
        splitLine: { show: false },
      },
    ],
    series: [
      { name: '温度', type: 'line', smooth: true, data: [], color: '#409EFF', showSymbol: false },
      { name: '湿度', type: 'line', smooth: true, data: [], color: '#67C23A', showSymbol: false },
      { name: 'CO2', type: 'line', smooth: true, yAxisIndex: 1, data: [], color: '#E6A23C', showSymbol: false },
    ],
    animation: false,
  })
}

const updateChart = (endIndex) => {
  if (!replayChart) return

  const slice = timelineData.value.slice(0, endIndex + 1)
  replayChart.setOption({
    xAxis: {
      data: timelineData.value.map((item) => item.timeLabel),
    },
    series: [
      { data: slice.map((i) => i.temp) },
      { data: slice.map((i) => i.hum) },
      { data: slice.map((i) => i.co2) },
    ],
  })
}

const loadNodeOptions = async () => {
  try {
    const data = await getHistoryNodes()
    nodeOptions.value = Array.isArray(data) ? data : []
  } catch (error) {
    console.error(error)
    ElMessage.error('监测节点加载失败')
  }
}

const loadCollectorStatus = async () => {
  try {
    collectorStatus.value = await getHistoryCollectorStatus()
  } catch (error) {
    console.error(error)
    collectorStatus.value = null
  }
}

const loadPageData = async () => {
  tableLoading.value = true
  tableError.value = ''
  try {
    const data = await queryHistoryPage({
      date: searchDate.value,
      nodeCode: selectedNodeCode.value,
      page: currentPage.value,
      pageSize: pageSize.value,
    })
    total.value = Number(data?.total || 0)
    tableRows.value = Array.isArray(data?.records) ? data.records : []
  } catch (error) {
    console.error(error)
    tableError.value = '历史记录服务暂时不可用，请确认后台服务已启动后重新加载。'
    ElMessage.error('历史记录查询失败')
  } finally {
    tableLoading.value = false
  }
}

const loadTimelineData = async () => {
  timelineLoading.value = true
  timelineError.value = ''
  stopPlay()

  try {
    const data = await getHistoryTimeline({
      date: searchDate.value,
      nodeCode: selectedNodeCode.value,
    })

    timelineData.value = Array.isArray(data) ? data : []
    playIndex.value = timelineData.value.length > 0 ? timelineData.value.length - 1 : 0

    await nextTick()
    initChart()
    if (timelineData.value.length > 0) {
      updateChart(playIndex.value)
    }
  } catch (error) {
    console.error(error)
    timelineError.value = '历史趋势服务暂时不可用，请确认后台服务已启动后重新加载。'
    ElMessage.error('时间轴数据加载失败')
    timelineData.value = []
    if (replayChart) {
      replayChart.dispose()
      replayChart = null
    }
  } finally {
    timelineLoading.value = false
  }
}

const reloadAll = async () => {
  await Promise.all([loadNodeOptions(), loadPageData(), loadTimelineData(), loadCollectorStatus()])
}

const pollRealtimeHistory = async ({ initialize = false } = {}) => {
  if (store.demoMode || realtimePolling.value) return
  if (searchDate.value && searchDate.value !== todayStr()) return

  realtimePolling.value = true
  try {
    const head = await getHistoryHead({ nodeCode: selectedNodeCode.value })
    const nextId = head?.latestId === null || head?.latestId === undefined
      ? null
      : Number(head.latestId)
    const changed = !initialize && nextId !== latestHistoryId
    latestHistoryId = nextId

    if (changed) {
      lastCollectSource.value = 'sensor-push'
      await Promise.all([
        loadNodeOptions(),
        loadPageData(),
        loadTimelineData(),
        loadCollectorStatus(),
        store.syncFromServer(),
      ])
    }
  } catch (error) {
    console.warn('实时历史记录检查失败:', error?.message || error)
  } finally {
    realtimePolling.value = false
  }
}

const handleFilterChange = async () => {
  currentPage.value = 1
  await Promise.all([loadPageData(), loadTimelineData()])
  latestHistoryId = null
  await pollRealtimeHistory({ initialize: true })
}

const handleCollect = async () => {
  if (store.isVisitor) {
    ElMessage.warning('游客只能查看历史记录，不能手动采集或写入数据。')
    return
  }
  collecting.value = true
  try {
    const data = await collectHistoryRecords({
      source: 'current',
      currentRecords: [buildCurrentMonitorRecord()],
    })
    lastCollectSource.value = data?.source || ''
    searchDate.value = ''
    currentPage.value = 1
    ElMessage.success('当前监测数据已写入历史记录')
    await reloadAll()
  } catch (error) {
    console.error(error)
    ElMessage.error(getApiErrorMessage(error, '采集入库失败'))
  } finally {
    collecting.value = false
  }
}

const togglePlay = () => {
  if (isPlaying.value) {
    stopPlay()
  } else {
    startPlay()
  }
}

const startPlay = () => {
  if (!timelineData.value.length) return

  if (playIndex.value >= timelineData.value.length - 1) {
    playIndex.value = 0
  }

  isPlaying.value = true
  playTimer = setInterval(() => {
    playIndex.value += 1
    updateChart(playIndex.value)
    if (playIndex.value >= timelineData.value.length - 1) {
      stopPlay()
    }
  }, playSpeed.value)
}

const stopPlay = () => {
  isPlaying.value = false
  if (playTimer) {
    clearInterval(playTimer)
    playTimer = null
  }
}

const resetPlay = () => {
  stopPlay()
  playIndex.value = 0
  if (timelineData.value.length > 0) {
    updateChart(0)
  }
}

const handleSliderInput = (val) => {
  stopPlay()
  updateChart(val)
}

watch(playSpeed, () => {
  if (isPlaying.value) {
    stopPlay()
    startPlay()
  }
})

watch(
  () => store.historyData?.times?.length,
  async () => {
    if (shouldAutoRefresh.value) {
      await Promise.all([loadPageData(), loadTimelineData(), loadNodeOptions()])
    }
  }
)

const exportExcel = async () => {
  try {
    const data = await queryHistoryPage({
      date: searchDate.value,
      nodeCode: selectedNodeCode.value,
      page: 1,
      pageSize: 5000,
    })

    const rows = Array.isArray(data?.records) ? data.records : []
    if (!rows.length) {
      ElMessage.warning('当前没有可导出的历史记录')
      return
    }

    const exportRows = rows.map((item) => ({
      记录时间: item.recordedAt,
      节点编码: item.nodeCode,
      节点名称: item.nodeName,
      温度: item.temp,
      湿度: item.hum,
      CO2: item.co2,
      O2: item.o2,
      光照: item.light,
      土壤湿度: item.soil,
      降雨: item.rain,
      风速: item.wind,
      数据来源: item.sourceDevice,
      状态: item.isAnomaly ? '异常' : '正常',
    }))

    const ws = XLSX.utils.json_to_sheet(exportRows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '历史记录')
    XLSX.writeFile(wb, `历史记录_${searchDate.value || '全部'}.xlsx`)
    ElMessage.success('Excel 导出成功')
  } catch (error) {
    console.error(error)
    ElMessage.error('Excel 导出失败')
  }
}

const clearHistory = async () => {
  if (!store.isAdmin) {
    ElMessage.warning('只有系统管理员可以清空历史数据。')
    return
  }
  try {
    await ElMessageBox.confirm(
      '清空后当前筛选范围内的历史记录将被永久删除，是否继续？',
      '提示',
      { type: 'warning' }
    )

    await clearHistoryRecords({
      date: searchDate.value,
      nodeCode: selectedNodeCode.value,
    })

    ElMessage.success('历史记录已清空')
    await reloadAll()
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      console.error(error)
      ElMessage.error('清空历史记录失败')
    }
  }
}

const handleResize = () => {
  replayChart?.resize()
}

onMounted(async () => {
  window.addEventListener('resize', handleResize)
  await reloadAll()
  await pollRealtimeHistory({ initialize: true })
  collectorStatusTimer = window.setInterval(() => {
    void loadCollectorStatus()
  }, 30_000)
  realtimeHistoryTimer = window.setInterval(() => {
    void pollRealtimeHistory()
  }, REALTIME_POLL_INTERVAL)
})

onUnmounted(() => {
  stopPlay()
  window.removeEventListener('resize', handleResize)
  if (collectorStatusTimer) window.clearInterval(collectorStatusTimer)
  if (realtimeHistoryTimer) window.clearInterval(realtimeHistoryTimer)
  if (replayChart) {
    replayChart.dispose()
    replayChart = null
  }
})
</script>

<style scoped>
.history-container {
  padding: 20px;
}

.history-card {
  border-radius: 14px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.header-left h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.live-tag {
  display: flex;
  align-items: center;
}

.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  background: #67c23a;
  border-radius: 50%;
  margin-right: 5px;
  animation: blink 1s infinite;
}

@keyframes blink {
  0% {
    opacity: 1;
  }

  50% {
    opacity: 0.4;
  }

  100% {
    opacity: 1;
  }
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.stat-item {
  border: 1px solid #ebeef5;
  border-radius: 14px;
  padding: 18px;
  background: #fafcff;
}

.stat-label {
  font-size: 13px;
  color: #909399;
}

.stat-value {
  margin-top: 10px;
  font-size: 18px;
  font-weight: 700;
  color: #303133;
}

.stat-value.danger {
  color: #f56c6c;
}

.stat-value.latest {
  font-size: 15px;
}

.service-error {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.service-error .el-alert {
  flex: 1;
}

.replay-section {
  margin-bottom: 20px;
  border-bottom: 1px solid #ebeef5;
  padding-bottom: 20px;
}

.chart-box {
  height: 400px;
  width: 100%;
}

.controls {
  display: flex;
  align-items: center;
  gap: 20px;
  background: #f8f9fa;
  padding: 12px 20px;
  border-radius: 8px;
  margin-top: 10px;
  border: 1px solid #eee;
}

.progress-bar {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 15px;
}

.time-label {
  font-weight: bold;
  color: #409eff;
  font-family: monospace;
  font-size: 16px;
  background: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid #dcdfe6;
}

.pagination-row {
  margin-top: 15px;
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 900px) {
  .stats-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .controls {
    flex-direction: column;
    align-items: stretch;
  }

  .service-error {
    align-items: stretch;
    flex-direction: column;
  }
}

@media (max-width: 640px) {
  .stats-row {
    grid-template-columns: 1fr;
  }

  .history-container {
    padding: 12px;
  }
}
</style>
