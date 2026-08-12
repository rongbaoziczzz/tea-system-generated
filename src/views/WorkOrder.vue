<template>
  <div class="work-page">
    <el-card shadow="never" class="hero-card">
      <div class="toolbar">
        <div>
          <p class="eyebrow">Execution Dispatch Center</p>
          <h2>工单中心</h2>
          <p class="hero-copy">
            承接作业计划的执行动作，统一记录任务来源、负责人、状态推进和追溯去向。
          </p>
        </div>
        <div class="hero-actions">
          <el-button @click="router.push('/plan')">返回作业计划</el-button>
          <el-button type="primary" @click="openDialog()">新建工单</el-button>
        </div>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="待派发" :value="pendingCount" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="处理中" :value="processingCount" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="已完成" :value="doneCount" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="来源计划" :value="linkedPlanCount" /></el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :xl="16">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="toolbar">
              <div>
                <h3>工单执行台账</h3>
                <p>支持按状态、负责人和区域筛选，并可直接跳转到追溯建档页面。</p>
              </div>
            </div>
          </template>

          <div class="filter-bar">
            <el-input v-model="keyword" placeholder="搜索工单名称、负责人、区域或来源" clearable />
            <el-select v-model="statusFilter" placeholder="状态筛选" clearable>
              <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
            </el-select>
          </div>

          <el-table :data="filteredWorkOrders" stripe>
            <el-table-column prop="title" label="工单名称" min-width="180" />
            <el-table-column prop="source" label="任务来源" min-width="170" show-overflow-tooltip />
            <el-table-column prop="zone" label="区域/车间" width="130" />
            <el-table-column prop="owner" label="负责人" width="110" />
            <el-table-column label="优先级" width="100">
              <template #default="{ row }">
                <el-tag :type="priorityTagMap[row.priority]">{{ row.priority }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="{ row }">
                <el-select v-model="row.status" size="small" @change="updateStatus(row)">
                  <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column prop="dueDate" label="截止时间" width="170" />
            <el-table-column prop="linkedSegment" label="经营关联" min-width="160" show-overflow-tooltip />
            <el-table-column prop="detail" label="执行说明" min-width="220" show-overflow-tooltip />
            <el-table-column label="操作" width="320" fixed="right">
              <template #default="{ row }">
                <div class="row-actions">
                  <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
                  <el-button link type="success" @click="openTraceability(row)">转追溯</el-button>
                  <el-button link type="warning" :disabled="!row.sourcePlanId" @click="openPlan(row)">来源计划</el-button>
                  <el-button link type="danger" @click="remove(row.id)">删除</el-button>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="8">
        <div class="side-stack">
          <el-card shadow="hover" class="panel-card">
            <template #header>
              <div class="toolbar">
                <div>
                  <h3>执行链路</h3>
                  <p>将作业计划、工单执行和质量追溯串在一起，减少重复录入。</p>
                </div>
              </div>
            </template>

            <el-steps direction="vertical" :active="4" finish-status="success">
              <el-step title="基地或计划触发任务" description="由茶园基地或作业计划明确本次执行对象和区域。" />
              <el-step title="工单承接执行" description="指定负责人、优先级和截止时间，形成可跟踪执行项。" />
              <el-step title="状态推进与留痕" description="执行过程中更新工单状态，并记录关键说明与异常。" />
              <el-step title="转入质量追溯" description="完成关键批次后可直接跳到追溯页建立档案。" />
            </el-steps>
          </el-card>

          <el-card shadow="hover" class="panel-card">
            <template #header>
              <div class="toolbar">
                <div>
                  <h3>执行提醒</h3>
                  <p>结合当前工单状态和来源情况给出处理建议。</p>
                </div>
              </div>
            </template>

            <div class="insight-list">
              <article v-for="item in workInsights" :key="item.title" class="insight-card">
                <strong>{{ item.title }}</strong>
                <p>{{ item.content }}</p>
              </article>
            </div>
          </el-card>
        </div>
      </el-col>
    </el-row>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑工单' : '新建工单'" width="620px">
      <el-form :model="form" label-width="92px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="工单名称">
              <el-input v-model="form.title" />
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
            <el-form-item label="任务来源">
              <el-input v-model="form.source" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="区域/车间">
              <el-input v-model="form.zone" />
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
            <el-form-item label="状态">
              <el-select v-model="form.status" style="width: 100%">
                <el-option v-for="item in statusOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="截止时间">
              <el-input v-model="form.dueDate" placeholder="例如 2026-04-27 18:00" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="经营关联">
              <el-input v-model="form.linkedSegment" placeholder="如 名优绿茶春茶线" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="执行说明">
          <el-input v-model="form.detail" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存工单</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useBusinessStore } from '@/stores/businessStore'

