<template>
  <div class="device-page">
    <section class="hero-card">
      <div>
        <p class="hero-kicker">Embedded Device Workspace</p>
        <h2>自研终端与 TeaMonitorFusion 统一设备管理</h2>
        <p class="hero-copy">
          平台现在同时管理两类设备来源：一类是你自研 PCB 集成的田间嵌入式终端，另一类是
          `TeaMonitorFusion` 采集工作站。后者会被视为一台“融合检测工作站”，可以导入它导出的光谱
          CSV 和相机图像结果，并把最近一次检测记录挂到设备档案里统一展示。
        </p>
      </div>
      <div class="hero-tags">
        <el-tag type="success" effect="plain">自研采集节点</el-tag>
        <el-tag type="warning" effect="plain">边缘网关 / 微型气象站</el-tag>
        <el-tag type="info" effect="plain">TeaMonitorFusion 融合检测工作站</el-tag>
      </div>
    </section>

    <el-row :gutter="16" class="metric-row equal-card-row">
      <el-col :xs="12" :md="6">
        <el-card shadow="hover"><el-statistic title="设备总数" :value="deviceList.length" /></el-card>
      </el-col>
      <el-col :xs="12" :md="6">
        <el-card shadow="hover"><el-statistic title="在线率" :value="onlineRate" suffix="%" /></el-card>
      </el-col>
      <el-col :xs="12" :md="6">
        <el-card shadow="hover"><el-statistic title="待校准设备" :value="calibrationDueCount" /></el-card>
      </el-col>
      <el-col :xs="12" :md="6">
        <el-card shadow="hover"><el-statistic title="Fusion 结果数" :value="fusionResultCount" /></el-card>
      </el-col>
    </el-row>

    <el-row :gutter="16" class="main-grid">
      <el-col :xs="24" :xl="6">
        <el-card shadow="hover" class="side-card">
          <template #header>
            <div class="section-header">
              <span>部署区域</span>
              <el-input v-model="filterText" size="small" placeholder="筛选区域" clearable />
            </div>
          </template>

          <el-tree
            ref="treeRef"
            :data="treeData"
            :props="{ children: 'children', label: 'label' }"
            default-expand-all
            highlight-current
            :filter-node-method="filterNode"
            @node-click="handleNodeClick"
          >
            <template #default="{ data }">
              <div class="tree-node">
                <el-icon v-if="data.children"><Folder /></el-icon>
                <el-icon v-else><LocationInformation /></el-icon>
                <span>{{ data.label }}</span>
              </div>
            </template>
          </el-tree>

          <div class="zone-summary">
            <div class="summary-item">
              <span>当前区域</span>
              <strong>{{ currentZone }}</strong>
            </div>
            <div class="summary-item">
              <span>运维提示</span>
              <strong>{{ zoneRoleHint }}</strong>
            </div>
          </div>
        </el-card>
      </el-col>

      <el-col :xs="24" :xl="18">
        <el-card shadow="hover" class="table-card">
          <template #header>
            <div class="section-header table-header">
              <div class="table-filters">
                <span class="current-zone">{{ currentZone }} 设备列表</span>
                <el-select v-model="filterStatus" clearable placeholder="状态" size="small" style="width: 120px">
                  <el-option label="在线" value="Online" />
                  <el-option label="离线" value="Offline" />
                  <el-option label="维护中" value="Maintenance" />
                </el-select>
                <el-select v-model="filterRole" clearable placeholder="角色" size="small" style="width: 160px">
                  <el-option v-for="item in roleOptions" :key="item" :label="item" :value="item" />
                </el-select>
              </div>
              <div class="table-actions">
                <el-button type="primary" :icon="Plus" @click="openAddDialog">接入设备</el-button>
                <el-button :icon="Refresh" circle @click="refreshList" />
              </div>
            </div>
          </template>

          <el-table
            :data="filteredList"
            stripe
            height="560"
            style="width: 100%"
            @selection-change="handleSelectionChange"
            v-loading="listLoading"
          >
            <el-table-column type="selection" width="48" />
            <el-table-column label="设备档案" min-width="250">
              <template #default="{ row }">
                <div class="device-title">
                  <span class="device-name" @click="openDetailDrawer(row)">{{ row.name }}</span>
                  <span class="device-sub">{{ row.nodeCode }} / {{ row.pcbSerial }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="deviceRole" label="角色" width="130" />
            <el-table-column prop="boardModel" label="板卡/工作站" min-width="150" />
            <el-table-column prop="firmwareVersion" label="固件/版本" width="120" />
            <el-table-column label="状态" width="110">
              <template #default="{ row }">
                <div class="status-row">
                  <span :class="['status-dot', statusClass(row.status)]"></span>
                  <span>{{ statusLabel(row.status) }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="健康度" width="150">
              <template #default="{ row }">
                <el-progress
                  :percentage="row.healthPercent"
                  :stroke-width="10"
                  :status="row.healthPercent < 60 ? 'exception' : row.healthPercent < 80 ? 'warning' : 'success'"
                />
              </template>
            </el-table-column>
            <el-table-column label="最近心跳/导入" min-width="180">
              <template #default="{ row }">
                {{ row.lastHeartbeatAt || row.lastImportAt || '--' }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="220" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDetailDrawer(row)">详情</el-button>
                <el-divider direction="vertical" />
                <el-button link type="warning" @click="handleRestart(row)">重启</el-button>
                <el-divider direction="vertical" />
                <el-popconfirm title="确认删除这台设备吗？" @confirm="handleDelete(row)">
                  <template #reference>
                    <el-button link type="danger">删除</el-button>
                  </template>
                </el-popconfirm>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-drawer v-model="drawerVisible" size="680px" :title="`${currentDevice.name || ''} - 设备档案`">
      <el-tabs v-model="activeDrawerTab">
        <el-tab-pane label="设备画像" name="profile">
          <div class="drawer-panel">
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="节点编码">{{ currentDevice.nodeCode }}</el-descriptions-item>
              <el-descriptions-item label="设备角色">{{ currentDevice.deviceRole }}</el-descriptions-item>
              <el-descriptions-item label="板卡型号 / 工作站">{{ currentDevice.boardModel }}</el-descriptions-item>
              <el-descriptions-item label="板卡版本">{{ currentDevice.boardRevision }}</el-descriptions-item>
              <el-descriptions-item label="MCU / 主机">{{ currentDevice.mcuModel }}</el-descriptions-item>
              <el-descriptions-item label="固件 / 程序版本">{{ currentDevice.firmwareVersion }}</el-descriptions-item>
              <el-descriptions-item label="通信链路">{{ currentDevice.connectivity }}</el-descriptions-item>
              <el-descriptions-item label="协议">{{ currentDevice.protocol }}</el-descriptions-item>
              <el-descriptions-item label="供电方式">{{ currentDevice.powerMode }}</el-descriptions-item>
              <el-descriptions-item label="采样周期">{{ currentDevice.sampleIntervalSec }} 秒</el-descriptions-item>
              <el-descriptions-item label="部署点位">{{ currentDevice.deploymentPoint }}</el-descriptions-item>
              <el-descriptions-item label="关联网关">{{ currentDevice.gatewayName || '独立运行' }}</el-descriptions-item>
              <el-descriptions-item label="最近校准">{{ currentDevice.lastCalibrationAt || '--' }}</el-descriptions-item>
              <el-descriptions-item label="下次校准">{{ currentDevice.nextCalibrationAt || '--' }}</el-descriptions-item>
            </el-descriptions>

            <div class="chip-section">
              <h4>传感器组合</h4>
              <div class="chip-list">
                <el-tag v-for="item in currentDevice.sensorSuite || []" :key="item" effect="plain">{{ item }}</el-tag>
              </div>
            </div>

            <div class="chip-section">
              <h4>能力标签</h4>
              <div class="chip-list">
                <el-tag v-for="item in currentDevice.capabilities || []" :key="item" type="success" effect="plain">
                  {{ item }}
                </el-tag>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="运行诊断" name="diagnose">
          <div class="drawer-panel">
            <div class="diagnostic-grid">
              <div class="diagnostic-card">
                <span>在线状态</span>
                <strong>{{ statusLabel(currentDevice.status) }}</strong>
                <p>{{ currentDevice.lastHeartbeatAt || currentDevice.lastImportAt || '暂无记录' }}</p>
              </div>
              <div class="diagnostic-card">
                <span>信号强度</span>
                <strong>{{ currentDevice.rssi }} dBm</strong>
                <p>{{ currentDevice.connectivity }}</p>
              </div>
              <div class="diagnostic-card">
                <span>电量与供电</span>
                <strong>{{ currentDevice.battery }}%</strong>
                <p>{{ currentDevice.powerMode }}</p>
              </div>
              <div class="diagnostic-card">
                <span>板载温度</span>
                <strong>{{ currentTelemetry.boardTemp }}°C</strong>
                <p>用于评估主控热稳定性与运行负载</p>
              </div>
            </div>

            <div ref="signalChartRef" class="signal-chart"></div>

            <div class="toolbar-inline">
              <el-button @click="sendPresetCommand('SYNC_TIME')">同步时间</el-button>
              <el-button @click="sendPresetCommand('COLLECT_NOW')">立即采样</el-button>
              <el-button @click="sendPresetCommand('READ_LOG')">读取日志</el-button>
              <el-button type="warning" @click="sendPresetCommand('ENTER_UPGRADE')">进入升级模式</el-button>
            </div>

            <div class="console-section">
              <h4>远程调试终端</h4>
              <div ref="consoleBoxRef" class="console-box">
                <div v-for="(log, index) in consoleLogs" :key="index" class="log-line">
                  <span class="log-time">[{{ log.time }}]</span>
                  <span>{{ log.text }}</span>
                </div>
              </div>
              <el-input v-model="cmdInput" placeholder="输入串口或网关指令，例如 AT+PING" @keyup.enter="sendCmd">
                <template #append>
                  <el-button @click="sendCmd">发送</el-button>
                </template>
              </el-input>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="Fusion 结果" name="fusion">
          <div class="drawer-panel">
            <el-alert
              v-if="!isFusionDevice(currentDevice)"
              :closable="false"
              type="info"
              show-icon
              title="当前设备不是 TeaMonitorFusion 工作站。"
              description="如果你希望某台设备承接 TeaMonitorFusion 的导出结果，请把它的角色设为“融合检测工作站”，或者直接使用默认内置的 TeaMonitorFusion 工作站。"
            />

            <template v-else>
              <div class="fusion-directory-bar">
                <el-input
                  v-model="fusionScanDir"
                  placeholder="留空使用服务端配置目录，或填写其子目录"
                  clearable
                />
                <el-button :loading="fusionScanLoading" @click="scanFusionDirectory()">扫描目录</el-button>
              </div>

              <el-alert
                :closable="false"
                type="success"
                show-icon
                title="现在会先扫描 TeaMonitorFusion 已导出的结果，再决定是否手动导入归档。"
                description="只要 TeaMonitorFusion 把图像或 CSV 保存到上面的目录，这里就能先展示缩略图和文件清单，不需要先导入。"
              />

              <el-alert
                v-if="scannedFusionError"
                :closable="false"
                type="warning"
                show-icon
                :title="scannedFusionError"
              />

              <div class="fusion-preview-block">
                <div class="fusion-block-header">
                  <div>
                    <h4>TeaMonitorFusion 已生成图像</h4>
                    <p>先看图像结果，再决定是否需要导入归档。</p>
                  </div>
                  <el-tag effect="plain">{{ scannedFusionImages.length }} 张</el-tag>
                </div>

                <div v-if="scannedFusionImages.length" class="fusion-preview-grid">
                  <article v-for="item in scannedFusionImages" :key="item.name" class="fusion-preview-card">
                    <img :src="item.previewUrl" :alt="item.name" class="fusion-preview-image" />
                    <div class="fusion-preview-meta">
                      <strong>{{ item.name }}</strong>
                      <span>{{ formatFusionFileTime(item.modifiedAt) }}</span>
                      <span>{{ item.sizeKb }} KB</span>
                    </div>
                  </article>
                </div>
                <el-empty v-else description="当前目录下还没有可预览的 TeaMonitorFusion 图像" />
              </div>

              <div class="fusion-preview-block">
                <div class="fusion-block-header">
                  <div>
                    <h4>TeaMonitorFusion 光谱文件</h4>
                    <p>扫描目录后会同步列出当前可用的 CSV 结果。</p>
                  </div>
                  <el-tag effect="plain">{{ scannedFusionCsvFiles.length }} 份</el-tag>
                </div>

                <el-table v-if="scannedFusionCsvFiles.length" :data="scannedFusionCsvFiles" size="small" stripe>
                  <el-table-column prop="name" label="文件名" min-width="240" show-overflow-tooltip />
                  <el-table-column label="修改时间" min-width="180">
                    <template #default="{ row }">{{ formatFusionFileTime(row.modifiedAt) }}</template>
                  </el-table-column>
                  <el-table-column label="大小" width="120">
                    <template #default="{ row }">{{ row.sizeKb }} KB</template>
                  </el-table-column>
                </el-table>
                <el-empty v-else description="当前目录下还没有 TeaMonitorFusion 光谱 CSV" />
              </div>

              <div class="fusion-actions">
                <input
                  ref="fusionCsvInputRef"
                  type="file"
                  accept=".csv,text/csv"
                  class="hidden-input"
                  @change="handleFusionCsvChange"
                />
                <input
                  ref="fusionImageInputRef"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  class="hidden-input"
                  @change="handleFusionImageChange"
                />
                <el-button type="primary" @click="openFusionCsvPicker">导入 TeaMonitorFusion 光谱 CSV</el-button>
                <el-button type="warning" @click="openFusionImagePicker">导入 TeaMonitorFusion 图像结果</el-button>
              </div>

              <div class="fusion-summary">
                <div class="summary-item">
                  <span>最近导入</span>
                  <strong>{{ latestFusionResult?.capturedAt || '暂无' }}</strong>
                </div>
                <div class="summary-item">
                  <span>结果类型</span>
                  <strong>{{ fusionModeLabel(latestFusionResult?.resultType) }}</strong>
                </div>
                <div class="summary-item">
                  <span>累计记录</span>
                  <strong>{{ currentFusionResults.length }}</strong>
                </div>
              </div>

              <el-table :data="currentFusionResults" size="small" stripe>
                <el-table-column prop="capturedAt" label="导入时间" min-width="170" />
                <el-table-column prop="fileName" label="文件名" min-width="220" show-overflow-tooltip />
                <el-table-column label="结果类型" width="130">
                  <template #default="{ row }">{{ fusionModeLabel(row.resultType) }}</template>
                </el-table-column>
                <el-table-column label="结果摘要" min-width="260">
                  <template #default="{ row }">{{ formatFusionSummary(row) }}</template>
                </el-table-column>
              </el-table>
            </template>
          </div>
        </el-tab-pane>

        <el-tab-pane label="维护记录" name="maintenance">
          <div class="drawer-panel">
            <div class="maintenance-bar">
              <el-tag :type="currentDevice.calibrationDue ? 'danger' : 'success'">
                {{ currentDevice.calibrationDue ? '待校准' : '校准有效' }}
              </el-tag>
              <el-tag effect="plain">OTA {{ currentDevice.otaCapable ? '支持' : '暂不支持' }}</el-tag>
              <el-tag effect="plain">固件通道 {{ currentDevice.firmwareChannel || 'stable' }}</el-tag>
            </div>

            <el-timeline>
              <el-timeline-item
                v-for="(activity, index) in deviceHistory"
                :key="index"
                :timestamp="activity.timestamp"
                :type="activity.type"
                :color="activity.color"
              >
                <strong>{{ activity.content }}</strong>
                <div class="timeline-note">{{ activity.operator }}</div>
              </el-timeline-item>
            </el-timeline>
          </div>
        </el-tab-pane>
      </el-tabs>
    </el-drawer>

    <el-dialog v-model="addVisible" title="接入新设备" width="640px">
      <el-form :model="addForm" label-width="120px">
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="设备名称"><el-input v-model="addForm.name" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="节点编码"><el-input v-model="addForm.nodeCode" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="设备角色">
              <el-select v-model="addForm.deviceRole" style="width: 100%">
                <el-option v-for="item in roleOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属区域">
              <el-select v-model="addForm.zone" style="width: 100%">
                <el-option v-for="item in zoneOptions" :key="item" :label="item" :value="item" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="板卡型号 / 主机"><el-input v-model="addForm.boardModel" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="板卡版本"><el-input v-model="addForm.boardRevision" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="MCU / 主机"><el-input v-model="addForm.mcuModel" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="固件 / 程序版本"><el-input v-model="addForm.firmwareVersion" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :span="12">
            <el-form-item label="通信方式">
              <el-select v-model="addForm.connectivity" style="width: 100%">
                <el-option label="LoRa -> 网关" value="LoRa -> 网关" />
                <el-option label="4G 直连" value="4G 直连" />
                <el-option label="Wi-Fi" value="Wi-Fi" />
                <el-option label="RS485/Modbus" value="RS485/Modbus" />
                <el-option label="本地桌面工作站" value="本地桌面工作站" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="采样周期">
              <el-input-number v-model="addForm.sampleIntervalSec" :min="1" :max="3600" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="传感器组合">
          <el-select v-model="addForm.sensorSuite" multiple allow-create default-first-option style="width: 100%">
            <el-option v-for="item in sensorOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="部署点位"><el-input v-model="addForm.deploymentPoint" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmAdd">确认接入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElLoading, ElMessage } from 'element-plus'
import { Folder, LocationInformation, Plus, Refresh } from '@element-plus/icons-vue'
import echarts from '@/utils/echarts'
import { addLog } from '@/utils/logger'
import { useFusionWorkspace } from '@/composables/useFusionWorkspace'
import { parseImageResult, parseSpectrumCsv } from '@/domain/device/fusionResult'
import { deviceService } from '@/services/deviceService'
import { STORAGE_KEYS } from '@/constants/storageKeys'
import { getApiErrorMessage } from '@/api/http'

import {
  defaultDevices,
  deviceStorageKeys,
  normalizeDevice,
  readDevices,
  readFusionResults,
  saveFusionResult,
  upsertDevice,
  writeDevices,
  writeFusionResults,
} from '@/services/deviceWorkspace'

const STORAGE_KEY = deviceStorageKeys.devices

const roleOptions = ['采集节点', '边缘网关', '微型气象站', '融合检测工作站']
const zoneOptions = ['A区（平地茶园）', 'B区（坡地茶园）', 'C区（加工车间）', 'D区（仓储与质检）', '实验室（Fusion）']
const sensorOptions = ['空气温度', '空气湿度', '叶面温度', '土壤湿度', '光照', 'CO2', '雨量', '风速', '光谱', '工业相机']

const nowTimeText = () => new Date().toLocaleTimeString()

const isFusionDevice = (device) => device?.deviceRole === '融合检测工作站'
const fusionModeLabel = (type) => (type === 'spectrum-csv' ? '光谱 CSV' : type === 'camera-image' ? '图像结果' : '--')

const treeRef = ref(null)
const listLoading = ref(false)
const drawerVisible = ref(false)
const addVisible = ref(false)
const activeDrawerTab = ref('profile')
const filterText = ref('')
const currentZone = ref('全部区域')
const filterStatus = ref('')
const filterRole = ref('')
const deviceList = ref([])
const selectedRows = ref([])
const currentDevice = ref({})
const signalSeries = ref([])
const currentTelemetry = computed(() => currentDevice.value.latestTelemetry || { boardTemp: '--', vbat: '--', cpuLoad: '--', freeHeap: '--' })
const signalChartRef = ref(null)
const consoleBoxRef = ref(null)
const fusionCsvInputRef = ref(null)
const fusionImageInputRef = ref(null)
const consoleLogs = ref([])
const cmdInput = ref('')
const deviceHistory = ref([])
let signalChart = null
let pollTimer = null

const {
  fusionScanDir,
  fusionScanLoading,
  scannedFusionError,
  scannedFusionImages,
  scannedFusionCsvFiles,
  scanFusionDirectory,
} = useFusionWorkspace()

const treeData = [
  {
    label: '茶园与检测区域',
    children: zoneOptions.map((item) => ({ label: item })),
  },
]

const addForm = reactive({
  name: '',
  nodeCode: '',
  deviceRole: '采集节点',
  zone: zoneOptions[0],
  boardModel: 'TeaSense-LeafNode',
  boardRevision: 'R1.0',
  mcuModel: 'STM32F407',
  firmwareVersion: '1.0.0',
  connectivity: 'LoRa -> 网关',
  sampleIntervalSec: 2,
  sensorSuite: ['空气温度', '空气湿度', '光照'],
  deploymentPoint: '',
})

const fusionResultCount = computed(() => readFusionResults().length)

const filteredList = computed(() =>
  deviceList.value.filter((item) => {
    const matchZone = currentZone.value === '全部区域' || item.zone === currentZone.value
    const matchStatus = !filterStatus.value || item.status === filterStatus.value
    const matchRole = !filterRole.value || item.deviceRole === filterRole.value
    return matchZone && matchStatus && matchRole
  })
)

const onlineRate = computed(() => {
  if (!deviceList.value.length) return 0
  return Math.round((deviceList.value.filter((item) => item.status === 'Online').length / deviceList.value.length) * 100)
})

const calibrationDueCount = computed(() => deviceList.value.filter((item) => item.calibrationDue).length)
const zoneRoleHint = computed(() => {
  if (currentZone.value === '全部区域') return '混合部署'
  if (currentZone.value.includes('实验室')) return 'TeaMonitorFusion 工作站与检测结果导入'
  if (currentZone.value.includes('加工')) return '网关 / 气象站 / 车间终端'
  if (currentZone.value.includes('仓储')) return '仓储与质检终端'
  return '田间采集节点'
})

const currentFusionResults = computed(() =>
  readFusionResults()
    .filter((item) => item.deviceId === currentDevice.value.id)
    .sort((a, b) => new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime())
)

const latestFusionResult = computed(() => currentFusionResults.value[0] || null)

const statusLabel = (status) => {
  if (status === 'Online') return '在线'
  if (status === 'Maintenance') return '维护中'
  return '离线'
}

const statusClass = (status) => {
  if (status === 'Online') return 'online'
  if (status === 'Maintenance') return 'maintenance'
  return 'offline'
}

const formatFusionSummary = (row) => {
  if (!row) return '--'
  if (row.resultType === 'spectrum-csv') {
    return `${row.metrics.samplePoints} 个采样点，${row.metrics.wavelengthStart} - ${row.metrics.wavelengthEnd} nm，峰值 ${row.metrics.peakIntensity}`
  }
  return `${row.metrics.width} x ${row.metrics.height}，${row.metrics.format}，${row.fileSizeKb} KB`
}

const formatFusionFileTime = (value) => {
  if (!value) return '--'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

const filterNode = (value, data) => !value || data.label.includes(value)

const handleNodeClick = (data) => {
  currentZone.value = data.children ? '全部区域' : data.label
}

const initSignalChart = () => {
  if (signalChart) {
    signalChart.dispose()
    signalChart = null
  }
  if (!signalChartRef.value) return

  signalChart = echarts.init(signalChartRef.value)
  signalChart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { top: 48, left: 64, right: 24, bottom: 36, containLabel: true },
    xAxis: { type: 'category', data: signalSeries.value.map((item) => item.time), axisLabel: { color: '#718096' } },
    yAxis: {
      type: 'value',
      name: 'RSSI(dBm)',
      nameGap: 16,
      min: -100,
      max: -20,
      axisLabel: { color: '#718096' },
    },
    series: [
      {
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        data: signalSeries.value.map((item) => item.value),
        lineStyle: { width: 3, color: '#2f855a' },
        itemStyle: { color: '#2f855a' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(47,133,90,0.28)' },
            { offset: 1, color: 'rgba(47,133,90,0.04)' },
          ]),
        },
      },
    ],
  })
}

