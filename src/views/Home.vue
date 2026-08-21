<template>
  <div class="home-container" id="report-content">
    <div class="hero-panel">
      <div class="hero-left">
        <div class="hero-badge">Smart Tea Monitoring Platform</div>
        <h1 class="hero-title">茶树生长状态智能监测平台</h1>
        <p class="hero-subtitle">
          面向茶园环境监测、设备运维、异常告警与品质预测的可视化指挥首页
        </p>
      </div>
      <div class="hero-right">
        <div class="hero-stat">
          <span class="hero-stat-label">监测状态</span>
          <span class="hero-stat-value">{{
            store.demoMode ? (isAutoMonitorModel ? '自动运行中' : '手动模式') : '服务端数据'
          }}</span>
        </div>
        <div class="hero-stat">
          <span class="hero-stat-label">当前图表</span>
          <span class="hero-stat-value">{{
            metricLabelMap[chartMetricModel] || '环境监测'
          }}</span>
        </div>
      </div>
    </div>

    <nav class="resource-links" aria-label="相关工作区">
      <button
        v-for="item in bannerList"
        :key="item.title"
        class="resource-link"
        type="button"
        @click="handleBannerClick(item)"
      >
        <el-icon class="resource-icon"><component :is="item.icon" /></el-icon>
        <span class="resource-copy">
          <strong>{{ item.title }}</strong>
          <small>{{ item.sub }}</small>
        </span>
      </button>
    </nav>

    <el-card
      shadow="never"
      class="control-bar glass-card"
      :body-style="{ padding: '16px 20px' }"
    >
      <div class="control-bar-inner">
        <div class="control-left">
          <span class="control-label">监测模式</span>
          <div v-if="store.demoMode" id="guide-switch">
            <el-switch
              v-model="isAutoMonitorModel"
              :disabled="store.isVisitor"
              active-text="自动实时监测"
              inactive-text="手动模式"
            />
          </div>
          <el-tag v-else id="guide-switch" type="primary" effect="plain">
            服务端同步
          </el-tag>
          <el-tag
            v-if="store.isVisitor"
            type="info"
            class="status-tag"
            effect="plain"
          >
            游客只读
          </el-tag>
          <el-tag
            v-if="store.demoMode && isAutoMonitorModel"
            type="success"
            class="blinking status-tag"
          >
            后台服务运行中...
          </el-tag>
          <el-tag v-else-if="store.demoMode" type="info" class="status-tag">
            当前为手动采集模式
          </el-tag>
          <el-tag v-else type="info" class="status-tag">
            当前为服务端数据模式
          </el-tag>
        </div>

        <div class="control-right">
          <el-button
            :icon="Document"
            type="danger"
            @click="generatePDF"
            :loading="pdfLoading"
          >
            生成研报
          </el-button>
          <el-button
            id="guide-datav"
            :icon="DataBoard"
            type="warning"
            @click="$router.push('/data-screen')"
          >
            指挥大屏
          </el-button>
          <el-button
            v-if="!isAutoMonitorModel"
            :icon="RefreshRight"
            type="primary"
            :disabled="store.isVisitor && store.demoMode"
            @click="handleMonitorRefresh"
          >
            {{ store.demoMode ? '手动采集' : '刷新数据' }}
          </el-button>
          <el-tooltip content="重播新手引导" placement="top">
            <el-button circle :icon="Guide" @click="startTour" />
          </el-tooltip>
        </div>
      </div>
    </el-card>

    <div class="quick-stats">
      <div class="quick-card">
        <div class="quick-card-icon bg-blue">
          <el-icon><TrendCharts /></el-icon>
        </div>
        <div class="quick-card-main">
          <div class="quick-card-label">采样点数</div>
          <div class="quick-card-value">{{ totalCollectedCount }}</div>
          <div class="quick-card-subtext">
            近7日 {{ last7DayCollectedCount }} 条，今日
            {{ todayCollectedCount }} 条
          </div>
        </div>
      </div>

      <div class="quick-card">
        <div class="quick-card-icon bg-green">
          <el-icon><Odometer /></el-icon>
        </div>
        <div class="quick-card-main">
          <div class="quick-card-label">实时指标</div>
          <div class="quick-card-value">{{ sensorTableRows.length }}</div>
        </div>
      </div>

      <div class="quick-card">
        <div class="quick-card-icon bg-orange">
          <el-icon><Cpu /></el-icon>
        </div>
        <div class="quick-card-main">
          <div class="quick-card-label">在线设备</div>
          <div class="quick-card-value">
            {{ onlineDeviceCount }}/{{ deviceSummary.length }}
          </div>
        </div>
      </div>

      <div class="quick-card">
        <div class="quick-card-icon bg-red">
          <el-icon><Bell /></el-icon>
        </div>
        <div class="quick-card-main">
          <div class="quick-card-label">异常告警</div>
          <div class="quick-card-value">{{ alarmLogRows.length }}</div>
        </div>
      </div>
    </div>

    <el-row :gutter="20" class="section-row">
      <el-col :xs="24" :lg="16">
        <el-card shadow="hover" class="glass-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><TrendCharts /></el-icon>
                环境因子动态监测
              </span>
              <el-radio-group
                v-model="chartMetricModel"
                size="small"
                @change="updateChart"
                data-html2canvas-ignore
              >
                <el-radio-button label="temp">温湿度</el-radio-button>
                <el-radio-button label="gas">CO2/O2</el-radio-button>
                <el-radio-button label="env">光照/雨量</el-radio-button>
                <el-radio-button label="soil">根区水分</el-radio-button>
                <el-radio-button label="wind">风速</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div ref="envChartRef" class="chart-host-lg"></div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="8">
        <el-card shadow="hover" class="glass-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><Odometer /></el-icon>
                实时传感数值
              </span>
              <el-button
                type="primary"
                link
                @click="$router.push('/history')"
                data-html2canvas-ignore
              >
                查看历史 >
              </el-button>
            </div>
          </template>

          <el-table
            :data="sensorTableRows"
            height="340"
            stripe
            style="width: 100%"
          >
            <el-table-column prop="name" label="指标" />
            <el-table-column prop="value" label="数值" align="right">
              <template #default="scope">
                <span
                  :style="{
                    color:
                      scope.row.status === 'warning' ? '#F56C6C' : '#303133',
                    fontWeight: 'bold',
                  }"
                >
                  {{ scope.row.value }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="unit" label="单位" width="60" />
            <el-table-column width="50">
              <template #default="scope">
                <el-icon
                  v-if="scope.row.status === 'warning'"
                  color="#F56C6C"
                  class="blinking"
                >
                  <Warning />
                </el-icon>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="section-row">
      <el-col :xs="24" :lg="8">
        <el-card shadow="hover" class="glass-card">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><Cpu /></el-icon>
                设备状态
              </span>
              <el-button
                type="primary"
                link
                @click="$router.push('/device')"
                data-html2canvas-ignore
              >
                管理 >
              </el-button>
            </div>
          </template>

          <div
            v-for="device in deviceSummary"
            :key="device.id"
            class="device-mini-item"
          >
            <div class="device-mini-left">
              <span
                class="device-dot"
                :class="{ online: device.online, offline: !device.online }"
              ></span>
              <span>{{ device.name }}</span>
            </div>
            <el-tag size="small" :type="device.online ? 'success' : 'info'">
              {{ device.online ? '在线' : '离线' }}
            </el-tag>
          </div>

          <div v-if="deviceSummary.length === 0" class="empty-mini">
            暂无设备信息
          </div>
        </el-card>

        <el-card shadow="hover" class="glass-card alarm-card">
          <template #header>
            <div class="card-header">
              <span class="card-title danger-title">
                <el-icon><Bell /></el-icon>
                实时告警日志
              </span>
              <el-tag type="danger" size="small"
                >{{ alarmLogRows.length }} 条</el-tag
              >
            </div>
          </template>

          <div class="alarm-list">
            <div v-if="alarmLogRows.length === 0" class="empty-mini">
              暂无异常告警
            </div>
            <div
              v-for="(log, idx) in alarmLogRows"
              :key="idx"
              class="alarm-item"
            >
              <span class="alarm-time">[{{ log.time }}]</span>
              <span class="alarm-content">{{ log.msg }}</span>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :lg="16">
        <el-card shadow="hover" class="glass-card sim-card" id="guide-sim">
          <template #header>
            <div class="card-header">
              <span class="card-title">
                <el-icon><DataAnalysis /></el-icon>
                生长环境胁迫模拟与品质预测
              </span>
              <el-tag effect="dark" type="warning">专业模拟模式</el-tag>
            </div>
          </template>

          <el-row :gutter="24">
            <el-col :xs="24" :md="9" class="sim-left">
              <div class="preset-btns">
                <el-button
                  size="small"
                  :disabled="store.isVisitor"
                  @click="setScenario('normal')"
                  >常态</el-button
                >
                <el-button
                  size="small"
                  type="danger"
                  plain
                  :disabled="store.isVisitor"
                  @click="setScenario('heat')"
                >
                  高温热害
                </el-button>
                <el-button
                  size="small"
                  type="primary"
                  plain
                  :disabled="store.isVisitor"
                  @click="setScenario('rain')"
                >
                  连阴雨
                </el-button>
                <el-button
                  size="small"
                  type="success"
                  plain
                  :disabled="store.isVisitor"
                  @click="setScenario('shade')"
                >
                  遮阴栽培
                </el-button>
              </div>

              <div class="slider-panel">
                <div class="slider-group">
                  <span class="sim-label">模拟温度 (°C)</span>
                  <el-slider
                    v-model="simTemp"
                    :min="0"
                    :max="40"
                    :disabled="store.isVisitor"
                    show-input
                    input-size="small"
                  />
                </div>

                <div class="slider-group">
                  <span class="sim-label">模拟光照 (Lux)</span>
                  <el-slider
                    v-model="simLight"
                    :min="0"
                    :max="10000"
                    :step="100"
                    :disabled="store.isVisitor"
                    show-input
                    input-size="small"
                  />
                </div>

                <div class="slider-group">
                  <span class="sim-label">模拟湿度 (%)</span>
                  <el-slider
                    v-model="simHum"
                    :min="0"
                    :max="100"
                    :disabled="store.isVisitor"
                    show-input
                    input-size="small"
                  />
                </div>
              </div>

              <div class="advice-box" v-if="adviceList.length > 0">
                <div class="advice-title">
                  <el-icon><MagicStick /></el-icon>
                  智能调控建议
                </div>
                <div
                  v-for="(adv, i) in adviceList"
                  :key="i"
                  class="advice-item"
                >
                  • {{ adv }}
                </div>
              </div>

              <div v-else class="advice-box normal">
                <el-icon><CircleCheckFilled /></el-icon>
                当前环境适宜，无需干预
              </div>
            </el-col>

            <el-col :xs="24" :md="15">
              <el-tabs v-model="activeSimTab" class="sim-tabs">
                <el-tab-pane label="感官品相预测" name="sensory">
                  <div ref="sensoryChartRef" class="chart-host-md"></div>
                </el-tab-pane>
                <el-tab-pane label="化学内含成分" name="chemical">
                  <div ref="predictionChartRef" class="chart-host-md"></div>
                </el-tab-pane>
              </el-tabs>
            </el-col>
          </el-row>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter } from 'vue-router'
