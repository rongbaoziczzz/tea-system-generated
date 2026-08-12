<template>
  <div class="page">
    <el-card shadow="never" class="hero-card">
      <div class="hero">
        <div>
          <h2>系统设置</h2>
          <p>在这里集中管理平台显示方式、自动监测、天气基线、账号会话和本地数据维护。</p>
        </div>
        <div class="hero-tags">
          <el-tag>{{ themeLabel }}</el-tag>
          <el-tag type="info">{{ store.demoMode ? '本地数据已启用' : '服务端数据模式' }}</el-tag>
          <el-tag :type="store.isAutoMonitor ? 'success' : 'warning'">
            {{ store.isAutoMonitor ? '自动监测运行中' : '自动监测已暂停' }}
          </el-tag>
        </div>
      </div>
    </el-card>

    <el-row :gutter="16" class="equal-card-row">
      <el-col :span="8">
        <el-card shadow="hover">
          <el-statistic title="监测点数量" :value="store.deviceSummary.length" />
          <p class="metric-hint">当前已载入的本地设备摘要数量。</p>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <el-statistic title="告警记录数" :value="store.alarmLogs.length" />
          <p class="metric-hint">仅统计本地最近同步到平台的告警日志。</p>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover">
          <el-statistic title="趋势点数量" :value="store.historyData.times.length" />
          <p class="metric-hint">当前前端缓存中用于图表展示的近段监测点数量。</p>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :span="12">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <h3>界面与访问</h3>
                <p>控制主题、数据来源和图表默认观察方式。</p>
              </div>
            </div>
          </template>

          <el-form label-width="140px">
            <el-form-item label="当前主题">
              <el-tag>{{ themeLabel }}</el-tag>
              <el-button style="margin-left: 12px" @click="store.toggleTheme()">切换主题</el-button>
            </el-form-item>

            <el-form-item label="本地数据模式">
              <el-switch v-model="demoModeModel" />
              <span class="help-text">关闭后仅使用已经接入的服务端数据。</span>
            </el-form-item>

            <el-form-item label="首页图表默认指标">
              <el-select v-model="store.chartMetric" style="width: 220px">
                <el-option label="温度" value="temp" />
                <el-option label="湿度" value="hum" />
                <el-option label="CO2" value="co2" />
                <el-option label="氧气" value="o2" />
                <el-option label="光照" value="light" />
                <el-option label="雨量" value="rain" />
                <el-option label="风速" value="wind" />
              </el-select>
              <span class="help-text">用于首页实时趋势图的默认展示指标。</span>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <h3>监测数据</h3>
                <p>{{ store.demoMode ? '控制演示数据的自动采集与手动刷新。' : '管理服务端监测数据的同步刷新。' }}</p>
              </div>
            </div>
          </template>

          <el-form label-width="140px">
            <el-form-item v-if="store.demoMode" label="自动监测">
              <el-switch v-model="autoMonitorModel" />
              <span class="help-text">当前采样间隔固定为 2 秒，关闭后将停止自动推送新记录。</span>
            </el-form-item>

            <el-form-item v-else label="数据来源">
              <el-tag type="primary" effect="plain">服务端同步</el-tag>
              <span class="help-text">真实模式不会生成或写入本地演示监测记录。</span>
            </el-form-item>

            <el-form-item :label="store.demoMode ? '手动采集' : '服务端刷新'">
              <el-button type="primary" @click="handleManualRefresh">
                {{ store.demoMode ? '立即采集一条' : '刷新监测数据' }}
              </el-button>
              <span class="help-text">
                {{ store.demoMode ? '刷新本地演示曲线与告警。' : '从服务端重新读取历史记录和设备状态。' }}
              </span>
            </el-form-item>

            <el-form-item v-if="store.demoMode" label="采集基线参数">
              <div class="inline-values">
                <span>温度基线 {{ store.simParams.temp }}°C</span>
                <span>湿度基线 {{ store.simParams.hum }}%</span>
                <span>光照基线 {{ store.simParams.light }} Lux</span>
              </div>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :span="12">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <h3>天气与气候基线</h3>
                <p>用于传感器缺测补偿和环境状态校验的镇江天气参考值。</p>
              </div>
              <el-button @click="handleRefreshBaseline">刷新天气基线</el-button>
            </div>
          </template>

          <div class="baseline-grid">
            <article class="baseline-card">
              <span>基线来源</span>
              <strong>{{ baselineSource }}</strong>
            </article>
            <article class="baseline-card">
              <span>参考温度</span>
              <strong>{{ formatMaybeNumber(store.weatherBaseline?.temperature, '°C') }}</strong>
            </article>
            <article class="baseline-card">
              <span>参考湿度</span>
              <strong>{{ formatMaybeNumber(store.weatherBaseline?.humidity, '%') }}</strong>
            </article>
            <article class="baseline-card">
              <span>参考风速</span>
              <strong>{{ formatMaybeNumber(store.weatherBaseline?.wind, 'm/s') }}</strong>
            </article>
            <article class="baseline-card">
              <span>参考降水</span>
              <strong>{{ formatMaybeNumber(store.weatherBaseline?.rainfallDaily, 'mm') }}</strong>
            </article>
            <article class="baseline-card">
              <span>云量</span>
              <strong>{{ formatMaybeNumber(store.weatherBaseline?.cloudCover, '%') }}</strong>
            </article>
          </div>
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card shadow="hover" class="panel-card">
          <template #header>
            <div class="panel-head">
              <div>
                <h3>账号与会话</h3>
                <p>显示当前登录身份与管理员权限范围。</p>
              </div>
            </div>
          </template>

          <div class="account-grid">
            <article class="info-card">
              <span>当前用户</span>
              <strong>{{ store.currentUser?.name || '未登录' }}</strong>
            </article>
            <article class="info-card">
              <span>账号名</span>
              <strong>{{ store.currentUser?.username || '--' }}</strong>
            </article>
            <article class="info-card">
              <span>角色</span>
              <strong>{{ roleLabel }}</strong>
            </article>
            <article class="info-card">
              <span>会话状态</span>
              <strong>{{ store.isLogin ? '已登录' : '未登录' }}</strong>
            </article>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="hover" class="panel-card">
      <template #header>
        <div class="panel-head">
          <div>
            <h3>数据维护</h3>
            <p>针对本地缓存的监测历史、告警列表和设备摘要进行维护，不影响数据库中已入库的数据。</p>
          </div>
        </div>
      </template>

      <div class="maintenance-actions">
        <div class="maintenance-note">
          <strong>重置本地监测缓存</strong>
          <p>会重新生成前端本地的监测历史、设备列表和告警缓存，适合在本地缓存异常时恢复基线状态。</p>
        </div>
        <el-button type="danger" plain @click="handleResetMonitorData">重置本地监测缓存</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useMonitorStore } from '@/stores/monitorStore'
