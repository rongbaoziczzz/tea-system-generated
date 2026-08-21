<template>
  <div class="datav-container">
    <header class="datav-header">
      <div class="header-deco"></div>

      <div class="header-center">
        <span class="title-text">茶树生长状态智能监测指挥中心</span>
      </div>

      <div class="header-right">
        <span class="time-text">{{ currentTime }}</span>
      </div>

      <button class="back-btn" @click="goBack" type="button">
        <SwitchButton class="back-icon" />
        <span>退出大屏</span>
      </button>
    </header>

    <main class="datav-content">
      <div class="main-grid">
        <!-- 左侧 -->
        <section class="side-column">
          <div class="panel">
            <div class="panel-title">冠层与根区实时监测 (Live)</div>
            <div class="panel-body env-panel-body">
              <div class="env-item" v-for="item in envData" :key="item.name">
                <div class="env-icon">
                  <component :is="item.icon" />
                </div>
                <div class="env-info">
                  <div class="label">{{ item.name }}</div>
                  <div class="value">
                    {{ item.value }}
                    <span class="unit">{{ item.unit }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-title">近7日数据采集量</div>
            <div class="panel-body">
              <div ref="chart1Ref" class="chart-host"></div>
            </div>
          </div>
        </section>

        <!-- 中间 -->
        <section class="center-column">
          <div class="center-data">
            <div class="num-card">
              <div class="num-val">{{ totalDataCount }}</div>
              <div class="num-label">累计采集数据</div>
            </div>

            <div class="num-card">
              <div class="num-val warning">{{ activeAlarmCount }}</div>
              <div class="num-label">今日异常告警</div>
            </div>
          </div>

          <div class="map-panel">
            <div class="panel-title">茶园 GIS 设备分布</div>
            <div ref="leafletMapRef" class="map-box"></div>
          </div>
        </section>

        <!-- 右侧 -->
        <section class="side-column">
          <div class="panel">
            <div class="panel-title">设备在线监控</div>
            <div class="panel-body">
              <div ref="chart2Ref" class="chart-host"></div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-title">品质预测雷达</div>
            <div class="panel-body">
              <div ref="chart3Ref" class="chart-host"></div>
            </div>
          </div>
        </section>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';
import {
  Sunny,
  Cloudy,
  Pouring,
  SwitchButton
} from '@element-plus/icons-vue';
import { useMonitorStore } from '@/stores/monitorStore';
import { useMonitorDashboardData } from '@/composables/useMonitorDashboardData';
import { useHistoryDashboardSummary } from '@/composables/useHistoryDashboardSummary';
import { useLiveMonitorPolling } from '@/composables/useLiveMonitorPolling';
import { useDataScreenVisualizations } from '@/composables/useDataScreenVisualizations';
import { deviceService } from '@/services/deviceService';
import {
  formatNow,
  getLatestMetric,
} from '@/domain/dashboard/dataScreen';

const router = useRouter();
const store = useMonitorStore();
const {
  loading: historySummaryLoading,
  refresh: refreshHistorySummary,
} = useHistoryDashboardSummary();
const {
  historyData,
  sensorTableRows,
  alarmLogRows,
  deviceSummary,
} = useMonitorDashboardData(store);

const currentTime = ref('');
const totalDataCount = ref(0);
const activeAlarmCount = ref(0);
const onlineRate = ref(0);
const deviceList = ref([]);
const dailySummary = ref({
  labels: ['--', '--', '--', '--', '--', '--', '--'],
  values: [0, 0, 0, 0, 0, 0, 0]
});

const envData = ref([
  { name: '冠层温度', value: '--', unit: '℃', icon: Sunny },
  { name: '冠层湿度', value: '--', unit: '%', icon: Cloudy },
  { name: '冠层光照', value: '--', unit: 'Lux', icon: Sunny },
  { name: '根区土壤湿度', value: '--', unit: '%', icon: Pouring }
]);

const {
  chart1Ref,
  chart2Ref,
  chart3Ref,
  leafletMapRef,
  initialize: initializeVisualizations,
  destroy: destroyVisualizations,
  updateBarChart,
  updateGauge,
  updateMapMarkers,
  updateRadar,
} = useDataScreenVisualizations();

let timer = null;

const goBack = () => {
  router.push('/home');
};

const updateTime = () => {
  currentTime.value = formatNow();
};

const refreshDeviceList = async () => {
  try {
    deviceList.value = await deviceService.getList();
  } catch (error) {
    deviceList.value = [];
    console.error('Data screen device sync failed:', error);
  }
};

const syncData = () => {
  const history = historyData.value;

  const latestTemp = getLatestMetric(history.temp);
  const latestHum = getLatestMetric(history.hum);
  const latestLight = getLatestMetric(history.light);
  const latestSoil = getLatestMetric(history.soil);

  envData.value[0].value = Number.isFinite(latestTemp) ? latestTemp.toFixed(1) : '--';
  envData.value[1].value = Number.isFinite(latestHum) ? latestHum.toFixed(0) : '--';
  envData.value[2].value = Number.isFinite(latestLight) ? latestLight.toFixed(0) : '--';
  envData.value[3].value = Number.isFinite(latestSoil) ? latestSoil.toFixed(1) : '--';

  updateRadar(Number.isFinite(latestTemp) ? latestTemp : 24, Number.isFinite(latestLight) ? latestLight : 3000);
  updateBarChart(dailySummary.value.labels, dailySummary.value.values);

  const devices = deviceList.value;
  const total = deviceSummary.value.length || devices.length || 0;
  const online = deviceSummary.value.filter((item) => item.online).length;

  onlineRate.value = total > 0 ? Math.round((online / total) * 100) : 0;

  updateGauge(onlineRate.value);
  updateMapMarkers(devices);
};

const syncHistorySummary = async () => {
  if (historySummaryLoading.value) return;

  try {
    const { allData, todayData, weekData } = await refreshHistorySummary();
    if (!allData || !todayData || !weekData) return;

    totalDataCount.value = Number(allData?.total || 0);
    activeAlarmCount.value = Array.isArray(todayData?.records)
      ? todayData.records.filter((item) => Number(item.isAnomaly) === 1).length
      : 0;
    dailySummary.value = {
      labels: Array.isArray(weekData?.labels) && weekData.labels.length ? weekData.labels : dailySummary.value.labels,
      values: Array.isArray(weekData?.values) && weekData.values.length ? weekData.values : dailySummary.value.values,
    };
    updateBarChart(dailySummary.value.labels, dailySummary.value.values);
  } catch (error) {
    console.error('Data screen summary sync failed:', error);
  }
};

useLiveMonitorPolling({
  store,
  syncSummary: syncHistorySummary,
  onError: (label, error) => {
    console.error(`Data screen live ${label} sync failed:`, error);
  },
});

watch(
  () => [historyData.value, sensorTableRows.value, alarmLogRows.value, deviceSummary.value],
  () => {
    syncData();
  },
  { deep: true }
);

onMounted(async () => {
  await Promise.resolve(store.syncFromStorage()).catch((error) => {
    console.error('Monitor data sync failed:', error)
  });
  updateTime();

  await nextTick();

  initializeVisualizations();
  await refreshDeviceList();
  syncData();
  await syncHistorySummary();

  timer = setInterval(() => {
    updateTime();
  }, 1000);
});

onUnmounted(() => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  destroyVisualizations();
});
</script>