import echarts from '@/utils/echarts'
import { ElMessage } from 'element-plus'
import {
  Warning,
  Bell,
  TrendCharts,
  Odometer,
  Cpu,
  DataAnalysis,
  School,
  Grape,
  Sunny,
  DataBoard,
  Document,
  Guide,
  MagicStick,
  CircleCheckFilled,
  RefreshRight,
} from '@element-plus/icons-vue'
import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import { useMonitorStore } from '@/stores/monitorStore'
import { useMonitorDashboardData } from '@/composables/useMonitorDashboardData'
import { useHistoryDashboardSummary } from '@/composables/useHistoryDashboardSummary'
import { useLiveMonitorPolling } from '@/composables/useLiveMonitorPolling'
import {
  HOME_METRIC_LABELS,
  buildChemicalChartOption,
  buildEnvironmentChartOption,
  buildSensoryChartOption,
  getSimulationAdvice,
  getSimulationScenario,
} from '@/domain/home/dashboardPresentation'

const router = useRouter()
const store = useMonitorStore()
const { refresh: refreshHistorySummary } = useHistoryDashboardSummary()
const {
  historyData,
  sensorTableRows,
  alarmLogRows,
  deviceSummary,
  onlineDeviceCount,
} = useMonitorDashboardData(store)

const pdfLoading = ref(false)
const activeSimTab = ref('sensory')
const adviceList = ref([])
const totalCollectedCount = ref(0)
const todayCollectedCount = ref(0)
const dailySummary = ref({
  labels: [],
  values: [],
})

