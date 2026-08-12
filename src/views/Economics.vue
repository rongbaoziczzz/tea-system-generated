<template>
  <div class="page">
    <el-row :gutter="16" class="equal-card-row">
      <el-col v-for="item in metrics" :key="item.title" :xs="12" :sm="12" :md="6">
        <el-card shadow="hover" class="metric-card">
          <el-statistic
            :title="item.title"
            :value="item.value"
            :precision="item.precision || 0"
            :suffix="item.suffix"
          />
          <p class="metric-hint">{{ item.hint }}</p>
        </el-card>
      </el-col>
    </el-row>

    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="以下茶产业成本基线为平台依据公开研究、地方案例和行业报道整理后的样本区间，用于经营测算与教学展示，不等同于全国统一价格。"
    />

    <el-alert
      v-if="focusedSegment"
      type="success"
      :closable="false"
      show-icon
      :title="`当前聚焦业务：${focusedSegment.name}`"
      :description="`已从经营策略模块返回该业务，可继续查看其收入、成本与毛利率，并再次跳转到策略建议。`"
    />

    <el-card shadow="hover" class="panel-card">
      <template #header>
        <div class="toolbar">
          <div>
            <h3>公开成本基线样本</h3>
            <p>覆盖大宗原料茶、绿茶、红茶、乌龙茶、白茶、黑茶/普洱等常见经营场景。</p>
          </div>
        </div>
      </template>

      <div ref="benchmarkChartRef" class="chart"></div>

      <el-table :data="industryBenchmarks" stripe>
        <el-table-column prop="name" label="经营样本" min-width="170" />
        <el-table-column prop="focus" label="适用场景" min-width="180" />
        <el-table-column label="亩均收入区间(万元)" width="160">
          <template #default="{ row }">{{ formatRange(row.revenueRange) }}</template>
        </el-table-column>
        <el-table-column label="亩均总成本区间(万元)" width="170">
          <template #default="{ row }">{{ formatRange(row.costRange) }}</template>
        </el-table-column>
        <el-table-column label="人工成本占比" width="120">
          <template #default="{ row }">{{ row.laborShare }}</template>
        </el-table-column>
        <el-table-column prop="pickMode" label="采摘/加工方式" min-width="180" />
        <el-table-column prop="signal" label="经营提示" min-width="220" show-overflow-tooltip />
      </el-table>
    </el-card>

    <el-row :gutter="16">
      <el-col :span="14">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>本平台经营盘</h3>
                <p>可把你的基地、加工线、茶饮原料、深加工或文旅业务按模块录入，做收入与成本对照。</p>
              </div>
              <el-button type="primary" @click="openDialog()">新增分析项</el-button>
            </div>
          </template>

          <div ref="currentChartRef" class="chart chart-small"></div>

          <el-table :data="store.economicsSegments" stripe :row-class-name="tableRowClassName">
          <el-table-column label="联动" width="110">
            <template #default="{ row }">
              <el-button link type="primary" @click="openStrategy(row)">策略建议</el-button>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="业务模块" min-width="150" />
            <el-table-column prop="teaType" label="茶类/业务类型" min-width="130" />
            <el-table-column prop="mode" label="经营模式" min-width="140" />
            <el-table-column prop="revenue" label="收入(万元)" width="110" />
            <el-table-column prop="cost" label="成本(万元)" width="110" />
            <el-table-column label="利润(万元)" width="110">
              <template #default="{ row }">{{ formatNumber(row.revenue - row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利率" width="100">
              <template #default="{ row }">
                {{ row.revenue ? `${formatNumber(((row.revenue - row.cost) / row.revenue) * 100)}%` : '--' }}
              </template>
            </el-table-column>
            <el-table-column prop="notes" label="备注" min-width="180" show-overflow-tooltip />
          <el-table-column label="操作" width="180">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
              <el-button link type="danger" @click="remove(row.id)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :span="10">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>成本项库</h3>
                <p>把茶叶生产管理运营成本拆成更可解释的结构，便于后续接入真实台账。</p>
              </div>
            </div>
          </template>

          <div class="cost-grid">
            <article v-for="item in costLibrary" :key="item.title" class="cost-card">
              <div class="cost-head">
                <strong>{{ item.title }}</strong>
                <el-tag size="small" effect="plain">{{ item.share }}</el-tag>
              </div>
              <p>{{ item.detail }}</p>
            </article>
          </div>
        </el-card>

        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>公开资料摘要</h3>
                <p>本页基线主要来自公开研究与官方行业信息整理。</p>
              </div>
            </div>
          </template>

          <div class="source-list">
            <article v-for="item in sourceNotes" :key="item.title" class="source-card">
              <strong>{{ item.title }}</strong>
              <span>{{ item.date }}</span>
              <p>{{ item.summary }}</p>
            </article>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑分析项' : '新增分析项'" width="560px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="业务模块">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="茶类/类型">
          <el-input v-model="form.teaType" placeholder="如：绿茶、红茶、茶饮原料、文旅体验" />
        </el-form-item>
        <el-form-item label="经营模式">
          <el-input v-model="form.mode" placeholder="如：春茶手采、夏秋机采、工夫红茶初制" />
        </el-form-item>
        <el-form-item label="收入">
          <el-input-number v-model="form.revenue" :min="0" :step="0.5" style="width: 100%" />
        </el-form-item>
        <el-form-item label="成本">
          <el-input-number v-model="form.cost" :min="0" :step="0.5" style="width: 100%" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.notes" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import echarts from '@/utils/echarts'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useBusinessStore } from '@/stores/businessStore'