<style>
.leaflet-container {
  width: 100%;
  height: 100%;
  background: #081734;
  font-family: inherit;
}

.leaflet-popup-content-wrapper {
  border-radius: 8px;
}

.leaflet-popup-content {
  margin: 10px 12px;
  font-size: 12px;
  line-height: 1.5;
}

.custom-div-icon {
  background: transparent !important;
  border: none !important;
}

.marker-wrap {
  width: 30px;
  height: 30px;
  position: relative;
}

.marker-pin {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 0 10px rgba(255, 255, 255, 0.4);
}

.marker-pulse {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 2px solid;
  position: absolute;
  top: 0;
  left: 0;
  box-sizing: border-box;
  opacity: 0;
  animation: leafletPulse 2s infinite;
}

@keyframes leafletPulse {
  0% {
    transform: scale(0.2);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 0;
  }
}
</style>

<style scoped>
.datav-container {
  position: fixed;
  inset: 0;
  z-index: 9999;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  color: #fff;
  background:
    radial-gradient(circle at 50% 25%, rgba(30, 84, 196, 0.28), transparent 36%),
    radial-gradient(circle at 50% 100%, rgba(33, 125, 255, 0.12), transparent 40%),
    linear-gradient(180deg, #031034 0%, #020a25 100%);
}

.datav-header {
  position: relative;
  height: 78px;
  flex: 0 0 78px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid rgba(64, 158, 255, 0.25);
  background:
    linear-gradient(180deg, rgba(10, 35, 90, 0.7), rgba(4, 16, 48, 0.4));
  overflow: hidden;
}

.header-deco {
  position: absolute;
  inset: auto 0 0 0;
  height: 3px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(0, 246, 255, 0.8) 20%,
    rgba(64, 158, 255, 0.8) 50%,
    rgba(0, 246, 255, 0.8) 80%,
    transparent 100%
  );
}