const envChartRef = ref(null)
const predictionChartRef = ref(null)
const sensoryChartRef = ref(null)

let envChart = null
let predChart = null
let sensoryChart = null
let resizeHandler = null

const metricLabelMap = HOME_METRIC_LABELS

const bannerList = [
  {
    title: '江苏大学智慧农业实验室',
    sub: 'Jiangsu University Smart Agriculture Lab',
    bg: 'linear-gradient(135deg, #0f5ef7 0%, #4f8cff 50%, #8ed1ff 100%)',
    icon: School,
    link: 'https://spswxy.ujs.edu.cn/',
  },
  {
    title: '生态茶园标准化基地',
    sub: 'Ecological Tea Plantation Base',
    bg: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
    icon: Grape,
    link: '/tea-base',
  },
  {
    title: '夏秋茶高效利用研究',
    sub: 'High Efficiency Utilization of Summer-Autumn Tea',
    bg: 'linear-gradient(135deg, #f6b73c 0%, #fc7e4f 100%)',
    icon: Sunny,
    link: '/tea-utilization',
  },
]

const last7DayCollectedCount = computed(() =>
  (dailySummary.value.values || []).reduce(
    (sum, item) => sum + Number(item || 0),
    0
  )
)

const isAutoMonitorModel = computed({
  get: () => Boolean(store.isAutoMonitor),
  set: (val) => {
    if (store.isVisitor) {
      ElMessage.warning('游客只能查看首页数据，不能修改监测开关。')
      return
    }
    store.toggleAutoMonitor(val)
  },
})

