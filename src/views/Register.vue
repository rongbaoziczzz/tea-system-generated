<template>
  <div class="auth-shell">
    <el-card class="auth-card" shadow="hover">
      <h1>账号注册</h1>
      <p class="tip">新账号默认以游客身份注册，研究人员权限由系统管理员授予。</p>

      <el-form :model="form" label-position="top" @submit.prevent>
        <el-form-item label="姓名">
          <el-input v-model.trim="form.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model.trim="form.username" placeholder="4 到 24 位字母、数字或下划线" />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model.trim="form.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input v-model.trim="form.email" placeholder="请输入邮箱" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="请设置至少 8 位密码"
          />
        </el-form-item>
        <el-button type="primary" class="submit-btn" :loading="submitting" @click="submit">
          注册
        </el-button>
        <div class="footer">
          <span>已有账号？</span>
          <el-button link type="primary" @click="router.push('/login')">返回登录</el-button>
        </div>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useMonitorStore } from '@/stores/monitorStore'
import { ROLE_VISITOR } from '@/constants/roles'

const router = useRouter()
const store = useMonitorStore()
const submitting = ref(false)

const form = reactive({
  name: '',
  username: '',
  phone: '',
  email: '',
  password: '',
  role: ROLE_VISITOR,
})

const submit = async () => {
  if (!form.name || !form.username || !form.password) {
    ElMessage.warning('请补全必填信息')
    return
  }

  submitting.value = true
  try {
    await store.register(form)
    ElMessage.success('注册成功，请登录平台')
    router.push('/login')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '注册失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-shell {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background:
    linear-gradient(160deg, rgba(255, 243, 213, 0.58), rgba(224, 243, 226, 0.88)),
    linear-gradient(135deg, #e9f6df, #b7d8c0);
}

.auth-card {
  width: min(520px, 100%);
  border-radius: 24px;
}

h1 {
  margin: 0;
  color: #173728;
}

.tip {
  margin: 10px 0 20px;
  color: #6b7280;
}

.submit-btn {
  width: 100%;
}

.footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  color: #6b7280;
}
</style>