const loadList = async (showLoading = false) => {
  if (showLoading) listLoading.value = true
  try {
    const rows = await deviceService.getList()
    deviceList.value = rows
  } finally {
    listLoading.value = false
  }
}

const refreshList = async (showMessage = true) => {
  listLoading.value = true
  try {
    await deviceService.sync()
    await loadList()
    if (showMessage) {
      ElMessage.success('设备状态已刷新。')
    }
  } finally {
    listLoading.value = false
  }
}

const openDetailDrawer = async (row) => {
  currentDevice.value = { ...row }
  drawerVisible.value = true
  activeDrawerTab.value = isFusionDevice(row) ? 'fusion' : 'profile'
  if (isFusionDevice(row)) {
    void scanFusionDirectory(false)
  }
  consoleLogs.value = [
    { time: nowTimeText(), text: `连接 ${row.nodeCode} 调试通道...` },
    { time: nowTimeText(), text: `已识别 ${row.boardModel} / 版本 ${row.firmwareVersion}` },
  ]
  const realtime = await deviceService.getRealtime(row.id)
  signalSeries.value = realtime.signalSeries || []
  currentDevice.value = realtime
  deviceHistory.value = await deviceService.getHistory(realtime)
  nextTick(() => initSignalChart())
  addLog('设备管理', '查看设备档案', '成功', row.name)
}