const chartMetricModel = computed({
  get: () => store.chartMetric || 'temp',
  set: (val) => {
    store.chartMetric = val
  },
})

const handleMonitorRefresh = async () => {
  try {
    await store.refreshData(store.demoMode ? '手动采集' : '服务端刷新')
    if (!store.demoMode) ElMessage.success('服务端监测数据已刷新')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '监测数据刷新失败')
  }
}

const simTemp = computed({
  get: () => store.simParams?.temp ?? 24.5,
  set: (val) => {
    if (store.isVisitor) return
    store.simParams.temp = val
  },
})

const simLight = computed({
  get: () => store.simParams?.light ?? 4500,
  set: (val) => {
    if (store.isVisitor) return
    store.simParams.light = val
  },
})

const simHum = computed({
  get: () => store.simParams?.hum ?? 68,
  set: (val) => {
    if (store.isVisitor) return
    store.simParams.hum = val
  },
})

const handleBannerClick = (item) => {
  if (!item.link) return
  if (item.link.startsWith('http')) {
    window.open(item.link, '_blank')
  } else {
    router.push(item.link)
  }
}

const formatDate = (date = new Date()) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const syncDashboardSummary = async () => {
  try {
    const { allData, todayData, weekData } = await refreshHistorySummary()
    if (!allData || !todayData || !weekData) return

    totalCollectedCount.value = Number(allData?.total || 0)
    todayCollectedCount.value = Array.isArray(todayData?.records)
      ? todayData.records.length
      : 0
    dailySummary.value = {
      labels: Array.isArray(weekData?.labels) ? weekData.labels : [],
      values: Array.isArray(weekData?.values) ? weekData.values : [],
    }
  } catch (error) {
    console.error('Home summary sync failed:', error)
  }
}

