export const HOME_METRIC_LABELS = Object.freeze({
  temp: '温湿度',
  gas: 'CO2/O2',
  env: '光照/雨量',
  soil: '根区水分',
  wind: '风速',
})

const SIMULATION_SCENARIOS = Object.freeze({
  normal: Object.freeze({ temp: 24.5, light: 4500, hum: 68 }),
  heat: Object.freeze({ temp: 36, light: 8000, hum: 40 }),
  rain: Object.freeze({ temp: 18, light: 1000, hum: 90 }),
  shade: Object.freeze({ temp: 22, light: 2000, hum: 75 }),
})

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const roundOne = (value) => Number(value.toFixed(1))
const toNumber = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

export const getSimulationScenario = (type) => {
  const scenario = SIMULATION_SCENARIOS[type]
  return scenario ? { ...scenario } : null
}

export const getSimulationAdvice = (params = {}) => {
  const temp = toNumber(params.temp, 24.5)
  const light = toNumber(params.light, 4500)
  const hum = toNumber(params.hum, 68)
  const advice = []

  if (temp > 32) advice.push('开启喷灌系统降温')
  if (temp < 15) advice.push('注意防冻，覆盖地膜')
  if (light > 7000) advice.push('光照过强，展开遮阳网')
  if (light < 2000) advice.push('光照不足，可能影响光合作用')
  if (hum < 40) advice.push('空气干燥，增加喷雾频次')
  if (hum > 85) advice.push('湿度过大，注意防治病害')

  return advice
}

export const calculateChemicalPrediction = (params = {}) => {
  const temp = toNumber(params.temp, 24.5)
  const light = toNumber(params.light, 4500)
  const hum = toNumber(params.hum, 68)

  return [
    roundOne(Math.min(30, 18 + (temp - 20) * 0.5)),
    roundOne(Math.max(1, 4 - (temp - 20) * 0.15)),
    roundOne(3.5 + (light / 5000) * 0.5),
    roundOne(120 + (light / 100) * 1.2),
    roundOne(1.5 + (hum / 100) * 0.5),
  ]
}

export const calculateSensoryPrediction = (params = {}) => {
  const temp = toNumber(params.temp, 24.5)
  const light = toNumber(params.light, 4500)
  const hum = toNumber(params.hum, 68)

  return [
    roundOne(clamp(temp * 0.15 + light / 2000, 1, 10)),
    roundOne(clamp(temp * 0.2 + light / 2500, 1, 10)),
    roundOne(clamp((30 - temp) * 0.25 + hum / 30, 1, 10)),
    roundOne(clamp((2 + hum / 100 - light / 5000) * 3, 1, 10)),
    roundOne(clamp(5 + Math.sin(temp / 10) * 2, 1, 10)),
  ]
}

const createCommonYAxis = () => ({
  nameGap: 35,
  nameTextStyle: {
    padding: [0, 0, 0, 0],
    align: 'center',
    color: '#7c8da5',
  },
  axisLine: {
    show: true,
    lineStyle: {
      color: '#d8e2f0',
    },
  },
  splitLine: {
    lineStyle: {
      color: 'rgba(128, 145, 165, 0.16)',
    },
  },
  axisLabel: {
    color: '#7c8da5',
  },
})

const createAreaStyle = (gradientFactory, startColor, endColor) => ({
  color: gradientFactory([
    { offset: 0, color: startColor },
    { offset: 1, color: endColor },
  ]),
})

const createEnvironmentSeries = (metric, history, gradientFactory) => {
  const axis = createCommonYAxis()

  if (metric === 'gas') {
    return {
      yAxis: [
        { name: 'CO2(ppm)', type: 'value', position: 'left', ...axis },
        { name: '氧气(%)', type: 'value', min: 18, position: 'right', ...axis },
      ],
      series: [
        {
          name: 'CO2',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          data: history.co2,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 3, color: '#8b5cf6' },
          itemStyle: { color: '#8b5cf6' },
          areaStyle: createAreaStyle(
            gradientFactory,
            'rgba(139,92,246,0.24)',
            'rgba(139,92,246,0.02)'
          ),
        },
        {
          name: '氧气',
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          data: history.o2,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 3, color: '#10b981' },
          itemStyle: { color: '#10b981' },
        },
      ],
    }
  }

  if (metric === 'env') {
    return {
      yAxis: [
        { name: '光照(Lux)', type: 'value', position: 'left', ...axis },
        { name: '雨量(mm)', type: 'value', position: 'right', ...axis },
      ],
      series: [
        {
          name: '光照',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          data: history.light,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 3, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          areaStyle: createAreaStyle(
            gradientFactory,
            'rgba(245,158,11,0.24)',
            'rgba(245,158,11,0.02)'
          ),
        },
        {
          name: '雨量',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 18,
          data: history.rain,
          itemStyle: {
            color: '#38bdf8',
            borderRadius: [6, 6, 0, 0],
            opacity: 0.8,
          },
        },
      ],
    }
  }

  if (metric === 'wind') {
    return {
      yAxis: [{ name: '风速(m/s)', type: 'value', ...axis }],
      series: [
        {
          name: '风速',
          type: 'line',
          smooth: true,
          data: history.wind,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 3, color: '#22c55e' },
          itemStyle: { color: '#22c55e' },
          areaStyle: createAreaStyle(
            gradientFactory,
            'rgba(34,197,94,0.24)',
            'rgba(34,197,94,0.02)'
          ),
        },
      ],
    }
  }

  if (metric === 'soil') {
    return {
      yAxis: [{ name: '土壤湿度(%)', type: 'value', min: 0, max: 100, ...axis }],
      series: [
        {
          name: '根区土壤湿度',
          type: 'line',
          smooth: true,
          data: history.soil,
          connectNulls: true,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 3, color: '#16a34a' },
          itemStyle: { color: '#16a34a' },
          areaStyle: createAreaStyle(
            gradientFactory,
            'rgba(22,163,74,0.24)',
            'rgba(22,163,74,0.02)'
          ),
        },
      ],
    }
  }

  return {
    yAxis: [
      { name: '温度(°C)', type: 'value', position: 'left', ...axis },
      { name: '湿度(%)', type: 'value', position: 'right', ...axis },
    ],
    series: [
      {
        name: '温度',
        type: 'line',
        smooth: true,
        yAxisIndex: 0,
        data: history.temp,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { width: 3, color: '#ff7b54' },
        itemStyle: { color: '#ff7b54' },
        areaStyle: createAreaStyle(
          gradientFactory,
          'rgba(255,123,84,0.28)',
          'rgba(255,123,84,0.02)'
        ),
      },
      {
        name: '湿度',
        type: 'bar',
        yAxisIndex: 1,
        barMaxWidth: 18,
        data: history.hum,
        itemStyle: {
          color: '#4c9bff',
          borderRadius: [6, 6, 0, 0],
          opacity: 0.75,
        },
      },
    ],
  }
}

