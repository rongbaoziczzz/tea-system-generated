<template>
  <div class="plan-page">
    <el-card shadow="never" class="hero-card">
      <div class="hero-header">
        <div>
          <p class="eyebrow">Production Scheduling Workspace</p>
          <h2>作业计划中心</h2>
          <p class="hero-copy">
            围绕茶园巡查、采摘组织、加工准备和质量复核建立统一排程，让计划、执行与工单联动起来。
          </p>
        </div>
        <div class="hero-actions">
          <el-button @click="createFromTemplate(templateLibrary[0])">快速生成今日巡园计划</el-button>
          <el-button type="primary" @click="openDialog()">新建作业计划</el-button>
        </div>
      </div>

      <div class="hero-tags">
        <el-tag effect="plain" type="success">已排程 {{ normalizedPlans.length }} 项</el-tag>
        <el-tag effect="plain" type="warning">今日到期 {{ dueTodayCount }} 项</el-tag>
        <el-tag effect="plain" type="danger">逾期 {{ overdueCount }} 项</el-tag>
        <el-tag effect="plain">已关联工单 {{ linkedWorkOrderCount }} 项</el-tag>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="计划总数" :value="normalizedPlans.length" />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="执行中" :value="runningCount" />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="已完成" :value="completedCount" />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="高优先级" :value="highPriorityCount" />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="今日到期" :value="dueTodayCount" />
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="4">
        <el-card shadow="hover">
          <el-statistic title="逾期待处理" :value="overdueCount" />
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="content-grid">
      <el-col :xs="24" :xl="16">
        <el-card shadow="hover" class="section-card">
          <template #header>
            <div class="section-header">
              <div>
                <h3>作业排程看板</h3>
                <p>支持按状态、优先级、区域和负责人筛选，并可直接派生成工单。</p>
              </div>
            </div>
          </template>

          <div class="filter-bar">
            <el-input
              v-model="keyword"
              placeholder="搜索计划名称、负责人、区域或备注"
              clearable
            />
            <el-select v-model="statusFilter" placeholder="状态筛选" clearable>
              <el-option
                v-for="item in statusOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
            <el-select v-model="priorityFilter" placeholder="优先级" clearable>
              <el-option
                v-for="item in priorityOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
            <el-select v-model="zoneFilter" placeholder="作业区域" clearable>
              <el-option
                v-for="item in zoneOptions"
                :key="item"
                :label="item"
                :value="item"
              />
            </el-select>
          </div>

          <el-table :data="filteredPlans" stripe>
            <el-table-column prop="name" label="计划名称" min-width="180" />
            <el-table-column prop="type" label="任务类型" width="120" />
            <el-table-column prop="zone" label="作业区域" width="120" />
            <el-table-column prop="owner" label="负责人" width="110" />
            <el-table-column label="优先级" width="100">
              <template #default="{ row }">
                <el-tag :type="priorityTagMap[row.priority]">{{ row.priority }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="进度" width="120">
              <template #default="{ row }">
                <el-progress
                  :percentage="row.progress"
                  :stroke-width="10"
                  :color="progressColor(row.progress)"
                />
              </template>
            </el-table-column>
            <el-table-column prop="deadline" label="截止时间" width="170" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="statusTagMap[row.status]">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="linkedSegment" label="经营关联" min-width="160" show-overflow-tooltip />
            <el-table-column prop="detail" label="执行说明" min-width="220" show-overflow-tooltip />
            <el-table-column label="操作" width="280" fixed="right">
              <template #default="{ row }">
                <div class="row-actions">
                  <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
                  <el-button link type="success" @click="advanceStatus(row)">推进状态</el-button>
                  <el-button link type="warning" @click="createWorkOrder(row)">派生成工单</el-button>
                  <el-button link type="danger" @click="remove(row.id)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="8">
        <div class="side-stack">
          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>本周执行节奏</h3>
                  <p>优先关注即将到期与逾期任务，避免采摘、加工和复核脱节。</p>
                </div>
              </div>
            </template>

            <el-timeline>
              <el-timeline-item
                v-for="item in timelinePlans"
                :key="item.id"
                :timestamp="item.deadline || '待排期'"
                :type="timelineType(item)"
              >
                <div class="timeline-title">{{ item.name }}</div>
                <div class="timeline-desc">
                  {{ item.zone }} · {{ item.owner }} · {{ item.status }}
                </div>
              </el-timeline-item>
            </el-timeline>
          </el-card>

          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>计划模板库</h3>
                  <p>结合茶园常见作业链路，快速生成一批结构完整的计划草案。</p>
                </div>
              </div>
            </template>

            <div class="template-list">
              <div
                v-for="template in templateLibrary"
                :key="template.name"
                class="template-card"
              >
                <div class="template-top">
                  <div>
                    <h4>{{ template.name }}</h4>
                    <p>{{ template.summary }}</p>
                  </div>
                  <el-tag size="small" :type="priorityTagMap[template.priority]">
                    {{ template.priority }}
                  </el-tag>
                </div>
                <div class="template-meta">
                  <span>{{ template.type }}</span>
                  <span>{{ template.zone }}</span>
                  <span>{{ template.cycle }}</span>
                </div>
                <el-button type="primary" plain @click="createFromTemplate(template)">
                  一键生成
                </el-button>
              </div>
            </div>
          </el-card>

          <el-card shadow="hover" class="section-card">
            <template #header>
              <div class="section-header">
                <div>
                  <h3>计划建议</h3>
                  <p>根据当前经营盘、基地信息和执行状态，给出排程提醒。</p>
                </div>
              </div>
            </template>

            <div class="insight-list">
              <div v-for="item in planningInsights" :key="item.title" class="insight-card">
                <div class="insight-title">{{ item.title }}</div>
                <p>{{ item.content }}</p>
              </div>
            </div>
          </el-card>
        </div>
      </el-col>
    </el-row>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑作业计划' : '新建作业计划'" width="680px">
      <el-form :model="form" label-width="96px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="计划名称">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="任务类型">
              <el-select v-model="form.type" style="width: 100%">
                <el-option v-for="item in typeOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="作业区域">
              <el-select v-model="form.zone" filterable allow-create default-first-option style="width: 100%">
                <el-option v-for="item in baseOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="负责人">
              <el-input v-model="form.owner" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="截止时间">
              <el-input v-model="form.deadline" placeholder="例如 2026-04-27 16:00" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="优先级">
              <el-select v-model="form.priority" style="width: 100%">
                <el-option v-for="item in priorityOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="完成进度">
              <el-slider v-model="form.progress" :step="5" show-input :max="100" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="资源需求">
              <el-input v-model="form.resources" placeholder="如 12 人采摘组、2 台杀青机" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="目标产出">
              <el-input v-model="form.outputTarget" placeholder="如 鲜叶 380kg / 精制样 8 份" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="经营关联">
          <el-select
            v-model="form.linkedSegment"
            clearable
            filterable
            allow-create
            default-first-option
            style="width: 100%"
          >
            <el-option
              v-for="item in economicsSegmentOptions"
              :key="item"
              :label="item"
              :value="item"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="验收标准">
          <el-input
            v-model="form.acceptance"
            type="textarea"
            :rows="2"
            placeholder="如 鲜叶完整率≥92%，含杂率≤1.5%，采后 2 小时内完成入厂"
          />
        </el-form-item>

        <el-form-item label="执行说明">
          <el-input v-model="form.detail" type="textarea" :rows="3" />
        </el-form-item>

        <el-form-item label="下一步动作">
          <el-input
            v-model="form.nextAction"
            type="textarea"
            :rows="2"
            placeholder="如 完成采摘后直接转工单，通知加工班组准备摊放"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存计划</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useBusinessStore } from '@/stores/businessStore'