useLiveMonitorPolling({
  store,
  syncSummary: syncDashboardSummary,
  onError: (label, error) => {
    console.error(`Home live ${label} sync failed:`, error)
  },
})

watch(
  () => store.historyData,
  () => {
    updateChart()
  },
  { deep: true }
)

watch([simTemp, simLight, simHum], () => {
  if (store.isVisitor) return
  store.isSimulating = true
  updatePredChart()
  updateSensoryChart()
  generateAdvice()
  setTimeout(() => {
    store.isSimulating = false
  }, 500)
})

watch(activeSimTab, () => {
  nextTick(() => {
    predChart?.resize()
    sensoryChart?.resize()
  })
})

const setScenario = (type) => {
  if (store.isVisitor) {
    ElMessage.warning('游客只能查看首页数据，不能修改模拟场景。')
    return
  }

  const scenario = getSimulationScenario(type)
  if (scenario) Object.assign(store.simParams, scenario)
}

const generateAdvice = () => {
  adviceList.value = getSimulationAdvice(store.simParams)
}

const initCharts = () => {
  if (envChartRef.value) envChart = echarts.init(envChartRef.value)
  if (predictionChartRef.value)
    predChart = echarts.init(predictionChartRef.value)
  if (sensoryChartRef.value) sensoryChart = echarts.init(sensoryChartRef.value)

  updateChart()
  updatePredChart()
  updateSensoryChart()
  generateAdvice()
}

const createGradient = (stops) =>
  new echarts.graphic.LinearGradient(0, 0, 0, 1, stops)

const updateChart = () => {
  if (!envChart) return
  envChart.setOption(
    buildEnvironmentChartOption(
      chartMetricModel.value,
      historyData.value,
      createGradient
    ),
    true
  )
}

const updatePredChart = () => {
  if (!predChart) return
  predChart.setOption(buildChemicalChartOption(store.simParams), true)
}

const updateSensoryChart = () => {
  if (!sensoryChart) return
  sensoryChart.setOption(buildSensoryChartOption(store.simParams), true)
}

const generatePDF = async () => {
  pdfLoading.value = true
  const element = document.getElementById('report-content')

  try {
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ])
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#f5f8fc',
      ignoreElements: (node) => node.hasAttribute('data-html2canvas-ignore'),
    })
    const imgData = canvas.toDataURL('image/png')
    const pdf = new jsPDF('p', 'mm', 'a4')
    const imgWidth = 210
    const imgHeight = (canvas.height * imgWidth) / canvas.width

    pdf.setFontSize(16)
    pdf.text('茶树生长状态智能监测日报', 105, 15, { align: 'center' })
    pdf.addImage(imgData, 'PNG', 0, 20, imgWidth, imgHeight)
    pdf.save(`监测报告_${formatDate(new Date())}.pdf`)
    ElMessage.success('报告生成成功')
  } catch (error) {
    console.error(error)
    ElMessage.error('生成失败')
  } finally {
    pdfLoading.value = false
  }
}

const driverObj = driver({
  showProgress: true,
  steps: [
    {
      element: '#guide-switch',
      popover: {
        title: '自动化监测',
        description: '点击开启自动轮询，模拟传感器实时数据采集与告警。',
      },
    },
    {
      element: '#guide-datav',
      popover: {
        title: '指挥大屏',
        description: '进入全屏数据可视化驾驶舱。',
      },
    },
    {
      element: '#guide-sim',
      popover: {
        title: '智能预测模拟',
        description: '支持化学成分与感官品相双模预测，并提供实时调控建议。',
      },
    },
  ],
})

const startTour = () => driverObj.drive()