.header-center {
  position: relative;
  z-index: 1;
}

.title-text {
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 4px;
  background: linear-gradient(180deg, #ffffff 0%, #7dc7ff 70%, #3f8cff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: 0 0 12px rgba(0, 174, 255, 0.15);
}

.header-right {
  position: absolute;
  right: 160px;
  top: 50%;
  transform: translateY(-50%);
  color: #75b8ff;
  font-size: 15px;
  font-family: Consolas, 'Courier New', monospace;
}

.back-btn {
  position: absolute;
  right: 20px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  border: 1px solid rgba(64, 158, 255, 0.75);
  border-radius: 20px;
  background: rgba(64, 158, 255, 0.12);
  color: #7fc0ff;
  cursor: pointer;
  transition: all 0.25s ease;
}

.back-btn:hover {
  background: rgba(64, 158, 255, 0.28);
  color: #ffffff;
  box-shadow: 0 0 14px rgba(64, 158, 255, 0.3);
}

.back-icon {
  width: 16px;
  height: 16px;
}

.datav-content {
  flex: 1;
  min-height: 0;
  padding: 14px 18px 18px;
  overflow: hidden;
}

.main-grid {
  height: 100%;
  min-height: 0;
  display: grid;
  grid-template-columns: 7fr 10fr 7fr;
  gap: 14px;
}

.side-column {
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
}

.center-column {
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 14px;
}

.panel,
.map-panel {
  min-height: 0;
  display: flex;
  flex-direction: column;
  background:
    linear-gradient(180deg, rgba(10, 28, 66, 0.7), rgba(5, 18, 50, 0.7));
  border: 1px solid rgba(43, 114, 201, 0.32);
  box-shadow:
    inset 0 0 24px rgba(43, 114, 201, 0.14),
    0 0 20px rgba(0, 0, 0, 0.12);
  position: relative;
  overflow: hidden;
}

.panel::before,
.map-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 12px;
  height: 12px;
  border-top: 2px solid #00f6ff;
  border-left: 2px solid #00f6ff;
}

.panel::after,
.map-panel::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  width: 12px;
  height: 12px;
  border-right: 2px solid #00f6ff;
  border-bottom: 2px solid #00f6ff;
}

.panel-title {
  position: relative;
  z-index: 1;
  height: 34px;
  flex: 0 0 34px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  color: #00f6ff;
  font-size: 16px;
  font-weight: 700;
  border-left: 3px solid #00f6ff;
  background: linear-gradient(90deg, rgba(0, 246, 255, 0.16), transparent 75%);
}

.panel-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
}

.env-panel-body {
  padding: 8px 10px 12px;
  overflow: auto;
}

.env-item {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 68px;
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  box-shadow: inset 0 0 0 1px rgba(130, 185, 255, 0.06);
}

