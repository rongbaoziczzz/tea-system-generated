<template>
  <div class="page">
    <el-card shadow="never" class="hero-card">
      <div class="toolbar">
        <div>
          <h2>经营策略</h2>
          <p>结合经济分析里的公开成本基线和你当前录入的经营盘，给出更贴近茶产业实际的优化策略。</p>
        </div>
        <el-button type="primary" @click="openDialog()">新增策略</el-button>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col :span="6">
        <el-card shadow="hover"><el-statistic title="策略总数" :value="store.strategies.length" /></el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover"><el-statistic title="执行中" :value="executingCount" /></el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover"><el-statistic title="已采纳" :value="adoptedCount" /></el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover">
          <el-statistic title="当前经营盘毛利率" :value="overallMargin" suffix="%" :precision="1" />
        </el-card>
      </el-col>
    </el-row>

    <el-alert
      v-if="focusedSegment"
      type="success"
      :closable="false"
      show-icon
      class="focus-alert"
      :title="`当前聚焦业务：${focusedSegment.name}`"
      :description="`类型：${focusedSegment.teaType || '未标注'}；模式：${focusedSegment.mode || '未标注'}；毛利率约 ${formatPercent(segmentMargin(focusedSegment))}。以下建议已按该业务自动聚焦。`"
    />

    <el-row :gutter="16">
      <el-col :span="10">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>策略建议引擎</h3>
                <p>根据经营盘结构自动提炼重点风险和优化方向。</p>
              </div>
            </div>
          </template>

          <div class="insight-list">
            <article v-for="item in strategyInsights" :key="item.title" class="insight-card">
              <div class="insight-head">
                <strong>{{ item.title }}</strong>
                <el-tag :type="item.tagType" effect="plain">{{ item.level }}</el-tag>
              </div>
              <p>{{ item.summary }}</p>
              <span>{{ item.action }}</span>
              <div class="insight-actions">
                <el-button
                  v-if="focusedSegment"
                  link
                  type="primary"
                  @click="backToEconomics(focusedSegment.id)"
                >
                  返回经营盘查看该业务
                </el-button>
              </div>
            </article>
          </div>
        </el-card>
      </el-col>

      <el-col :span="14">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>策略方向矩阵</h3>
                <p>把经济分析中的成本压力、毛利水平和产品结构转成更可执行的经营动作。</p>
              </div>
            </div>
          </template>

          <div class="matrix-grid">
            <article v-for="item in strategyMatrix" :key="item.title" class="matrix-card">
              <div class="matrix-top">
                <h4>{{ item.title }}</h4>
                <el-tag size="small" effect="plain">{{ item.focus }}</el-tag>
              </div>
              <p>{{ item.description }}</p>
              <ul>
                <li v-for="point in item.points" :key="point">{{ point }}</li>
              </ul>
              <div class="matrix-actions">
                <el-button
                  v-if="focusedSegment"
                  link
                  type="primary"
                  @click="backToEconomics(focusedSegment.id)"
                >
                  查看该业务成本与收益
                </el-button>
              </div>
            </article>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="hover" class="panel-card">
      <template #header>
        <div class="toolbar">
          <div>
            <h3>经营策略卡片</h3>
            <p>支持持续维护你的经营优化策略，并与当前业务结构同步查看。</p>
          </div>
        </div>
      </template>

      <el-row :gutter="16">
        <el-col :span="8" v-for="item in store.strategies" :key="item.id">
          <el-card shadow="hover" class="strategy-card">
            <div class="strategy-head">
              <h3>{{ item.title }}</h3>
              <el-tag :type="priorityTagMap[item.priority]">{{ item.priority }}</el-tag>
            </div>
            <p class="strategy-content">{{ item.content }}</p>

            <div class="meta-row">
              <el-tag effect="plain">{{ item.tag }}</el-tag>
              <el-tag type="info" effect="plain">{{ item.owner }}</el-tag>
            </div>

            <div class="metric-row">
              <span>关联方向：{{ item.direction || '综合优化' }}</span>
              <span>目标：{{ item.target || '提升收益质量' }}</span>
            </div>

            <div class="action-row">
              <el-select v-model="item.status" size="small" @change="saveStrategy(item)">
                <el-option label="评估中" value="评估中" />
                <el-option label="执行中" value="执行中" />
                <el-option label="已采纳" value="已采纳" />
              </el-select>
              <div>
                <el-button link type="primary" @click="openDialog(item)">编辑</el-button>
                <el-button link type="danger" @click="remove(item.id)">删除</el-button>
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑策略' : '新增策略'" width="620px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="标题">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="标签">
          <el-input v-model="form.tag" placeholder="如：降本增效、产品结构、仓储优化" />
        </el-form-item>
        <el-form-item label="负责人">
          <el-input v-model="form.owner" />
        </el-form-item>
        <el-form-item label="策略方向">
          <el-input v-model="form.direction" placeholder="如：采摘效率、产品升级、仓储管理" />
        </el-form-item>
        <el-form-item label="目标">
          <el-input v-model="form.target" placeholder="如：降低人工占比、提升高值化比例" />
        </el-form-item>
        <el-form-item label="优先级">
          <el-select v-model="form.priority" style="width: 100%">
            <el-option label="高" value="高" />
            <el-option label="中" value="中" />
            <el-option label="低" value="低" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="评估中" value="评估中" />
            <el-option label="执行中" value="执行中" />
            <el-option label="已采纳" value="已采纳" />
          </el-select>
        </el-form-item>
        <el-form-item label="内容">
          <el-input v-model="form.content" type="textarea" :rows="4" />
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
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRoute, useRouter } from 'vue-router'
import { useBusinessStore } from '@/stores/businessStore'