import { ROLE_LABELS } from '@/constants/roles'

const store = useMonitorStore()

const demoModeModel = computed({
  get: () => store.demoMode,
  set: (value) => store.setDemoMode(value),
})

const autoMonitorModel = computed({
  get: () => store.isAutoMonitor,
  set: (value) => store.toggleAutoMonitor(value),
})

const themeLabel = computed(() => (store.theme === 'dark' ? '深色主题' : '浅色主题'))
const roleLabel = computed(() => ROLE_LABELS[store.currentUser?.role] || '未分配角色')
const baselineSource = computed(() => (store.weatherBaseline ? '镇江当日天气基线' : '镇江月度气候兜底'))

const formatMaybeNumber = (value, unit) => {
  const num = Number(value)
  return Number.isFinite(num) ? `${num}${unit}` : '--'
}

const handleManualRefresh = async () => {
  try {
    await store.refreshData(store.demoMode ? '系统设置手动采集' : '系统设置服务端刷新')
    ElMessage.success(store.demoMode ? '已手动采集一条监测记录' : '服务端监测数据已刷新')
  } catch (error) {
    ElMessage.error(error?.response?.data?.message || error?.message || '监测数据刷新失败')
  }
}

const handleRefreshBaseline = async () => {
  await store.refreshWeatherDrivenBaseline()
  ElMessage.success('天气基线已刷新')
}

const handleResetMonitorData = async () => {
  await ElMessageBox.confirm(
    '此操作会清空当前浏览器里的本地监测历史、设备列表和告警缓存，然后重建平台基线数据。数据库已入库的数据不会被删除。',
    '确认重置本地监测缓存',
    {
      type: 'warning',
      confirmButtonText: '确认重置',
      cancelButtonText: '取消',
    }
  )

  store.resetMonitorStorage()
  ElMessage.success('本地监测缓存已重置')
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.panel-card {
  border-radius: 8px;
}

.hero,
.panel-head,
.maintenance-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.hero h2,
.panel-head h3 {
  margin: 0;
}

.hero p,
.panel-head p {
  margin: 8px 0 0;
  color: #606266;
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.metric-hint {
  margin: 10px 0 0;
  line-height: 1.6;
  color: #6b756e;
  font-size: 13px;
}

.help-text {
  margin-left: 12px;
  color: #909399;
  font-size: 13px;
}

.inline-values {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  color: #5d685f;
}

.baseline-grid,
.account-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.baseline-card,
.info-card {
  padding: 14px 16px;
  border-radius: 6px;
  background: #f8faf7;
  border: 1px solid #e8eee5;
}

.baseline-card span,
.info-card span {
  display: block;
  margin-bottom: 8px;
  color: #7b857d;
  font-size: 13px;
}

.baseline-card strong,
.info-card strong {
  color: #17392a;
  font-size: 16px;
}

.maintenance-note {
  flex: 1;
}

.maintenance-note strong {
  color: #17392a;
}

.maintenance-note p {
  margin: 8px 0 0;
  line-height: 1.8;
  color: #5d685f;
}

@media (max-width: 1200px) {
  .page :deep(.el-col) {
    width: 100%;
    max-width: 100%;
    flex: 0 0 100%;
  }
}

@media (max-width: 760px) {
  .hero,
  .panel-head,
  .maintenance-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .hero-tags {
    justify-content: flex-start;
  }

  .baseline-grid,
  .account-grid {
    grid-template-columns: 1fr;
  }
}
</style>