const store = useBusinessStore()

const keyword = ref('')
const statusFilter = ref('')
const priorityFilter = ref('')
const zoneFilter = ref('')
const dialogVisible = ref(false)
const editingId = ref('')

const statusOptions = ['待执行', '执行中', '已完成']
const priorityOptions = ['高', '中', '低']
const typeOptions = ['茶园巡查', '采摘组织', '加工准备', '质量复核', '设备维护', '仓储调度']

const form = reactive(createEmptyForm())

const statusTagMap = {
  待执行: 'warning',
  执行中: 'primary',
  已完成: 'success',
}

const priorityTagMap = {
  高: 'danger',
  中: 'warning',
  低: 'info',
}

const templateLibrary = [
  {
    name: '晨间茶园巡查与含水评估',
    type: '茶园巡查',
    zone: 'A区示范茶园',
    owner: '巡园组长',
    priority: '高',
    cycle: '每日 06:30',
    progress: 0,
    summary: '适用于采摘前快速判断露水、叶色、虫情和机采通行条件。',
    resources: '2 人巡查组、手持记录终端',
    outputTarget: '完成 3 个地块巡查记录',
    linkedSegment: '名优绿茶春茶线',
    acceptance: '巡查记录完整，异常点位全部留痕并形成提醒。',
    detail: '重点记录叶面湿度、芽头整齐度、病虫迹象和道路通行状态。',
    nextAction: '若露水偏重，则推迟采摘并同步加工准备计划。',
  },
  {
    name: '夏秋茶集中采摘排班',
    type: '采摘组织',
    zone: 'B区机采作业带',
    owner: '采摘主管',
    priority: '高',
    cycle: '每批次前 1 天',
    progress: 0,
    summary: '适用于机采或手采混合作业，强调人员排班与运输衔接。',
    resources: '12 人采摘组、2 台机采设备、运输车 1 台',
    outputTarget: '鲜叶 350-450kg',
    linkedSegment: '夏秋茶机采与茶饮原料线',
    acceptance: '采后 2 小时内完成入厂，鲜叶完整率达到计划标准。',
    detail: '提前核对天气窗口、道路条件、交接点位和过磅安排。',
    nextAction: '采后自动派生成工单并通知初制班组。',
  },
  {
    name: '红茶发酵前加工准备',
    type: '加工准备',
    zone: '初制车间 1 号线',
    owner: '车间班长',
    priority: '中',
    cycle: '每批次前 2 小时',
    progress: 0,
    summary: '用于红茶、乌龙茶等需精细控制摊放和发酵条件的工艺段。',
    resources: '车间 6 人、摊放架、温湿度记录表',
    outputTarget: '完成设备清场与工艺参数确认',
    linkedSegment: '工夫红茶加工线',
    acceptance: '设备、环境和人员交接全部完成，工艺参数可追溯。',
    detail: '检查摊放区温湿度、风机状态、揉捻机与发酵区卫生。',
    nextAction: '准备完成后进入批次工单执行。',
  },
]