onMounted(() => {
  void Promise.resolve(store.syncFromStorage()).catch((error) => {
    console.error('Monitor data sync failed:', error)
  })
  void syncDashboardSummary()

  nextTick(() => {
    initCharts()

    resizeHandler = () => {
      envChart?.resize()
      predChart?.resize()
      sensoryChart?.resize()
    }

    window.addEventListener('resize', resizeHandler)

    const hasToured = localStorage.getItem('tea_has_toured')
    if (!hasToured) {
      setTimeout(() => {
        startTour()
        localStorage.setItem('tea_has_toured', 'true')
      }, 1000)
    }
  })
})

onUnmounted(() => {
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler)
    resizeHandler = null
  }

  envChart?.dispose()
  predChart?.dispose()
  sensoryChart?.dispose()

  envChart = null
  predChart = null
  sensoryChart = null
})
</script>

<style scoped>
.home-container {
  min-height: 100%;
  padding: 20px;
  background: #f3f6f8;
}

.hero-panel {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 14px;
  padding: 20px 22px;
  border: 1px solid #dfe7e2;
  border-radius: 8px;
  background: #ffffff;
}

.hero-badge {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 12px;
  color: #39745a;
}

.hero-title {
  margin: 0;
  font-size: 26px;
  font-weight: 750;
  color: #18392d;
}

.hero-subtitle {
  max-width: 680px;
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: #617069;
}

.hero-right {
  display: flex;
  gap: 10px;
  align-items: center;
}

.hero-stat {
  min-width: 136px;
  padding: 12px 14px;
  border-radius: 6px;
  background: #f3f7f4;
  border: 1px solid #e0ebe3;
}

.hero-stat-label {
  display: block;
  font-size: 12px;
  color: #748179;
}

.hero-stat-value {
  display: block;
  margin-top: 8px;
  font-size: 18px;
  font-weight: 700;
  color: #20352d;
}

.resource-links {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}

.resource-link {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
  text-align: left;
  color: #23362e;
  border: 1px solid #dfe7e2;
  border-radius: 8px;
  background: #ffffff;
  cursor: pointer;
}

.resource-link:hover {
  border-color: #8caf98;
  background: #f8fbf9;
}

.resource-icon {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  display: grid;
  place-items: center;
  border-radius: 6px;
  color: #ffffff;
  background: #39745a;
  font-size: 18px;
}

.resource-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.resource-copy strong,
.resource-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-copy small {
  color: #7b8781;
}

.control-bar {
  margin-bottom: 18px;
}

.control-bar-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
}

.control-left,
.control-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.control-label {
  font-weight: 700;
  color: #4b5565;
}

.status-tag {
  border-radius: 999px;
}

.quick-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.quick-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(223, 230, 240, 0.9);
  box-shadow: 0 8px 18px rgba(20, 40, 90, 0.06);
}

.quick-card-icon {
  width: 52px;
  height: 52px;
  flex: 0 0 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  color: #fff;
  font-size: 24px;
  box-shadow: 0 10px 18px rgba(0, 0, 0, 0.08);
}

