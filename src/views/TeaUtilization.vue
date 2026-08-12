<template>
  <div class="page">
    <el-card shadow="never">
      <div class="toolbar">
        <div>
          <h2>夏秋茶利用</h2>
          <p>维护渠道利用项目，跟踪转化率和推进进度。</p>
        </div>
        <el-button type="primary" @click="openDialog()">新增项目</el-button>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col v-for="item in store.utilizationStats" :key="item.id" :xs="12" :sm="12" :md="6">
        <el-card shadow="hover">
          <el-statistic :title="item.title" :value="item.value" :suffix="item.suffix" />
          <div class="trend">{{ item.trend }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="hover">
      <template #header>利用项目清单</template>
      <el-table :data="store.utilizationProjects" stripe>
        <el-table-column prop="name" label="项目名称" min-width="180" />
        <el-table-column prop="channel" label="利用方向" width="160" />
        <el-table-column prop="owner" label="负责人" width="120" />
        <el-table-column label="进度" width="180">
          <template #default="{ row }">
            <el-progress :percentage="row.progress" />
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="120" />
        <el-table-column label="操作" width="180">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row.id)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="editingId ? '编辑项目' : '新增项目'" width="560px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="项目名称"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="利用方向"><el-input v-model="form.channel" /></el-form-item>
        <el-form-item label="负责人"><el-input v-model="form.owner" /></el-form-item>
        <el-form-item label="进度">
          <el-slider v-model="form.progress" :min="0" :max="100" show-input />
        </el-form-item>
        <el-form-item label="状态"><el-input v-model="form.status" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useBusinessStore } from '@/stores/businessStore'

const store = useBusinessStore()
const dialogVisible = ref(false)
const editingId = ref('')

const form = reactive({
  name: '',
  channel: '',
  owner: '',
  progress: 0,
  status: '',
})

function resetForm() {
  editingId.value = ''
  form.name = ''
  form.channel = ''
  form.owner = ''
  form.progress = 0
  form.status = ''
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
  if (!form.name || !form.channel || !form.owner) {
    ElMessage.warning('请补全项目名称、方向和负责人')
    return
  }

  store.saveUtilizationProject({ id: editingId.value, ...form })
  dialogVisible.value = false
  ElMessage.success(editingId.value ? '项目已更新' : '项目已创建')
}

function remove(id) {
  store.removeUtilizationProject(id)
  ElMessage.success('项目已删除')
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar h2 {
  margin: 0 0 8px;
}

.toolbar p,
.trend {
  color: #606266;
}
</style>