const normalizedPlans = computed(() =>
  store.plans.map((item) => ({
    ...item,
    status: statusOptions.includes(item.status) ? item.status : '待执行',
    priority: priorityOptions.includes(item.priority) ? item.priority : '中',
    progress: Number.isFinite(Number(item.progress))
      ? Math.min(100, Math.max(0, Number(item.progress)))
      : inferProgressFromStatus(item.status),
    resources: item.resources || '待补充',
    outputTarget: item.outputTarget || '待补充',
    acceptance: item.acceptance || '按作业规范验收',
    nextAction: item.nextAction || '根据执行结果决定是否派生成工单',
    linkedSegment: item.linkedSegment || '',
  }))
)

const zoneOptions = computed(() =>
  [...new Set(normalizedPlans.value.map((item) => item.zone).filter(Boolean))]
)

const baseOptions = computed(() => {
  const options = store.bases.map((item) => item.name).filter(Boolean)
  return [...new Set([...options, ...zoneOptions.value])]
})

const economicsSegmentOptions = computed(() =>
  [...new Set(store.economicsSegments.map((item) => item.name).filter(Boolean))]
)

const filteredPlans = computed(() =>
  normalizedPlans.value.filter((item) => {
    const text = [item.name, item.owner, item.zone, item.detail, item.linkedSegment]
      .filter(Boolean)
      .join(' ')
    const hitKeyword = !keyword.value || text.includes(keyword.value)
    const hitStatus = !statusFilter.value || item.status === statusFilter.value
    const hitPriority = !priorityFilter.value || item.priority === priorityFilter.value
    const hitZone = !zoneFilter.value || item.zone === zoneFilter.value
    return hitKeyword && hitStatus && hitPriority && hitZone
  })
)