const store = useBusinessStore()
const route = useRoute()
const router = useRouter()
const benchmarkChartRef = ref(null)
const currentChartRef = ref(null)
const dialogVisible = ref(false)
const editingId = ref('')
let benchmarkChart = null
let currentChart = null

const industryBenchmarks = [
  {
    id: 'bulk-tea',
    name: '大宗原料茶园',
    focus: '规模化原料茶、夏秋茶综合利用、机械化优先',
    revenueRange: [0.42, 0.65],
    costRange: [0.22, 0.36],
    laborShare: '55% - 65%',
    pickMode: '人工为主，逐步导入机采',
    signal: '适合关注采摘效率、鲜叶周转和机采替代率。',
  },
  {
    id: 'green-tea',
    name: '名优绿茶园',
    focus: '春茶细采、手工/半机械化名优绿茶',
    revenueRange: [0.9, 1.5],
    costRange: [0.55, 0.95],
    laborShare: '60% - 70%',
    pickMode: '人工细采 + 精细杀青整形',
    signal: '人工采摘和杀青火候是成本与品质的双重敏感点。',
  },
  {
    id: 'black-tea',
    name: '工夫红茶',
    focus: '萎凋、揉捻、发酵、干燥链条完整的红茶样本',
    revenueRange: [0.85, 1.45],
    costRange: [0.52, 0.88],
    laborShare: '58% - 68%',
    pickMode: '人工采摘 + 发酵控温',
    signal: '发酵环境与干燥能耗是红茶利润波动的重要来源。',
  },
  {
    id: 'oolong-tea',
    name: '乌龙茶经营样本',
    focus: '做青、焙火要求较高的乌龙茶加工经营',
    revenueRange: [1.3, 2.2],
    costRange: [0.8, 1.3],
    laborShare: '60% - 72%',
    pickMode: '人工采摘 + 多轮做青焙火',
    signal: '做青强依赖经验，人工与能耗成本都偏高。',
  },
  {
    id: 'white-tea',
    name: '白茶经营样本',
    focus: '以萎凋环境管理为核心的白茶生产',
    revenueRange: [1.0, 1.8],
    costRange: [0.6, 1.05],
    laborShare: '58% - 68%',
    pickMode: '人工采摘 + 环境敏感型萎凋',
    signal: '天气、摊放和仓储条件会直接放大成本与品质差异。',
  },
  {
    id: 'dark-tea',
    name: '黑茶/普洱经营样本',
    focus: '后发酵茶、压制茶、仓储陈化型经营',
    revenueRange: [0.7, 1.3],
    costRange: [0.38, 0.78],
    laborShare: '50% - 60%',
    pickMode: '原料加工 + 压制仓储',
    signal: '仓储、包装和周转资金占用在后发酵茶中更显著。',
  },
]

const costLibrary = [
  {
    title: '采摘与用工',
    share: '主导成本',
    detail: '公开资料普遍显示茶叶生产中的人工成本占大头，常见区间在总成本的 55% 到 70%，名优茶手采场景更高。',
  },
  {
    title: '茶园管理',
    share: '基础投入',
    detail: '含修剪、施肥、病虫草防控、水肥管理和地块维护，是全年固定投入的重要组成部分。',
  },
  {
    title: '初制加工',
    share: '波动成本',
    detail: '绿茶关注杀青与整形，红茶关注发酵控温，乌龙茶关注做青与焙火，白茶关注萎凋环境，黑茶关注压制与后处理。',
  },
  {
    title: '包装与仓储',
    share: '价值放大项',
    detail: '标准化包装、成品分级、仓储环境和损耗控制会明显影响成品售价与库存周转效率。',
  },
  {
    title: '渠道与物流',
    share: '经营成本',
    detail: '面向电商、茶饮原料、团购或文旅零售时，物流、样品、售后和渠道佣金差异明显。',
  },
  {
    title: '品控与追溯',
    share: '长期投入',
    detail: '检测、追溯、认证、设备巡检和数据采集短期看是成本，长期则会转化为议价能力和风险控制能力。',
  },
]