const sendCmd = async () => {
  const command = cmdInput.value.trim()
  if (!command || !currentDevice.value.id) return
  consoleLogs.value.push({ time: nowTimeText(), text: `> ${command}` })
  cmdInput.value = ''
  try {
    const result = await deviceService.sendCommand(currentDevice.value.id, command)
    consoleLogs.value.push({ time: nowTimeText(), text: result.message || '指令已进入设备控制队列。' })
    addLog('设备管理', '发送嵌入式指令', '成功', `${currentDevice.value.name} -> ${command}`)
  } catch (error) {
    const message = getApiErrorMessage(error, '指令下发失败')
    consoleLogs.value.push({ time: nowTimeText(), text: message })
    ElMessage.error(message)
    addLog('设备管理', '发送嵌入式指令', '失败', `${currentDevice.value.name} -> ${command}`)
  } finally {
    nextTick(() => {
      if (consoleBoxRef.value) {
        consoleBoxRef.value.scrollTop = consoleBoxRef.value.scrollHeight
      }
    })
  }
}

const sendPresetCommand = (command) => {
  cmdInput.value = command
  void sendCmd()
}

const openAddDialog = () => {
  Object.assign(addForm, {
    name: '',
    nodeCode: '',
    deviceRole: '采集节点',
    zone: zoneOptions[0],
    boardModel: 'TeaSense-LeafNode',
    boardRevision: 'R1.0',
    mcuModel: 'STM32F407',
    firmwareVersion: '1.0.0',
    connectivity: 'LoRa -> 网关',
    sampleIntervalSec: 2,
    sensorSuite: ['空气温度', '空气湿度', '光照'],
    deploymentPoint: '',
  })
  addVisible.value = true
}

