<template>
  <div class="layout-shell">
    <el-container class="layout-container">
      <el-aside width="224px" class="aside">
        <div class="logo-block">
          <div class="logo-copy">
            <div class="logo-header">
              <div class="logo-mark" aria-hidden="true">
                <img :src="teaEmblem" alt="茶叶平台标识" class="logo-mark-image" />
              </div>
              <div class="logo-texts">
                <div class="logo-title">茶叶生长智管平台</div>
                <div class="logo-sub">监测、预警、分析、决策一体化平台</div>
              </div>
            </div>
          </div>
        </div>

        <el-scrollbar>
          <el-menu
            :default-active="activeMenu"
            class="menu"
            background-color="transparent"
            text-color="#d7efe3"
            active-text-color="#ffffff"
            router
          >
            <el-menu-item v-for="item in menuItems" :key="item.path" :index="item.path">
              <span>{{ item.meta.title }}</span>
            </el-menu-item>
          </el-menu>
        </el-scrollbar>
      </el-aside>

      <el-container>
        <el-header class="header">
          <div class="header-left">
            <el-button
              class="mobile-menu-button"
              :icon="MenuIcon"
              circle
              aria-label="Open navigation"
              @click="mobileMenuOpen = true"
            />
            <span class="page-title">{{ route.meta.title || '平台工作台' }}</span>
          </div>

          <div class="header-right">
            <el-tag v-if="store.currentUser" type="success">{{ roleLabel }}</el-tag>
            <el-tag v-if="businessStore.syncing" type="warning">业务数据同步中</el-tag>
            <el-tooltip v-if="businessStore.syncError" :content="businessStore.syncError" placement="bottom">
              <el-tag type="danger">业务数据同步异常</el-tag>
            </el-tooltip>
            <el-dropdown>
              <span class="user-box">
                {{ store.currentUser?.name || '未登录用户' }}
                <el-icon style="margin-left: 4px"><ArrowDown /></el-icon>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="router.push('/profile')">个人资料</el-dropdown-item>
                  <el-dropdown-item
                    v-if="store.currentUser?.role !== 'visitor'"
                    @click="router.push('/settings')"
                  >
                    系统设置
                  </el-dropdown-item>
                  <el-dropdown-item divided @click="handleLogout">退出登录</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </el-header>

        <el-main class="main">
          <router-view />
        </el-main>
      </el-container>
    </el-container>

    <el-drawer
      v-model="mobileMenuOpen"
      direction="ltr"
      size="min(82vw, 300px)"
      :with-header="false"
      class="mobile-nav-drawer"
    >
      <div class="mobile-nav-brand">
        <img :src="teaEmblem" alt="Tea Digital Platform" class="mobile-nav-logo" />
        <div>
          <strong>茶叶生长智管平台</strong>
          <span>园区监测与生产管理</span>
        </div>
      </div>
      <el-menu :default-active="activeMenu" router @select="mobileMenuOpen = false">
        <el-menu-item v-for="item in menuItems" :key="item.path" :index="item.path">
          <span>{{ item.meta.title }}</span>
        </el-menu-item>
      </el-menu>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDown, Menu as MenuIcon } from '@element-plus/icons-vue'
import { useMonitorStore } from '@/stores/monitorStore'
import { useBusinessStore } from '@/stores/businessStore'
import { ROLE_LABELS } from '@/constants/roles'
import teaEmblem from '@/assets/branding/tea-emblem.svg'

const route = useRoute()
const router = useRouter()
const store = useMonitorStore()
const businessStore = useBusinessStore()
const mobileMenuOpen = ref(false)

watch(
  () => [store.demoMode, store.currentUser?.id, store.authToken],
  ([demoMode]) => {
    void businessStore.hydrate({ demoMode, force: true })
  },
  { immediate: true }
)

const menuItems = computed(() =>
  router
    .getRoutes()
    .filter((item) => item.meta?.menu)
    .filter((item) => !item.meta?.roles?.length || item.meta.roles.includes(store.currentUser?.role))
    .sort((a, b) => (a.meta.order || 0) - (b.meta.order || 0))
)

const activeMenu = computed(() => route.path)
const roleLabel = computed(() => ROLE_LABELS[store.currentUser?.role] || '未识别角色')

async function handleLogout() {
  await store.logout()
  router.push('/login')
}
</script>

<style scoped>
.layout-shell {
  background: var(--app-bg);
}

.layout-container {
  height: 100vh;
}

.aside {
  background: linear-gradient(180deg, #1f4e3c 0%, #2a624b 58%, #2f6c52 100%);
  color: #fff;
  border-right: 1px solid rgba(255, 255, 255, 0.1);
}

.logo-block {
  padding: 14px 14px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 0;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.04), rgba(255, 255, 255, 0));
}

.logo-copy {
  min-width: 0;
}

.logo-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-mark {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  flex: 0 0 42px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.03));
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.18),
    0 6px 14px rgba(7, 24, 18, 0.12);
}

.logo-mark-image {
  width: 32px;
  height: 32px;
  display: block;
}

.logo-texts {
  min-width: 0;
  flex: 1;
}

.logo-title {
  font-weight: 700;
  font-size: 15px;
  line-height: 1.2;
  letter-spacing: 0.01em;
  color: #f7fbf8;
  word-break: keep-all;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.logo-sub {
  margin-top: 4px;
  font-size: 9px;
  line-height: 1.35;
  letter-spacing: 0.01em;
  color: rgba(231, 243, 236, 0.76);
}

.menu {
  border-right: none;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--panel-bg);
  border-bottom: 1px solid var(--panel-border);
  color: var(--text-primary);
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.page-title {
  font-weight: 700;
  font-size: 18px;
}

.user-box {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  color: var(--text-primary);
}

.main {
  background: var(--app-bg);
}

.mobile-menu-button {
  display: none;
}

:global(.mobile-nav-drawer .el-drawer__body) {
  padding: 0;
}

.mobile-nav-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 16px;
  color: #f7fbf8;
  background: #1f4e3c;
}

.mobile-nav-brand div {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.mobile-nav-brand strong {
  font-size: 14px;
}

.mobile-nav-brand span {
  font-size: 11px;
  color: rgba(231, 243, 236, 0.76);
}

.mobile-nav-logo {
  width: 36px;
  height: 36px;
}

@media (max-width: 768px) {
  .aside {
    display: none;
  }

  .mobile-menu-button {
    display: inline-flex;
    flex: 0 0 auto;
  }

  .header {
    min-height: 56px;
    height: auto;
    padding: 8px 12px;
    gap: 8px;
  }

  .header-left,
  .header-right {
    min-width: 0;
    gap: 8px;
  }

  .page-title {
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-right > :deep(.el-tag),
  .header-right > :deep(.el-button) {
    display: none;
  }

  .user-box {
    max-width: 104px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .main {
    padding: 12px;
  }
}
</style>