.bg-blue {
  background: linear-gradient(135deg, #4c9bff, #2563eb);
}

.bg-green {
  background: linear-gradient(135deg, #36c38f, #16a34a);
}

.bg-orange {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
}

.bg-red {
  background: linear-gradient(135deg, #f87171, #ef4444);
}

.quick-card-label {
  font-size: 13px;
  color: #7c8da5;
}

.quick-card-value {
  margin-top: 6px;
  font-size: 28px;
  font-weight: 800;
  line-height: 1;
  color: #1f2d3d;
}

.quick-card-subtext {
  margin-top: 8px;
  font-size: 12px;
  color: #7c8da5;
}

.section-row {
  margin-top: 20px;
}

.glass-card {
  border: 1px solid rgba(225, 233, 243, 0.95);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
  box-shadow: 0 12px 24px rgba(19, 41, 88, 0.08);
}

.glass-card :deep(.el-card__header) {
  padding: 16px 20px;
  border-bottom: 1px solid rgba(230, 236, 245, 0.95);
}

.glass-card :deep(.el-card__body) {
  padding: 18px 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
}

.card-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  color: #1f2d3d;
}

.danger-title {
  color: #f56c6c;
}

.chart-host-lg {
  height: 340px;
  width: 100%;
}

.chart-host-md {
  height: 320px;
  width: 100%;
}

.device-mini-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #eef2f7;
  font-size: 14px;
}

.device-mini-item:last-child {
  border-bottom: none;
}

.device-mini-left {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.device-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}

.device-dot.online {
  background: #67c23a;
  box-shadow: 0 0 8px rgba(103, 194, 58, 0.5);
}

.device-dot.offline {
  background: #909399;
}

.alarm-card {
  margin-top: 20px;
}

.alarm-list {
  max-height: 175px;
  overflow-y: auto;
  padding-right: 4px;
}

.alarm-list::-webkit-scrollbar {
  width: 6px;
}

.alarm-list::-webkit-scrollbar-thumb {
  background: rgba(245, 108, 108, 0.35);
  border-radius: 999px;
}

.alarm-item {
  display: flex;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #fdeaea;
  color: #f56c6c;
  font-size: 13px;
}

.alarm-item:last-child {
  border-bottom: none;
}

.alarm-time {
  font-weight: 700;
  white-space: nowrap;
}

.alarm-content {
  line-height: 1.6;
}

.empty-mini {
  text-align: center;
  color: #9aa6b2;
  padding: 20px 0;
}

.sim-card {
  height: 100%;
}

.sim-left {
  border-right: 1px solid #edf1f7;
  padding-right: 20px;
}

.sim-tabs {
  margin-top: -6px;
}

.preset-btns {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
  flex-wrap: wrap;
}

.slider-panel {
  padding: 16px 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, #f8fbff 0%, #f3f8ff 100%);
  border: 1px solid #e4eef9;
}

.slider-group {
  margin-bottom: 16px;
}

.slider-group:last-child {
  margin-bottom: 0;
}

.sim-label {
  display: block;
  font-size: 12px;
  color: #7c8da5;
  margin-bottom: 7px;
  font-weight: 600;
}

.advice-box {
  margin-top: 16px;
  padding: 14px 14px 12px;
  border-radius: 14px;
  font-size: 12px;
  background: linear-gradient(180deg, #fff5f5 0%, #fff0f0 100%);
  color: #f56c6c;
  border: 1px solid #fde2e2;
}

.advice-title {
  font-weight: 800;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.advice-item {
  margin-bottom: 5px;
  line-height: 1.7;
}

.advice-box.normal {
  display: flex;
  align-items: center;
  gap: 6px;
  background: linear-gradient(180deg, #f4fbef 0%, #eef9e7 100%);
  color: #67c23a;
  border-color: #dff0d3;
  font-size: 13px;
  font-weight: 700;
}

.blinking {
  animation: blink 1.5s infinite;
}

@keyframes blink {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
  100% {
    opacity: 1;
  }
}

@media (max-width: 1400px) {
  .hero-panel {
    flex-direction: column;
  }

  .hero-right {
    justify-content: flex-start;
  }

  .quick-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .home-container {
    padding: 12px;
  }

  .hero-panel {
    align-items: stretch;
    padding: 16px;
  }

  .hero-title {
    font-size: 24px;
    line-height: 1.35;
  }

  .hero-right {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hero-stat {
    min-width: 0;
  }

  .resource-links {
    grid-template-columns: 1fr;
  }

  .control-bar-inner,
  .control-left,
  .control-right,
  .card-header {
    align-items: stretch;
  }

  .control-bar-inner {
    flex-direction: column;
  }

  .control-left,
  .control-right {
    width: 100%;
  }

  .control-right :deep(.el-button) {
    margin-left: 0;
  }

  .quick-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .quick-card {
    align-items: flex-start;
    padding: 14px;
  }

  .quick-card-icon {
    width: 38px;
    height: 38px;
    flex-basis: 38px;
    font-size: 18px;
  }

  .quick-card-value {
    font-size: 24px;
  }

  .section-row {
    row-gap: 14px;
  }

  .sim-left {
    border-right: 0;
    border-bottom: 1px solid #edf1f7;
    padding: 0 0 16px;
  }
}
</style>
