<template>
  <div class="page">
    <el-card shadow="never">
      <h2>个人资料</h2>
      <p>维护当前登录账号的基础信息，身份角色由系统管理员统一管理。</p>
    </el-card>

    <el-card shadow="hover">
      <el-alert
        v-if="store.isVisitor"
        :closable="false"
        type="info"
        show-icon
        title="游客账号为只读身份，当前仅可查看个人资料，不能修改系统内信息。"
        style="margin-bottom: 16px"
      />
      <el-form :model="form" label-width="100px" style="max-width: 560px">
        <el-form-item label="姓名">
          <el-input v-model.trim="form.name" :disabled="store.isVisitor" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="form.username" disabled />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model.trim="form.phone" :disabled="store.isVisitor" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model.trim="form.email" :disabled="store.isVisitor" />
        </el-form-item>
        <el-form-item label="身份">
          <el-input :model-value="roleLabel" disabled />
        </el-form-item>
        <el-button type="primary" :loading="saving" :disabled="store.isVisitor" @click="save">保存修改</el-button>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useMonitorStore } from '@/stores/monitorStore'
import { ROLE_LABELS } from '@/constants/roles'

const store = useMonitorStore()
const saving = ref(false)

const form = reactive({
  name: '',
  username: '',
  phone: '',
  email: '',
  role: '',
})

const syncForm = () => {
  form.name = store.currentUser?.name || ''
  form.username = store.currentUser?.username || ''
  form.phone = store.currentUser?.phone || ''
  form.email = store.currentUser?.email || ''
  form.role = store.currentUser?.role || ''
}

const roleLabel = computed(() => ROLE_LABELS[form.role] || form.role || '未分配角色')

watch(() => store.currentUser, syncForm, { immediate: true, deep: true })

const save = async () => {
  if (store.isVisitor) {
    ElMessage.warning('游客账号当前为只读身份，不能修改资料。')
    return
  }
  saving.value = true
  try {
    await store.updateProfile(form)
    ElMessage.success('资料已更新')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '更新失败')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
</style>