const store = useBusinessStore()
const route = useRoute()
const router = useRouter()
const dialogVisible = ref(false)
const editingId = ref('')

const form = reactive({
  title: '',
  tag: '',
  owner: '',
  direction: '',
  target: '',
  priority: '中',
  status: '评估中',
  content: '',
})

const priorityTagMap = {
  高: 'danger',
  中: 'warning',
  低: 'success',
}

const totals = computed(() => {
  const revenue = store.economicsSegments.reduce((sum, item) => sum + Number(item.revenue || 0), 0)
  const cost = store.economicsSegments.reduce((sum, item) => sum + Number(item.cost || 0), 0)
  const profit = revenue - cost
  return { revenue, cost, profit, margin: revenue ? (profit / revenue) * 100 : 0 }
})

const overallMargin = computed(() => totals.value.margin)
const executingCount = computed(
  () => store.strategies.filter((item) => item.status === '执行中').length
)
const adoptedCount = computed(
  () => store.strategies.filter((item) => item.status === '已采纳').length
)

const highestCostSegment = computed(() => {
  if (!store.economicsSegments.length) return null
  return [...store.economicsSegments].sort((a, b) => Number(b.cost || 0) - Number(a.cost || 0))[0]
})

const lowestMarginSegment = computed(() => {
  if (!store.economicsSegments.length) return null
  return [...store.economicsSegments].sort((a, b) => {
    const marginA = a.revenue ? (a.revenue - a.cost) / a.revenue : -Infinity
    const marginB = b.revenue ? (b.revenue - b.cost) / b.revenue : -Infinity
    return marginA - marginB
  })[0]
})

const focusedSegment = computed(() => {
  const segmentId = route.query.segment
  if (!segmentId) return null
  return store.economicsSegments.find((item) => item.id === segmentId) || null
})