const confirmAdd = async () => {
  if (!addForm.name || !addForm.nodeCode) {
    ElMessage.warning('请至少填写设备名称和节点编码。')
    return
  }

  const isFusion = addForm.deviceRole === '融合检测工作站'

  const newDevice = normalizeDevice({
    id: Date.now(),
    nodeCode: addForm.nodeCode,
    pcbSerial: isFusion ? `FUSION-${Date.now()}` : `PCB-${Date.now()}`,
    name: addForm.name,
    deviceRole: addForm.deviceRole,
    zone: addForm.zone,
    deploymentPoint: addForm.deploymentPoint || `${addForm.zone} 新接入点位`,
    boardModel: addForm.boardModel,
    boardRevision: addForm.boardRevision,
    mcuModel: addForm.mcuModel,
    firmwareVersion: addForm.firmwareVersion,
    connectivity: addForm.connectivity,
    protocol: isFusion ? '本地文件导入' : 'MQTT over TCP',
    powerMode: isFusion ? 'AC 220V' : '太阳能 + 锂电池',
    sampleIntervalSec: isFusion ? 0 : addForm.sampleIntervalSec,
    sensorSuite: addForm.sensorSuite,
    capabilities: isFusion ? ['CSV 导入', '图像结果归档', '融合检测记录展示'] : undefined,
    status: 'Online',
    rssi: isFusion ? -35 : -52,
    battery: isFusion ? 100 : 92,
  })

  await deviceService.create(newDevice)
  addVisible.value = false
  await loadList()
  ElMessage.success('设备已接入台账。')
  addLog('设备管理', '新增设备', '成功', newDevice.name)
}

