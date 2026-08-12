<template>
  <el-card shadow="never" class="chart-card">
    <template #header>
      <div class="chart-header">
        <span>鲜叶趋势对比</span>
        <el-tag>{{ mode === 'realtime' ? '历史实时' : '历史 + 模型预测' }}</el-tag>
      </div>
    </template>
    <div ref="chartRef" class="chart-box"></div>
  </el-card>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import echarts from '@/utils/echarts'

const props = defineProps({
  plot: {
    type: Object,
    default: null,
  },
  forecast: {
    type: Object,
    default: null,
  },
  mode: {
    type: String,
    default: 'realtime',
  },
})

const chartRef = ref(null)
let chartInstance = null

function renderChart() {
  if (!chartRef.value) return
  if (!chartInstance) chartInstance = echarts.init(chartRef.value)

  const history = props.plot?.history || []
  const xData = history.map((item, index) => item?.recordedAt || `历史 ${index + 1}`)
  const yData = history.map((item) => (typeof item === 'object' ? item.value : item))
  if (!xData.length) {
    xData.push('暂无历史数据')
    yData.push(null)
  }

  if (props.mode === 'predict' && props.forecast?.predictedFreshLeafMass !== undefined) {
    xData.push(`+${props.forecast?.futureDays || 3}天`)
    yData.push(props.forecast.predictedFreshLeafMass)
  }

  chartInstance.setOption({
    tooltip: { trigger: 'axis' },
    grid: {
      top: 44,
      left: 64,
      right: 24,
      bottom: 36,
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: xData,
    },
    yAxis: {
      type: 'value',
      name: '生长指数',
      nameLocation: 'end',
      nameGap: 16,
    },
    series: [
      {
        name: '鲜叶量',
        type: 'line',
        smooth: true,
        data: yData,
        areaStyle: { opacity: 0.15 },
        label: {
          show: props.mode === 'predict',
          position: 'top',
          formatter: ({ dataIndex, value }) => (dataIndex === yData.length - 1 ? `${value}` : ''),
        },
      },
    ],
  })
}

function handleResize() {
  chartInstance?.resize()
}

onMounted(async () => {
  await nextTick()
  renderChart()
  window.addEventListener('resize', handleResize)
})

watch(() => [props.plot, props.forecast, props.mode], renderChart, { deep: true })

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
})
</script>

<style scoped>
.chart-card {
  border: none;
  border-radius: 8px;
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.chart-box {
  height: 280px;
}
</style>