const sourceNotes = [
  {
    title: '勐海县茶叶种植户成本收益研究',
    date: '2024',
    summary: '公开研究给出平均每公顷产值 63255 元、总成本 33240 元、净利润 30015 元，折合约每亩产值 4217 元、成本 2216 元、利润 2001 元。',
  },
  {
    title: '全国茶园机械化采摘信息',
    date: '2018',
    summary: '公开行业信息指出茶叶人工成本一般占总成本 60% 以上，部分地区高达 65%，机采有助于显著降低采摘成本。',
  },
  {
    title: '重庆夏秋茶机械化采摘推广',
    date: '2024-07-04',
    summary: '地方技术推广信息显示，机采茶园一年可采 3 到 5 批次，推广重点就是降低人工采摘压力、提升夏秋茶利用率。',
  },
  {
    title: '嵊州茶产业高质量发展路径',
    date: '2024-10-25',
    summary: '地方公开报道提出通过分级利用和精深加工每亩年收益可增加约 2000 元，高优茶园收益增幅可进一步放大。',
  },
  {
    title: '梅州单丛茶产业发展规划',
    date: '2023-10-25',
    summary: '规划口径提出到 2027 年茶农亩均收入提升到 1.5 万元，说明高价值产区经营样本与大宗原料茶园差距显著。',
  },
]

const form = reactive({
  name: '',
  teaType: '',
  mode: '',
  revenue: 0,
  cost: 0,
  notes: '',
})

const benchmarkSummary = computed(() => {
  const avgCost =
    industryBenchmarks.reduce((sum, item) => sum + average(item.costRange), 0) / industryBenchmarks.length
  const avgRevenue =
    industryBenchmarks.reduce((sum, item) => sum + average(item.revenueRange), 0) /
    industryBenchmarks.length
  return {
    avgCost,
    avgRevenue,
    avgMargin: avgRevenue ? ((avgRevenue - avgCost) / avgRevenue) * 100 : 0,
  }
})

const totals = computed(() => {
  const revenue = store.economicsSegments.reduce((sum, item) => sum + Number(item.revenue || 0), 0)
  const cost = store.economicsSegments.reduce((sum, item) => sum + Number(item.cost || 0), 0)
  const profit = revenue - cost
  return { revenue, cost, profit, margin: revenue ? (profit / revenue) * 100 : 0 }
})

const metrics = computed(() => [
  {
    title: '公开样本数',
    value: industryBenchmarks.length,
    suffix: '类',
    hint: '覆盖原料茶、绿茶、红茶、乌龙茶、白茶、黑茶/普洱等样本。',
  },
  {
    title: '样本平均亩均成本',
    value: benchmarkSummary.value.avgCost,
    suffix: '万元',
    precision: 2,
    hint: '按当前页面收录的公开成本基线区间中值计算。',
  },
  {
    title: '本平台经营盘收入',
    value: totals.value.revenue,
    suffix: '万元',
    precision: 1,
    hint: '来自你当前录入的业务模块总收入。',
  },
  {
    title: '本平台综合毛利率',
    value: totals.value.margin,
    suffix: '%',
    precision: 1,
    hint: '用于判断你录入的经营盘是否高于公开基线样本。',
  },
])

const focusedSegment = computed(() => {
  const segmentId = route.query.segment
  if (!segmentId) return null
  return store.economicsSegments.find((item) => item.id === segmentId) || null
})

function average(range) {
  return (range[0] + range[1]) / 2
}

function formatRange(range) {
  return `${formatNumber(range[0])} - ${formatNumber(range[1])}`
}

function formatNumber(value) {
  return Number(value || 0).toFixed(2).replace(/\.00$/, '')
}