const runningCount = computed(
  () => normalizedPlans.value.filter((item) => item.status === '执行中').length
)
const completedCount = computed(
  () => normalizedPlans.value.filter((item) => item.status === '已完成').length
)
const highPriorityCount = computed(
  () => normalizedPlans.value.filter((item) => item.priority === '高').length
)
const dueTodayCount = computed(
  () => normalizedPlans.value.filter((item) => isDueToday(item.deadline)).length
)
const overdueCount = computed(
  () =>
    normalizedPlans.value.filter(
      (item) => item.status !== '已完成' && isOverdue(item.deadline)
    ).length
)
const linkedWorkOrderCount = computed(() => store.workOrders.length)

const timelinePlans = computed(() =>
  [...normalizedPlans.value]
    .sort((a, b) => toTimestamp(a.deadline) - toTimestamp(b.deadline))
    .slice(0, 6)
)

const planningInsights = computed(() => {
  const insights = [
    {
      title: '采摘与加工要保持同节奏',
      content:
        '作业计划应尽量把采摘完成时间、运输到厂时间和初制准备完成时间串成一条链，避免鲜叶等待过久导致含水和香气损失。',
    },
    {
      title: '高毛利业务优先保障资源',
      content: store.economicsSegments.length
        ? `当前经营盘中可优先参考“${topRevenueSegmentName.value}”的资源配置方式，保证高价值茶类在关键窗口期有足够人手和设备。`
        : '建议将高价值茶类、重点批次和样品复核任务放在优先排程池中，保障关键窗口期资源。 ',
    },
    {
      title: '基地状态要和作业计划联动',
      content: store.bases.length
        ? `当前共有 ${store.bases.length} 个基地/地块信息可作为排程参考，计划中应明确区域、负责人和验收口径。`
        : '建议为每项计划明确作业区域和负责人，避免计划写成泛化任务而无法落地执行。',
    },
  ]

  if (overdueCount.value > 0) {
    insights.unshift({
      title: '存在逾期任务需要优先消化',
      content: `当前仍有 ${overdueCount.value} 项计划逾期未完成，建议先转成工单或重新排期，防止后续计划继续堆积。`,
    })
  }

  if (highPriorityCount.value > runningCount.value) {
    insights.push({
      title: '高优先级计划偏多',
      content:
        '如果大量计划都被标记为高优先级，会削弱排程区分度。建议只把受天气、鲜叶窗口或设备切换影响明显的事项设为高优先级。',
    })
  }

  return insights
})

const topRevenueSegmentName = computed(() => {
  const target = [...store.economicsSegments].sort((a, b) => Number(b.revenue) - Number(a.revenue))[0]
  return target?.name || '高价值业务'
})

function createEmptyForm() {
  return {
    name: '',
    type: '茶园巡查',
    zone: '',
    owner: '',
    deadline: '',
    status: '待执行',
    priority: '中',
    progress: 0,
    resources: '',
    outputTarget: '',
    linkedSegment: '',
    acceptance: '',
    detail: '',
    nextAction: '',
  }
}