const router = useRouter()
const store = useBusinessStore()

const statusOptions = ['待派发', '处理中', '已完成']
const priorityOptions = ['高', '中', '低']

const keyword = ref('')
const statusFilter = ref('')
const dialogVisible = ref(false)
const editingId = ref('')

const form = reactive(createEmptyForm())

const priorityTagMap = {
  高: 'danger',
  中: 'warning',
  低: 'info',
}

const filteredWorkOrders = computed(() =>
  store.workOrders.filter((item) => {
    const text = [item.title, item.owner, item.source, item.zone, item.detail].filter(Boolean).join(' ')
    const hitKeyword = !keyword.value || text.includes(keyword.value)
    const hitStatus = !statusFilter.value || item.status === statusFilter.value
    return hitKeyword && hitStatus
  })
)

const pendingCount = computed(() => store.workOrders.filter((item) => item.status === '待派发').length)
const processingCount = computed(() => store.workOrders.filter((item) => item.status === '处理中').length)
const doneCount = computed(() => store.workOrders.filter((item) => item.status === '已完成').length)
const linkedPlanCount = computed(() => store.workOrders.filter((item) => item.sourcePlanId).length)

const workInsights = computed(() => {
  const insights = [
    {
      title: '工单应尽量承接计划来源',
      content: `当前 ${linkedPlanCount.value} 条工单已和作业计划建立来源关系，后续建议尽量通过计划派生工单，减少重复录入。`,
    },
    {
      title: '关键批次应同步追溯建档',
      content: '与鲜叶入厂、关键加工节点和等级复核有关的工单，可直接跳转到质量追溯页进行批次建档。',
    },
  ]

  if (pendingCount.value > 0) {
    insights.unshift({
      title: '仍有待派发工单',
      content: `当前还有 ${pendingCount.value} 条工单未进入处理状态，建议优先确认负责人和执行窗口。`,
    })
  }

  return insights
})

function createEmptyForm() {
  return {
    title: '',
    owner: '',
    source: '人工录入',
    zone: '',
    priority: '中',
    status: '待派发',
    dueDate: '',
    linkedSegment: '',
    detail: '',
    sourcePlanId: '',
  }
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
  if (!form.title || !form.owner) {
    ElMessage.warning('请补全工单名称和负责人后再保存。')
    return
  }

  store.saveWorkOrder({
    id: editingId.value,
    ...form,
  })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '工单已更新。' : '工单已创建。')
}

function updateStatus(row) {
  store.saveWorkOrder(row)
  ElMessage.success('工单状态已更新。')
}

function remove(id) {
  store.removeWorkOrder(id)
  ElMessage.success('工单已删除。')
}

function openPlan(row) {
  if (!row.sourcePlanId) return
  router.push({
    path: '/plan',
    query: {
      planId: row.sourcePlanId,
    },
  })
}

function openTraceability(row) {
  router.push({
    path: '/traceability',
    query: {
      batch: row.title,
      origin: row.zone || row.source,
      owner: row.owner,
      process: row.status === '已完成' ? '质检分级' : '加工准备',
      recommendation: row.linkedSegment || '建议建立批次追溯档案',
      notes: row.detail || '',
    },
  })
}
</script>

<style scoped>
.work-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.panel-card {
  border-radius: 8px;
}

.toolbar,
.hero-actions {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(260px, 2fr) minmax(180px, 1fr);
  gap: 10px;
  margin-bottom: 16px;
}

.row-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}

.row-actions :deep(.el-button) {
  margin-left: 0;
}

.eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #7d8a6f;
}

.toolbar h2,
.toolbar h3 {
  margin: 0;
}

.hero-copy,
.toolbar p,
.insight-card p {
  margin: 8px 0 0;
  color: #5f6b63;
  line-height: 1.7;
}

.side-stack,
.insight-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.insight-card {
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(180deg, #f8fbf6 0%, #f2f7ef 100%);
  border: 1px solid #e5eedf;
}

@media (max-width: 720px) {
  .toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .filter-bar {
    grid-template-columns: 1fr;
  }
}
</style>