const strategyInsights = computed(() => {
  const insights = []
  const segment = focusedSegment.value

  if (segment) {
    const margin = segmentMargin(segment)
    const costShare = totals.value.cost ? (Number(segment.cost || 0) / totals.value.cost) * 100 : 0
    insights.push({
      title: '焦点业务毛利诊断',
      level: margin < 30 ? '高优先级' : '结构观察',
      tagType: margin < 30 ? 'danger' : 'success',
      summary: `${segment.name} 当前毛利率约 ${formatPercent(margin)}，在当前经营盘成本中占比约 ${formatPercent(costShare)}。`,
      action:
        margin < 30
          ? '优先从采摘人工、加工能耗、分级销售和渠道定价四个方向做降本提价。'
          : '说明这条业务具备一定盈利弹性，更适合继续做高值化和品牌化放大。',
    })

    insights.push({
      title: '焦点业务策略方向',
      level: '定向建议',
      tagType: 'warning',
      summary: `${segment.teaType || '该业务'} 当前经营模式为“${segment.mode || '未标注'}”，建议把策略优先级放在最直接影响该模式利润的环节。`,
      action: buildSegmentAdvice(segment),
    })
  }

  if (overallMargin.value < 30) {
    insights.push({
      title: '综合毛利率偏低',
      level: '高优先级',
      tagType: 'danger',
      summary: `当前经营盘综合毛利率约为 ${overallMargin.value.toFixed(1)}%，说明成本控制或产品结构仍有较大优化空间。`,
      action: '优先检查低毛利业务线，必要时压缩低价值订单或提高高值产品占比。',
    })
  } else {
    insights.push({
      title: '综合毛利率处于可运营区间',
      level: '持续优化',
      tagType: 'success',
      summary: `当前经营盘综合毛利率约为 ${overallMargin.value.toFixed(1)}%，具备继续做产品升级和渠道优化的基础。`,
      action: '下一步更适合围绕品牌溢价、产品分级和仓储周转做精细化提升。',
    })
  }

  if (highestCostSegment.value) {
    insights.push({
      title: '最高成本业务线',
      level: '重点关注',
      tagType: 'warning',
      summary: `${highestCostSegment.value.name} 当前成本最高，说明它是影响总盘成本的核心模块。`,
      action: '建议优先审视其采摘方式、人工投入、能耗和损耗控制。',
    })
  }

  if (lowestMarginSegment.value) {
    insights.push({
      title: '最低毛利业务线',
      level: '结构优化',
      tagType: 'info',
      summary: `${lowestMarginSegment.value.name} 的毛利空间相对最弱，更需要通过提价、降本或改结构来改善。`,
      action: '可考虑分级销售、切换渠道或把低值原料转入深加工和茶饮拼配。',
    })
  }

  return insights
})

const strategyMatrix = computed(() => [
  {
    title: '采摘效率优化',
    focus: '人工成本',
    description: '茶产业中人工通常占总成本的大头，尤其名优茶和手采场景更明显。',
    points: [
      '对低值原料茶和夏秋茶优先评估机采替代空间。',
      '把高人工环节集中在高溢价产品，避免“高成本做低值茶”。',
      '通过班组调度、鲜叶周转和采摘窗口管理降低无效工时。',
    ],
  },
  {
    title: '产品结构升级',
    focus: '收入端',
    description: '同一片鲜叶通过分级加工和渠道细分，收入表现可能完全不同。',
    points: [
      '优质春茶走名优茶或礼盒零售，普通鲜叶转工夫茶或茶饮原料。',
      '把夏秋茶利用从“低价处理”转成“拼配、袋泡、冷泡、提取物”等多层结构。',
      '通过等级分层让高价值原料不被平均化消耗。',
    ],
  },
  {
    title: '加工与能耗控制',
    focus: '加工成本',
    description: '绿茶杀青、红茶发酵、乌龙焙火、黑茶仓储都会形成不同的能耗和损耗结构。',
    points: [
      '建立工序能耗台账，识别高温、高时长和返工率异常环节。',
      '用稳定的工艺参数减少次品率和重复加工成本。',
      '把加工设备维护纳入预防性计划，避免故障停机放大损失。',
    ],
  },
  {
    title: '仓储与周转管理',
    focus: '库存占压',
    description: '成品包装、仓储损耗和库存资金占压，往往在后发酵茶和礼盒零售中更敏感。',
    points: [
      '高周转产品优先走轻库存策略，减少滞销包装积压。',
      '陈化型产品要把仓储成本和预期溢价一起看，而不是只看年份。',
      '建立批次、温湿度和出入库联动台账，减少仓储风险。',
    ],
  },
].filter((item) => {
  if (!focusedSegment.value) return true
  const keywords = `${focusedSegment.value.teaType || ''} ${focusedSegment.value.mode || ''} ${focusedSegment.value.name || ''}`
  if (keywords.includes('机采') || keywords.includes('原料') || keywords.includes('夏秋')) {
    return item.title !== '仓储与周转管理' || keywords.includes('仓')
  }
  return true
}))