function inferProgressFromStatus(status) {
  if (status === '已完成') return 100
  if (status === '执行中') return 55
  return 0
}

function resetForm() {
  editingId.value = ''
  Object.assign(form, createEmptyForm())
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
  if (!form.name || !form.owner || !form.deadline || !form.zone) {
    ElMessage.warning('请补全计划名称、作业区域、负责人和截止时间后再保存。')
    return
  }

  store.savePlan({
    id: editingId.value,
    ...form,
  })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '作业计划已更新。' : '作业计划已创建。')
}

function remove(id) {
  store.removePlan(id)
  ElMessage.success('作业计划已删除。')
}

function createWorkOrder(plan) {
  store.createWorkOrderFromPlan(plan)
  ElMessage.success('已根据当前计划派生成工单。')
}

function createFromTemplate(template) {
  const deadline = todayAt(template.cycle.includes('06:30') ? '08:30' : '17:00')
  store.savePlan({
    ...template,
    deadline,
    status: '待执行',
    progress: 0,
  })
  ElMessage.success(`已生成计划：${template.name}`)
}

function advanceStatus(plan) {
  const nextStatusMap = {
    待执行: { status: '执行中', progress: Math.max(plan.progress, 35) },
    执行中: { status: '已完成', progress: 100 },
    已完成: { status: '已完成', progress: 100 },
  }
  const next = nextStatusMap[plan.status] || nextStatusMap.待执行
  store.savePlan({
    ...plan,
    ...next,
  })
  ElMessage.success(`计划状态已更新为“${next.status}”。`)
}

function progressColor(progress) {
  if (progress >= 100) return '#33a06f'
  if (progress >= 60) return '#409eff'
  if (progress >= 30) return '#e6a23c'
  return '#909399'
}

function timelineType(item) {
  if (item.status === '已完成') return 'success'
  if (isOverdue(item.deadline)) return 'danger'
  if (item.priority === '高') return 'warning'
  return 'primary'
}

function toTimestamp(value) {
  const time = Date.parse(String(value).replace(/-/g, '/'))
  return Number.isNaN(time) ? Number.MAX_SAFE_INTEGER : time
}

function isDueToday(value) {
  const date = new Date(toTimestamp(value))
  const now = new Date()
  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

function isOverdue(value) {
  const timestamp = toTimestamp(value)
  return timestamp !== Number.MAX_SAFE_INTEGER && timestamp < Date.now()
}

function todayAt(hm) {
  const now = new Date()
  const [hours, minutes] = hm.split(':').map(Number)
  const date = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Number.isFinite(hours) ? hours : 17,
    Number.isFinite(minutes) ? minutes : 0
  )
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`
}
</script>

<style scoped>
.plan-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.section-card {
  border-radius: 8px;
}

.hero-header,
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.hero-header h2,
.section-header h3,
.template-top h4 {
  margin: 0;
}

.eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #7d8a6f;
}

.hero-copy,
.section-header p,
.template-top p,
.insight-card p,
.timeline-desc {
  margin: 8px 0 0;
  color: #5f6b63;
  line-height: 1.7;
}

.hero-actions,
.hero-tags,
.template-meta {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-tags {
  margin-top: 18px;
}

.content-grid {
  align-items: stretch;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(260px, 2fr) repeat(3, minmax(150px, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.row-actions :deep(.el-button) {
  margin-left: 0;
}

.side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.timeline-title,
.insight-title {
  font-weight: 600;
  color: #243127;
}

.template-list,
.insight-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.template-card,
.insight-card {
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(180deg, #f8fbf6 0%, #f2f7ef 100%);
  border: 1px solid #e5eedf;
}

.template-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.template-meta {
  margin: 12px 0;
  font-size: 13px;
  color: #6f7d70;
}

@media (max-width: 900px) {
  .hero-header,
  .section-header {
    flex-direction: column;
  }

  .filter-bar {
    grid-template-columns: 1fr;
  }
}
</style>