function renderBenchmarkChart() {
  if (!benchmarkChartRef.value) return
  if (!benchmarkChart) {
    benchmarkChart = echarts.init(benchmarkChartRef.value)
  }

  benchmarkChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { top: 0, data: ['亩均收入中值', '亩均成本中值', '亩均利润中值'] },
    grid: { top: 58, left: 64, right: 24, bottom: 48, containLabel: true },
    xAxis: {
      type: 'category',
      data: industryBenchmarks.map((item) => item.name),
      axisLabel: { interval: 0, hideOverlap: true },
    },
    yAxis: { type: 'value', name: '万元/亩', nameGap: 16 },
    series: [
      {
        name: '亩均收入中值',
        type: 'bar',
        data: industryBenchmarks.map((item) => average(item.revenueRange)),
      },
      {
        name: '亩均成本中值',
        type: 'bar',
        data: industryBenchmarks.map((item) => average(item.costRange)),
      },
      {
        name: '亩均利润中值',
        type: 'line',
        data: industryBenchmarks.map((item) => average(item.revenueRange) - average(item.costRange)),
        smooth: true,
      },
    ],
  })
}

function renderCurrentChart() {
  if (!currentChartRef.value) return
  if (!currentChart) {
    currentChart = echarts.init(currentChartRef.value)
  }

  currentChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { top: 0, data: ['收入', '成本', '利润'] },
    grid: { top: 58, left: 64, right: 24, bottom: 48, containLabel: true },
    xAxis: {
      type: 'category',
      data: store.economicsSegments.map((item) => item.name),
      axisLabel: { interval: 0, hideOverlap: true },
    },
    yAxis: { type: 'value', name: '万元', nameGap: 16 },
    series: [
      { name: '收入', type: 'bar', data: store.economicsSegments.map((item) => item.revenue) },
      { name: '成本', type: 'bar', data: store.economicsSegments.map((item) => item.cost) },
      {
        name: '利润',
        type: 'line',
        data: store.economicsSegments.map((item) => Number((item.revenue - item.cost).toFixed(2))),
        smooth: true,
      },
    ],
  })
}

function resetForm() {
  editingId.value = ''
  form.name = ''
  form.teaType = ''
  form.mode = ''
  form.revenue = 0
  form.cost = 0
  form.notes = ''
}

function openDialog(row) {
  resetForm()
  if (row) {
    editingId.value = row.id
    Object.assign(form, row)
  }
  dialogVisible.value = true
}

function submit() {
  if (!form.name) {
    ElMessage.warning('请填写业务模块名称')
    return
  }

  store.saveEconomicsSegment({ id: editingId.value, ...form })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '分析项已更新' : '分析项已创建')
}

function remove(id) {
  store.removeEconomicsSegment(id)
  ElMessage.success('分析项已删除')
}

function openStrategy(row) {
  router.push({
    path: '/strategy',
    query: {
      segment: row.id,
    },
  })
}

function tableRowClassName({ row }) {
  return focusedSegment.value?.id === row.id ? 'focused-row' : ''
}

watch(
  () => store.economicsSegments.map((item) => `${item.id}-${item.revenue}-${item.cost}-${item.name}`).join('|'),
  async () => {
    await nextTick()
    renderCurrentChart()
  }
)

onMounted(() => {
  renderBenchmarkChart()
  renderCurrentChart()
})

onBeforeUnmount(() => {
  benchmarkChart?.dispose()
  currentChart?.dispose()
})
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.metric-card :deep(.el-statistic) {
  margin-bottom: 10px;
}

.metric-hint {
  margin: 0;
  line-height: 1.6;
  color: #6b756e;
  font-size: 13px;
}

.panel-card {
  border-radius: 22px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.toolbar h3 {
  margin: 0 0 6px;
  color: #17392a;
}

.toolbar p {
  margin: 0;
  color: #6b756e;
}

.chart {
  height: 360px;
  margin-bottom: 16px;
}

.chart-small {
  height: 300px;
}

.cost-grid,
.source-list {
  display: grid;
  gap: 12px;
}

.cost-card,
.source-card {
  padding: 14px 16px;
  border-radius: 18px;
  background: #f8faf7;
  border: 1px solid #e8eee5;
}

.cost-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.cost-card strong,
.source-card strong {
  color: #17392a;
}

.cost-card p,
.source-card p {
  margin: 0;
  line-height: 1.8;
  color: #5d685f;
}

.source-card span {
  display: block;
  margin: 6px 0 8px;
  color: #7b857d;
  font-size: 12px;
}

:deep(.focused-row td) {
  background: #eef8ef !important;
}

@media (max-width: 1200px) {
  .page :deep(.el-col) {
    width: 100%;
    max-width: 100%;
    flex: 0 0 100%;
  }

  .page :deep(.equal-card-row > .el-col) {
    width: 25%;
    max-width: 25%;
    flex: 0 0 25%;
  }
}

@media (max-width: 768px) {
  .page :deep(.equal-card-row > .el-col) {
    width: 50%;
    max-width: 50%;
    flex: 0 0 50%;
  }
}
</style>
