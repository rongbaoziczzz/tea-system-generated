<template>
  <div class="base-page">
    <el-card shadow="never" class="hero-card">
      <div class="toolbar">
        <div>
          <p class="eyebrow">Tea Garden Operation Base</p>
          <h2>茶园基地</h2>
          <p class="hero-copy">
            以地块为起点管理品种、面积、负责人和当前任务，并可直接派生作业计划，带动后续工单与追溯流程。
          </p>
        </div>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="基地数量" :value="store.bases.length" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="总面积" :value="totalArea" suffix="亩" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="关联计划" :value="linkedPlanCount" /></el-card>
      </el-col>
      <el-col :xs="12" :sm="12" :md="8" :lg="6">
        <el-card shadow="hover"><el-statistic title="重点地块" :value="focusBaseCount" /></el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :xl="16">
        <el-row :gutter="16">
          <el-col :xs="24" :md="12" :lg="8" v-for="item in store.bases" :key="item.id">
            <el-card shadow="hover" class="base-card">
              <div class="base-head">
                <div>
                  <h3>{{ item.name }}</h3>
                  <p>{{ item.variety }}</p>
                </div>
                <el-tag>{{ item.area }} 亩</el-tag>
              </div>

              <div class="meta-grid">
                <div class="meta-item">
                  <span>负责人</span>
                  <strong>{{ item.manager }}</strong>
                </div>
                <div class="meta-item">
                  <span>当前状态</span>
                  <strong>{{ item.status }}</strong>
                </div>
              </div>

              <div class="task-box">{{ item.task }}</div>

              <div class="action-row">
                <el-button type="primary" plain @click="createPlan(item)">生成作业计划</el-button>
                <el-button @click="openDialog(item)">编辑基地</el-button>
                <el-button link type="success" @click="openTwin(item)">查看数字孪生</el-button>
              </div>
            </el-card>
          </el-col>
        </el-row>
      </el-col>

      <el-col :xs="24" :xl="8">
        <div class="side-stack">
          <el-card shadow="hover" class="panel-card">
            <template #header>
              <div class="toolbar">
                <div>
                  <h3>基地串联建议</h3>
                  <p>基地不只是展示信息，更应该成为计划、工单和追溯的起点。</p>
                </div>
              </div>
            </template>

            <div class="insight-list">
              <article v-for="item in baseInsights" :key="item.title" class="insight-card">
                <strong>{{ item.title }}</strong>
                <p>{{ item.content }}</p>
              </article>
            </div>
          </el-card>

          <el-card shadow="hover" class="panel-card">
            <template #header>
              <div class="toolbar">
                <div>
                  <h3>基地流转链路</h3>
                  <p>把地块信息直接衔接到计划和执行过程里。</p>
                </div>
              </div>
            </template>

            <el-steps direction="vertical" :active="4" finish-status="success">
              <el-step title="基地建档" description="维护地块面积、品种、负责人和当前任务。" />
              <el-step title="生成作业计划" description="按地块状态快速派生巡园、采摘或加工准备计划。" />
              <el-step title="计划派生成工单" description="由计划承接到实际执行，明确负责人和截止时间。" />
              <el-step title="关键批次转追溯" description="在执行末端沉淀质量档案和扫码结果。" />
            </el-steps>
          </el-card>
        </div>
      </el-col>
    </el-row>

    <el-dialog v-model="dialogVisible" title="编辑茶园基地" width="560px">
      <el-form :model="form" label-width="92px">
        <el-form-item label="基地名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="面积">
          <el-input-number v-model="form.area" :min="1" style="width: 100%" />
        </el-form-item>
        <el-form-item label="茶类品种"><el-input v-model="form.variety" /></el-form-item>
        <el-form-item label="负责人"><el-input v-model="form.manager" /></el-form-item>
        <el-form-item label="当前状态"><el-input v-model="form.status" /></el-form-item>
        <el-form-item label="当前任务"><el-input v-model="form.task" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存基地</el-button>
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
const dialogVisible = ref(false)

const form = reactive({
  id: '',
  name: '',
  area: 0,
  variety: '',
  manager: '',
  status: '',
  task: '',
})

const totalArea = computed(() =>
  store.bases.reduce((sum, item) => sum + Number(item.area || 0), 0)
)

const linkedPlanCount = computed(() =>
  store.plans.filter((item) => store.bases.some((base) => base.name === item.zone)).length
)

const focusBaseCount = computed(() =>
  store.bases.filter((item) => String(item.status).includes('稳定') || String(item.status).includes('适合')).length
)

const baseInsights = computed(() => [
  {
    title: '地块信息应该成为排程入口',
    content: `当前共有 ${store.bases.length} 个基地档案，建议优先从基地派生巡园与采摘计划，而不是单独手工录入重复信息。`,
  },
  {
    title: '计划与地块应保持一一对应',
    content: `目前已有 ${linkedPlanCount.value} 项计划直接关联到具体基地，后续工单和追溯也应尽量保留这层来源关系。`,
  },
  {
    title: '重点地块要优先进入孪生与追溯链路',
    content: '适合样批试制、重点采摘窗口或高毛利品类的基地，建议优先接入数字孪生观察和质量追溯档案。 ',
  },
])

function openDialog(row) {
  Object.assign(form, row)
  dialogVisible.value = true
}

function submit() {
  store.saveBase({ ...form })
  dialogVisible.value = false
  ElMessage.success('茶园基地已更新。')
}

function createPlan(base) {
  const plan = store.createPlanFromBase(base, {
    linkedSegment: base.variety.includes('龙井') ? '名优绿茶春茶线' : '',
  })
  ElMessage.success(`已从 ${base.name} 生成作业计划。`)
  router.push({
    path: '/plan',
    query: {
      planId: plan.id,
    },
  })
}

function openTwin(base) {
  router.push({
    path: '/digital-twin',
    query: {
      base: base.name,
    },
  })
}
</script>

<style scoped>
.base-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.panel-card,
.base-card {
  border-radius: 8px;
}

.toolbar,
.base-head,
.action-row {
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

.toolbar h2,
.toolbar h3,
.base-head h3 {
  margin: 0;
}

.hero-copy,
.toolbar p,
.base-head p,
.insight-card p {
  margin: 8px 0 0;
  color: #5f6b63;
  line-height: 1.7;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-top: 16px;
}

.meta-item,
.task-box,
.insight-card {
  padding: 14px 16px;
  border-radius: 6px;
  background: linear-gradient(180deg, #f8fbf6 0%, #f2f7ef 100%);
  border: 1px solid #e5eedf;
}

.meta-item span {
  display: block;
  font-size: 12px;
  color: #7c8a7d;
}

.meta-item strong {
  display: block;
  margin-top: 8px;
  color: #243127;
}

.task-box {
  margin-top: 16px;
  color: #4e5e52;
  line-height: 1.7;
}

.action-row {
  margin-top: 16px;
}

.side-stack,
.insight-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