export const buildEnvironmentChartOption = (
  metric,
  sourceHistory = {},
  gradientFactory
) => {
  const history = {
    times: sourceHistory.times || [],
    temp: sourceHistory.temp || [],
    hum: sourceHistory.hum || [],
    co2: sourceHistory.co2 || [],
    o2: sourceHistory.o2 || [],
    light: sourceHistory.light || [],
    soil: sourceHistory.soil || [],
    rain: sourceHistory.rain || [],
    wind: sourceHistory.wind || [],
  }
  const createGradient = gradientFactory || ((stops) => stops)
  const { yAxis, series } = createEnvironmentSeries(
    metric,
    history,
    createGradient
  )

  return {
    tooltip: { trigger: 'axis' },
    grid: { top: 58, left: 62, right: 72, bottom: 50, containLabel: true },
    legend: {
      bottom: 0,
      textStyle: { color: '#6b7a90' },
    },
    xAxis: {
      type: 'category',
      data: history.times,
      axisLine: {
        lineStyle: {
          color: '#d8e2f0',
        },
      },
      axisLabel: {
        color: '#7c8da5',
      },
    },
    yAxis,
    series,
  }
}

const createRadarBase = (color) => ({
  radius: '65%',
  center: ['50%', '46%'],
  splitNumber: 5,
  axisName: { color: '#6b7a90' },
  splitLine: { lineStyle: { color: 'rgba(120, 145, 170, 0.22)' } },
  splitArea: {
    areaStyle: {
      color: [0.02, 0.04, 0.06, 0.08, 0.1].map(
        (opacity) => `rgba(${color},${opacity})`
      ),
    },
  },
})

export const buildChemicalChartOption = (params) => ({
  tooltip: {},
  legend: {
    bottom: 0,
    textStyle: { color: '#6b7a90' },
  },
  radar: {
    ...createRadarBase('64,158,255'),
    indicator: [
      { name: '茶多酚', max: 30 },
      { name: '氨基酸', max: 8 },
      { name: '咖啡碱', max: 6 },
      { name: '儿茶素', max: 200 },
      { name: '叶绿素', max: 3 },
    ],
  },
  series: [
    {
      type: 'radar',
      data: [
        {
          value: [20, 5, 3.5, 120, 2],
          name: '特级标准',
          itemStyle: { color: '#94a3b8' },
          lineStyle: { type: 'dashed', width: 2 },
        },
        {
          value: calculateChemicalPrediction(params),
          name: '当前预测',
          itemStyle: { color: '#409EFF' },
          lineStyle: { color: '#409EFF', width: 2.5 },
          areaStyle: { color: 'rgba(64,158,255,0.28)' },
        },
      ],
    },
  ],
})

export const buildSensoryChartOption = (params) => ({
  tooltip: {},
  legend: {
    bottom: 0,
    textStyle: { color: '#6b7a90' },
  },
  radar: {
    ...createRadarBase('103,194,58'),
    indicator: [
      { name: '苦味', max: 10, color: '#E6A23C' },
      { name: '涩味', max: 10, color: '#F56C6C' },
      { name: '鲜味', max: 10, color: '#67C23A' },
      { name: '叶色/汤色', max: 10, color: '#11998e' },
      { name: '香气', max: 10, color: '#409EFF' },
    ],
  },
  series: [
    {
      type: 'radar',
      data: [
        {
          value: [2, 2, 9, 9, 8],
          name: '特级标准',
          itemStyle: { color: '#94a3b8' },
          lineStyle: { type: 'dashed', width: 2 },
        },
        {
          value: calculateSensoryPrediction(params),
          name: '当前预测',
          itemStyle: { color: '#67C23A' },
          lineStyle: { color: '#67C23A', width: 2.5 },
          areaStyle: { color: 'rgba(103,194,58,0.26)' },
        },
      ],
    },
  ],
})