const handleDelete = async (row) => {
  await deviceService.remove(row.id)
  if (isFusionDevice(row)) {
    writeFusionResults(readFusionResults().filter((item) => item.deviceId !== row.id))
  }
  await loadList()
  ElMessage.success('设备已删除。')
  addLog('设备管理', '删除设备', '成功', row.name)
}

const handleRestart = async (row) => {
  const loading = ElLoading.service({ text: '正在下发远程重启指令...' })
  try {
    const result = await deviceService.restart(row.id)
    ElMessage.success(result.message || '重启指令已进入设备控制队列。')
    addLog('设备管理', '远程重启设备', '成功', row.name)
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, '重启指令下发失败'))
    addLog('设备管理', '远程重启设备', '失败', row.name)
  } finally {
    loading.close()
  }
}

const openFusionCsvPicker = () => {
  fusionCsvInputRef.value?.click()
}

const openFusionImagePicker = () => {
  fusionImageInputRef.value?.click()
}

const handleFusionCsvChange = async (event) => {
  const [file] = event.target.files || []
  event.target.value = ''
  if (!file || !currentDevice.value.id) return

  try {
    const result = await parseSpectrumCsv(file)
    saveFusionResult(currentDevice.value.id, result)
    const updated = upsertDevice(currentDevice.value.id, (device) => ({
      ...device,
      status: 'Online',
      lastImportAt: result.capturedAt,
      lastHeartbeatAt: result.capturedAt,
      battery: 100,
    }))
    if (updated) currentDevice.value = updated
    await loadList()
    deviceHistory.value = await deviceService.getHistory(updated || currentDevice.value)
    ElMessage.success('TeaMonitorFusion 光谱 CSV 已导入到当前工作站。')
    addLog('设备管理', '导入 TeaMonitorFusion 光谱结果', '成功', file.name)
  } catch (error) {
    ElMessage.error(error.message || '导入 TeaMonitorFusion 光谱 CSV 失败。')
  }
}