function segmentMargin(item) {
  return item?.revenue ? ((Number(item.revenue || 0) - Number(item.cost || 0)) / Number(item.revenue || 0)) * 100 : 0
}

function formatPercent(value) {
  return `${Number(value || 0).toFixed(1)}%`
}

function buildSegmentAdvice(segment) {
  const text = `${segment.name} ${segment.teaType || ''} ${segment.mode || ''}`
  if (text.includes('机采') || text.includes('夏秋') || text.includes('原料')) {
    return '更适合围绕机采效率、拼配标准化、茶饮原料渠道和快速周转来提升利润。'
  }
  if (text.includes('绿茶') || text.includes('春茶')) {
    return '更适合围绕鲜叶分级、名优茶占比、杀青整形稳定性和礼盒零售溢价来提升收益。'
  }
  if (text.includes('红茶')) {
    return '更适合围绕发酵环境控制、能耗优化和等级化销售来提高单批利润。'
  }
  if (text.includes('黑茶') || text.includes('普洱') || text.includes('仓储')) {
    return '更适合围绕仓储成本、库存周转、包装等级和陈化节奏管理来优化现金流和利润。'
  }
  return '建议优先检查人工占比、加工损耗、定价结构和渠道匹配度。'
}

function backToEconomics(segmentId) {
  router.push({
    path: '/economics',
    query: {
      segment: segmentId,
    },
  })
}

function resetForm() {
  editingId.value = ''
  form.title = ''
  form.tag = ''
  form.owner = ''
  form.direction = ''
  form.target = ''
  form.priority = '中'
  form.status = '评估中'
  form.content = ''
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
  if (!form.title || !form.owner || !form.content) {
    ElMessage.warning('请补全策略标题、负责人和内容')
    return
  }

  store.saveStrategy({ id: editingId.value, ...form })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '策略已更新' : '策略已创建')
}

function saveStrategy(item) {
  store.saveStrategy(item)
  ElMessage.success('策略状态已更新')
}

function remove(id) {
  store.removeStrategy(id)
  ElMessage.success('策略已删除')
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.focus-alert {
  margin-top: -4px;
}

.hero-card,
.panel-card {
  border-radius: 22px;
}

.toolbar,
.strategy-head,
.action-row,
.meta-row,
.metric-row,
.insight-head,
.matrix-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.toolbar h2,
.toolbar h3,
.strategy-head h3,
.matrix-top h4 {
  margin: 0;
}

.toolbar p {
  margin: 8px 0 0;
  color: #606266;
}

.insight-list,
.matrix-grid {
  display: grid;
  gap: 14px;
}

.insight-card,
.matrix-card {
  padding: 16px 18px;
  border-radius: 18px;
  background: #f8faf7;
  border: 1px solid #e6eee3;
}

.insight-card p,
.matrix-card p,
.strategy-content {
  color: #606266;
  line-height: 1.8;
}

.insight-card p,
.insight-card span,
.matrix-card ul {
  margin: 10px 0 0;
}

.insight-actions,
.matrix-actions {
  margin-top: 10px;
}

.matrix-card ul {
  padding-left: 18px;
  color: #5c685f;
  line-height: 1.8;
}

.strategy-card {
  height: 100%;
}

.strategy-content {
  min-height: 84px;
}

.metric-row {
  margin-top: 12px;
  color: #6d776f;
  font-size: 13px;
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