.env-item:first-child {
  margin-top: 0;
}

.env-icon {
  width: 42px;
  height: 42px;
  flex: 0 0 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #00f6ff;
  font-size: 24px;
  border-radius: 50%;
  background: rgba(0, 246, 255, 0.08);
  box-shadow: inset 0 0 10px rgba(0, 246, 255, 0.08);
}

.env-info {
  min-width: 0;
}

.label {
  font-size: 13px;
  color: #a9c0ef;
}

.value {
  margin-top: 6px;
  color: #ffffff;
  font-size: 18px;
  font-weight: 700;
}

.unit {
  margin-left: 4px;
  font-size: 12px;
  color: #b5cbf3;
}

.center-data {
  display: flex;
  justify-content: center;
  gap: 18px;
}

.num-card {
  min-width: 148px;
  padding: 18px 26px;
  text-align: center;
  border-radius: 8px;
  background:
    linear-gradient(180deg, rgba(18, 38, 102, 0.92), rgba(14, 28, 80, 0.92));
  border: 1px solid rgba(64, 158, 255, 0.45);
  box-shadow: inset 0 0 18px rgba(64, 158, 255, 0.08);
}

.num-val {
  font-size: 42px;
  font-weight: 800;
  letter-spacing: 2px;
  color: #00f6ff;
  line-height: 1;
}

.num-val.warning {
  color: #ff5d5d;
}

.num-label {
  margin-top: 8px;
  font-size: 13px;
  color: #bdd2f7;
}

.map-panel {
  min-height: 0;
}

.map-box {
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
  background: rgba(255, 255, 255, 0.02);
}

.chart-host {
  width: 100%;
  height: 100%;
  min-height: 0;
}

@media (max-width: 1440px) {
  .title-text {
    font-size: 24px;
    letter-spacing: 2px;
  }

  .header-right {
    right: 145px;
    font-size: 14px;
  }

  .num-card {
    min-width: 130px;
    padding: 16px 20px;
  }

  .num-val {
    font-size: 36px;
  }
}

@media (max-width: 768px) {
  .datav-container {
    overflow-x: hidden;
    overflow-y: auto;
  }

  .datav-header {
    min-height: 108px;
    height: auto;
    flex: 0 0 auto;
    justify-content: flex-start;
    align-items: flex-start;
    padding: 16px 62px 34px 14px;
    overflow: visible;
  }

  .header-center {
    min-width: 0;
  }

  .title-text {
    display: block;
    font-size: 20px;
    line-height: 1.35;
    letter-spacing: 0;
  }

  .header-right {
    top: auto;
    right: auto;
    bottom: 12px;
    left: 14px;
    transform: none;
    font-size: 12px;
  }

  .back-btn {
    top: 14px;
    right: 12px;
    width: 38px;
    padding: 0;
    justify-content: center;
    transform: none;
  }

  .back-btn span {
    display: none;
  }

  .datav-content {
    flex: 0 0 auto;
    min-height: auto;
    padding: 12px;
    overflow: visible;
  }

  .main-grid {
    height: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .center-column {
    order: -1;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .center-data {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .num-card {
    min-width: 0;
    padding: 14px 8px;
  }

  .num-val {
    font-size: 30px;
  }

  .map-panel {
    height: 360px;
    flex: 0 0 360px;
  }

  .side-column {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .side-column .panel {
    min-height: 300px;
    flex: 0 0 300px;
  }

  .side-column .panel:first-child {
    min-height: auto;
    flex-basis: auto;
  }

  .panel-title {
    font-size: 15px;
  }

  .env-panel-body {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 10px;
  }

  .env-item,
  .env-item:first-child {
    min-height: 72px;
    margin-top: 0;
    padding: 10px;
    gap: 8px;
  }

  .env-icon {
    width: 34px;
    height: 34px;
    flex-basis: 34px;
    font-size: 20px;
  }

  .label {
    font-size: 12px;
  }

  .value {
    margin-top: 4px;
    font-size: 16px;
  }
}
</style>