const handleFusionImageChange = async (event) => {
  const [file] = event.target.files || []
  event.target.value = ''
  if (!file || !currentDevice.value.id) return

  try {
    const result = await parseImageResult(file)
    saveFusionResult(currentDevice.value.id, result)
    const updated = upsertDevice(currentDevice.value.id, (device) => ({
      ...device,
      status: 'Online',
      lastImportAt: result.capturedAt,
      lastHeartbeatAt: result.capturedAt,
      battery: 100,
    }))
    if (updated) currentDevice.value = updated
    await loadList()
    deviceHistory.value = await deviceService.getHistory(updated || currentDevice.value)
    ElMessage.success('TeaMonitorFusion 图像结果已导入到当前工作站。')
    addLog('设备管理', '导入 TeaMonitorFusion 图像结果', '成功', file.name)
  } catch (error) {
    ElMessage.error(error.message || '导入 TeaMonitorFusion 图像结果失败。')
  }
}

const handleSelectionChange = (rows) => {
  selectedRows.value = rows
}

watch(filterText, (val) => {
  treeRef.value?.filter(val)
})

watch(activeDrawerTab, (val) => {
  if (val === 'diagnose') {
    nextTick(() => initSignalChart())
  }
  if (val === 'fusion' && isFusionDevice(currentDevice.value)) {
    void scanFusionDirectory(false)
  }
})

