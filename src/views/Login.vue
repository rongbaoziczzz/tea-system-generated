<template>
  <div class="login-page">
    <div class="login-container">
      <div class="login-left">
        <div class="brand-row">
          <div class="brand-logo">T</div>
          <div>
            <p class="brand-kicker">Tea Digital Platform</p>
            <h1 class="brand-title">茶叶生长智能管理平台</h1>
          </div>
        </div>

        <p class="brand-description">
          面向茶园监测、历史分析、数字孪生与角色分级管理的一体化工作平台。
        </p>

        <div class="feature-panel">
          <div class="feature-head">
            <span>平台能力概览</span>
            <span class="feature-badge">Online</span>
          </div>

          <div class="feature-list">
            <div class="feature-item">
              <strong>角色分级</strong>
              <span>系统管理员、研究人员、游客</span>
            </div>
            <div class="feature-item">
              <strong>核心模块</strong>
              <span>数字孪生、历史记录、数据大屏</span>
            </div>
            <div class="feature-item">
              <strong>权限切换</strong>
              <span>登录后自动切换可见菜单与访问能力</span>
            </div>
          </div>
        </div>
      </div>

      <div class="login-right">
        <div class="login-card">
          <div class="login-header">
            <p class="login-kicker">Welcome Back</p>
            <h2>账号登录</h2>
            <p class="login-tip">请输入账号信息，系统将根据你的身份自动加载对应平台界面。</p>
          </div>

          <el-form :model="form" class="login-form" label-position="top" @submit.prevent>
            <el-form-item label="用户名">
              <el-input v-model.trim="form.username" size="large" placeholder="请输入用户名" />
            </el-form-item>

            <el-form-item label="密码">
              <el-input
                v-model="form.password"
                type="password"
                show-password
                size="large"
                placeholder="请输入密码"
                @keyup.enter="handleLogin"
              />
            </el-form-item>

            <div class="login-helper">
              <span>首次使用请先注册账号</span>
              <span>管理员账号由系统初始化</span>
            </div>

            <el-button type="primary" class="login-button" :loading="submitting" @click="handleLogin">
              登录进入平台
            </el-button>
          </el-form>

          <div class="login-footer">
            <span>还没有账号？</span>
            <el-button link type="primary" @click="router.push('/register')">立即注册</el-button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import { useMonitorStore } from '@/stores/monitorStore'
import { seedLogs } from '@/utils/logger'

seedLogs()

const router = useRouter()
const store = useMonitorStore()
const submitting = ref(false)
const form = reactive({ username: '', password: '' })

const handleLogin = async () => {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入用户名和密码')
    return
  }

  submitting.value = true
  try {
    await store.login(form.username, form.password)
    ElMessage.success('登录成功')
    router.push('/home')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '登录失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  padding: 32px 24px;
  background:
    radial-gradient(circle at top left, rgba(83, 156, 105, 0.14), transparent 24%),
    radial-gradient(circle at bottom right, rgba(210, 183, 112, 0.16), transparent 22%),
    linear-gradient(135deg, #eef3ef 0%, #f7faf8 52%, #edf4ef 100%);
}

.login-container {
  max-width: 1180px;
  min-height: calc(100vh - 64px);
  margin: 0 auto;
  display: flex;
  align-items: stretch;
  border-radius: 28px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid rgba(23, 57, 43, 0.08);
  box-shadow: 0 24px 70px rgba(18, 45, 31, 0.12);
}

.login-left {
  flex: 1 1 0;
  padding: 56px 52px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: linear-gradient(145deg, #103726 0%, #184b33 52%, #255f40 100%);
  color: #f4f8f4;
}

.brand-row {
  display: flex;
  align-items: center;
  gap: 18px;
}

.brand-logo {
  width: 56px;
  height: 56px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #f0d58b, #fff1c8);
  color: #173728;
  font-size: 24px;
  font-weight: 700;
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.18);
}

.brand-kicker {
  margin: 0 0 10px;
  font-size: 13px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.74);
}

.brand-title {
  margin: 0;
  font-size: 48px;
  line-height: 1.12;
  font-weight: 700;
}

.brand-description {
  max-width: 540px;
  margin: 28px 0 0;
  font-size: 16px;
  line-height: 1.9;
  color: rgba(244, 248, 244, 0.84);
}

.feature-panel {
  margin-top: 34px;
  padding: 24px;
  border-radius: 24px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.08);
}

.feature-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  font-size: 16px;
  font-weight: 600;
}

.feature-badge {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #f0d58b;
  font-size: 12px;
}

.feature-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.feature-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.feature-item strong {
  font-size: 15px;
  font-weight: 600;
}

.feature-item span {
  line-height: 1.7;
  color: rgba(244, 248, 244, 0.8);
}

.login-right {
  width: 440px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: linear-gradient(180deg, #f8fbf8, #f3f7f4);
}

.login-card {
  width: 100%;
  padding: 34px 30px 28px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(23, 57, 43, 0.08);
  box-shadow: 0 18px 42px rgba(22, 48, 35, 0.08);
}

.login-kicker {
  margin: 0 0 10px;
  color: #6d7a71;
  font-size: 12px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.login-header h2 {
  margin: 0;
  font-size: 34px;
  color: #18392b;
}

.login-tip {
  margin: 14px 0 28px;
  color: #6f7b73;
  line-height: 1.8;
}

.login-form :deep(.el-form-item) {
  margin-bottom: 20px;
}

.login-form :deep(.el-form-item__label) {
  font-weight: 600;
  color: #1b3d2d;
}

.login-form :deep(.el-input__wrapper) {
  min-height: 48px;
  border-radius: 14px;
  box-shadow: 0 0 0 1px rgba(22, 58, 40, 0.08) inset;
}

.login-helper {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: -4px 0 18px;
  color: #748078;
  font-size: 13px;
}

.login-button {
  width: 100%;
  min-height: 48px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #1b4a33, #266744);
  box-shadow: 0 14px 26px rgba(27, 74, 51, 0.18);
}

.login-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  margin-top: 20px;
  color: #6e7c72;
}

@media (max-width: 860px) {
  .login-container {
    flex-direction: column;
  }

  .login-right {
    width: 100%;
  }
}

@media (max-width: 640px) {
  .login-page {
    padding: 18px;
  }

  .login-container {
    min-height: auto;
    border-radius: 22px;
  }

  .login-left,
  .login-right {
    padding: 28px 22px;
  }

  .login-card {
    padding: 24px 20px 22px;
    border-radius: 20px;
  }

  .brand-title {
    font-size: 34px;
  }

  .login-helper {
    flex-direction: column;
    gap: 4px;
  }
}
</style>
