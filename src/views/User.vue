<template>
  <div class="page">
    <el-card shadow="never">
      <h2>用户管理</h2>
      <p>仅系统管理员可访问。你可以维护注册用户的身份和账号状态。</p>
    </el-card>

    <el-card shadow="hover">
      <div class="toolbar">
        <el-button type="primary" plain @click="loadData">刷新列表</el-button>
      </div>

      <el-table :data="users" stripe>
        <el-table-column prop="name" label="姓名" min-width="120" />
        <el-table-column prop="username" label="用户名" min-width="140" />
        <el-table-column label="角色" min-width="120">
          <template #default="{ row }">
            <el-tag>{{ ROLE_LABELS[row.role] || row.role }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" min-width="140" />
        <el-table-column prop="email" label="邮箱" min-width="180" />
        <el-table-column label="状态" min-width="120">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'success' : 'danger'">
              {{ USER_STATUS_LABELS[row.status] || row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="180" />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDialog(row)">编辑</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" title="编辑用户" width="520px">
      <el-form :model="form" label-position="top">
        <el-form-item label="姓名">
          <el-input v-model.trim="form.name" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model.trim="form.phone" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model.trim="form.email" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="form.role" style="width: 100%">
            <el-option v-for="item in ROLE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="账号状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option
              v-for="item in USER_STATUS_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveUser">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { useMonitorStore } from '@/stores/monitorStore'
import { ROLE_LABELS, ROLE_OPTIONS, USER_STATUS_LABELS, USER_STATUS_OPTIONS } from '@/constants/roles'

const store = useMonitorStore()
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref(null)
const users = computed(() => store.users)

const form = reactive({
  name: '',
  phone: '',
  email: '',
  role: 'researcher',
  status: 'active',
})

const loadData = async () => {
  try {
    await store.loadUsers()
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '加载用户失败')
  }
}

const openDialog = (row) => {
  editingId.value = row.id
  form.name = row.name || ''
  form.phone = row.phone || ''
  form.email = row.email || ''
  form.role = row.role || 'researcher'
  form.status = row.status || 'active'
  dialogVisible.value = true
}

const saveUser = async () => {
  if (!editingId.value) return

  saving.value = true
  try {
    await store.updateUser(editingId.value, form)
    ElMessage.success('用户信息已更新')
    dialogVisible.value = false
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '更新失败')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadData()
})
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}
</style>