onMounted(async () => {
  if (localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true') {
    if (!localStorage.getItem(STORAGE_KEY)) {
      writeDevices(defaultDevices)
    } else {
      writeDevices(readDevices())
    }
  }
  await loadList(true)
  pollTimer = setInterval(() => {
    void refreshList(false)
  }, 30000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  if (signalChart) signalChart.dispose()
})
</script>

<style scoped>
.device-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-card,
.side-card,
.table-card {
  border-radius: 8px;
}

.hero-card {
  padding: 20px 22px;
  background: #ffffff;
  border: 1px solid #dfe7e2;
}

.hero-kicker {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #4b7a62;
}

.hero-card h2 {
  margin: 0 0 8px;
  font-size: 27px;
  color: #17392d;
}

.hero-copy {
  max-width: 920px;
  margin: 0;
  line-height: 1.7;
  color: #5d6b64;
}

.hero-tags {
  margin-top: 14px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.metric-row,
.main-grid {
  margin-top: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.table-header,
.table-filters,
.table-actions,
.fusion-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.fusion-directory-bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.tree-node {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.zone-summary,
.fusion-summary {
  margin-top: 18px;
  display: grid;
  gap: 12px;
}

@media (min-width: 1400px) and (max-width: 1919px) {
  .main-grid > .el-col:first-child {
    flex: 0 0 20.8333%;
    max-width: 20.8333%;
  }

  .main-grid > .el-col:last-child {
    flex: 0 0 79.1667%;
    max-width: 79.1667%;
  }

  .side-card .section-header {
    align-items: stretch;
    flex-direction: column;
  }
}

.fusion-summary {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.summary-item {
  padding: 12px 14px;
  border-radius: 6px;
  background: #f5f8f4;
}

.summary-item span {
  display: block;
  color: #7b867e;
  font-size: 12px;
}

.summary-item strong {
  display: block;
  margin-top: 6px;
  color: #1d3a2e;
}

.fusion-preview-block {
  padding: 18px;
  border-radius: 18px;
  background: linear-gradient(180deg, #f8fbf8 0%, #f2f7f2 100%);
  border: 1px solid #e1ece2;
}

.fusion-block-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 14px;
}

.fusion-block-header h4 {
  margin: 0;
  color: #19372b;
}

.fusion-block-header p {
  margin: 6px 0 0;
  color: #6b7b71;
  line-height: 1.7;
}

.fusion-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 14px;
}

.fusion-preview-card {
  overflow: hidden;
  border-radius: 18px;
  background: #ffffff;
  border: 1px solid #e4ece5;
  box-shadow: 0 12px 30px rgba(16, 54, 43, 0.08);
}

.fusion-preview-image {
  display: block;
  width: 100%;
  height: 180px;
  object-fit: cover;
  background: #edf3ee;
}

.fusion-preview-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px 14px;
}

.fusion-preview-meta strong {
  color: #1f352a;
  word-break: break-all;
}

.fusion-preview-meta span {
  color: #728176;
  font-size: 12px;
}

.current-zone {
  font-weight: 700;
  color: #1f2d3d;
}

.device-title {
  display: flex;
  flex-direction: column;
}

.device-name {
  color: #2f855a;
  font-weight: 700;
  cursor: pointer;
}

.device-name:hover {
  text-decoration: underline;
}

.device-sub {
  margin-top: 4px;
  font-size: 12px;
  color: #718096;
}

.status-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.status-dot.online {
  background: #22c55e;
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.42);
}

.status-dot.offline {
  background: #94a3b8;
}

.status-dot.maintenance {
  background: #f59e0b;
}

.drawer-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.chip-section h4,
.console-section h4 {
  margin: 0 0 10px;
}

.chip-list,
.toolbar-inline,
.maintenance-bar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.diagnostic-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.diagnostic-card {
  padding: 14px 16px;
  border-radius: 18px;
  background: linear-gradient(180deg, #f4fbf4 0%, #eef6ef 100%);
  border: 1px solid #e1ede2;
}

.diagnostic-card span {
  display: block;
  color: #7b867e;
  font-size: 12px;
}

.diagnostic-card strong {
  display: block;
  margin-top: 8px;
  font-size: 22px;
  color: #17382b;
}

.diagnostic-card p {
  margin: 8px 0 0;
  color: #5f6a63;
  line-height: 1.7;
}

.signal-chart {
  width: 100%;
  height: 240px;
}

.console-box {
  height: 180px;
  overflow-y: auto;
  padding: 12px;
  border-radius: 16px;
  background: #111827;
  color: #c6f6d5;
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
}

.log-line + .log-line {
  margin-top: 6px;
}

.log-time {
  color: #7dd3fc;
  margin-right: 8px;
}

.timeline-note {
  margin-top: 6px;
  color: #7b867e;
  font-size: 12px;
}

.hidden-input {
  display: none;
}

@media (max-width: 1100px) {
  .diagnostic-grid,
  .fusion-summary {
    grid-template-columns: 1fr;
  }

  .fusion-directory-bar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .hero-card {
    padding: 18px;
  }

  .hero-card h2 {
    font-size: 24px;
    line-height: 1.35;
  }

  .hero-copy {
    font-size: 14px;
    line-height: 1.65;
  }

  .hero-tags {
    gap: 8px;
  }

  .section-header {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
