import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '@/layout/MainLayout.vue'
import { ROLE_ADMIN, ROLE_RESEARCHER } from '@/constants/roles'
import { STORAGE_KEYS } from '@/constants/storageKeys'

const TITLE_SUFFIX = '茶叶生长智能管理平台'

const routes = [
  { path: '/login', component: () => import('@/views/Login.vue'), meta: { title: '登录' } },
  { path: '/register', component: () => import('@/views/Register.vue'), meta: { title: '注册' } },
  {
    path: '/mobile-result',
    component: () => import('@/views/MobileResult.vue'),
    meta: { title: '移动端追溯结果' },
  },
  {
    path: '/',
    component: MainLayout,
    redirect: '/home',
    meta: { requiresAuth: true },
    children: [
      { path: '/home', component: () => import('@/views/Home.vue'), meta: { title: '首页', menu: true, order: 1 } },
      { path: '/data-screen', component: () => import('@/views/DataScreen.vue'), meta: { title: '数据大屏', menu: true, order: 2 } },
      {
        path: '/device',
        component: () => import('@/views/Device.vue'),
        meta: { title: '设备管理', menu: true, order: 3, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      { path: '/digital-twin', component: () => import('@/views/DigitalTwin.vue'), meta: { title: '数字孪生', menu: true, order: 4 } },
      { path: '/traceability', component: () => import('@/views/Traceability.vue'), meta: { title: '质量追溯', menu: true, order: 5 } },
      {
        path: '/economics',
        component: () => import('@/views/Economics.vue'),
        meta: { title: '经济分析', menu: true, order: 6, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      { path: '/history', component: () => import('@/views/History.vue'), meta: { title: '历史记录', menu: true, order: 7 } },
      { path: '/knowledge', component: () => import('@/views/Knowledge.vue'), meta: { title: '知识库', menu: true, order: 8 } },
      {
        path: '/plan',
        component: () => import('@/views/Plan.vue'),
        meta: { title: '作业计划', menu: true, order: 9, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      { path: '/profile', component: () => import('@/views/Profile.vue'), meta: { title: '个人资料', menu: true, order: 10 } },
      {
        path: '/settings',
        component: () => import('@/views/Settings.vue'),
        meta: { title: '系统设置', menu: true, order: 11, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      {
        path: '/strategy',
        component: () => import('@/views/Strategy.vue'),
        meta: { title: '经营策略', menu: true, order: 12, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      {
        path: '/system-log',
        component: () => import('@/views/SystemLog.vue'),
        meta: { title: '系统日志', menu: true, order: 13, roles: [ROLE_ADMIN] },
      },
      {
        path: '/tea-base',
        component: () => import('@/views/TeaBase.vue'),
        meta: { title: '茶园基地', menu: true, order: 14, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      {
        path: '/tea-utilization',
        component: () => import('@/views/TeaUtilization.vue'),
        meta: { title: '茶叶利用', menu: true, order: 15, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
      {
        path: '/user',
        component: () => import('@/views/User.vue'),
        meta: { title: '用户管理', menu: true, order: 16, roles: [ROLE_ADMIN] },
      },
      {
        path: '/work-order',
        component: () => import('@/views/WorkOrder.vue'),
        meta: { title: '工单中心', menu: true, order: 17, roles: [ROLE_ADMIN, ROLE_RESEARCHER] },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', component: () => import('@/views/404.vue'), meta: { title: '页面不存在' } },
]

function readCurrentUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_USER)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function hasAuthToken() {
  return Boolean(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN))
}

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach((to) => {
  const whiteList = ['/login', '/register']
  const user = readCurrentUser()
  const isLoggedIn = Boolean(user && hasAuthToken())

  if (to.meta?.requiresAuth && !isLoggedIn) {
    return '/login'
  }

  if (isLoggedIn && whiteList.includes(to.path)) {
    return '/home'
  }

  if (to.meta?.roles?.length && !to.meta.roles.includes(user?.role)) {
    return '/home'
  }

  return true
})

router.afterEach((to) => {
  document.title = to.meta?.title ? `${to.meta.title} - ${TITLE_SUFFIX}` : TITLE_SUFFIX
})

export default router
