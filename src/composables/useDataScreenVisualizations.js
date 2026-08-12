import { ref } from 'vue'
import echarts from '@/utils/echarts'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  calcTeaQuality,
  escapeHtml,
  getValidDevices,
} from '@/domain/dashboard/dataScreen'

export function useDataScreenVisualizations() {
  const chart1Ref = ref(null)
  const chart2Ref = ref(null)
  const chart3Ref = ref(null)
  const leafletMapRef = ref(null)

  let map = null
  let markersLayer = null
  let chart1 = null
  let gaugeChart = null
  let radarChart = null
  let resizeObserver = null
  let hasFittedBounds = false
  let initialized = false

  const defaultDevices = [
    { name: 'A区主控', lat: 32.2055, lng: 119.5155, status: 'Online' },
    { name: 'B区监测', lat: 32.2035, lng: 119.5175, status: 'Online' },
    { name: 'C区土壤站', lat: 32.2042, lng: 119.5181, status: 'Offline' }
  ];

  const fallbackWeeklyData = [0, 0, 0, 0, 0, 0, 0];

  const isDeviceOnline = (status) => {
    const text = String(status ?? '').trim().toLowerCase();
    return ['online', '1', 'true', '正常', '在线'].includes(text);
  };

  const createCustomIcon = (color, pulse = true) => {
    return L.divIcon({
      className: 'custom-div-icon',
      html: `
        <div class="marker-wrap">
          <div class="marker-pin" style="background:${color};"></div>
          ${pulse ? `<div class="marker-pulse" style="border-color:${color};"></div>` : ''}
        </div>
      `,
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });
  };

  const initMap = () => {
    if (!leafletMapRef.value) return;

    if (map) {
      map.remove();
      map = null;
    }

    map = L.map(leafletMapRef.value, {
      center: [32.2045, 119.5165],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);

    setTimeout(() => {
      map?.invalidateSize();
    }, 250);
  };

  const updateMapMarkers = (devices) => {
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    const validDevices = getValidDevices(devices);
    const usedDevices = validDevices.length > 0 ? validDevices : defaultDevices;
    const bounds = [];

    usedDevices.forEach((device) => {
      const online = isDeviceOnline(device.status);
      const color = online ? '#67C23A' : '#909399';

      const marker = L.marker([Number(device.lat), Number(device.lng)], {
        icon: createCustomIcon(color, online)
      });

      marker.bindPopup(`
        <div style="color:#222;min-width:110px;">
          <div style="font-weight:700;margin-bottom:4px;">${escapeHtml(device.name ?? '未知设备')}</div>
          <div>状态：${online ? '在线' : '离线'}</div>
        </div>
      `);

      marker.addTo(markersLayer);
      bounds.push([Number(device.lat), Number(device.lng)]);
    });

    if (!hasFittedBounds && bounds.length > 0) {
      hasFittedBounds = true;
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 17 });
    }

    setTimeout(() => {
      map?.invalidateSize();
    }, 100);
  };

  const initChart1 = () => {
    if (!chart1Ref.value) return;

    chart1?.dispose();
    chart1 = echarts.init(chart1Ref.value);

    chart1.setOption({
      backgroundColor: 'transparent',
      animationDuration: 600,
      grid: {
        top: 35,
        left: 40,
        right: 15,
        bottom: 28,
        containLabel: true
      },
      tooltip: {
        trigger: 'axis'
      },
      xAxis: {
        type: 'category',
        data: ['--', '--', '--', '--', '--', '--', '--'],
        axisLine: {
          lineStyle: { color: 'rgba(120, 170, 255, 0.6)' }
        },
        axisLabel: {
          color: '#c6d8ff'
        }
      },
      yAxis: {
        type: 'value',
        axisLine: {
          show: false
        },
        axisLabel: {
          color: '#c6d8ff'
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(120, 170, 255, 0.15)'
          }
        }
      },
      series: [
        {
          name: '采集量',
          type: 'bar',
          barWidth: 16,
          data: fallbackWeeklyData,
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#37d7ff' },
              { offset: 1, color: '#276bff' }
            ])
          }
        }
      ]
    });
  };

  const updateBarChart = (labels, values) => {
    if (!chart1) return;

    chart1.setOption({
      xAxis: { data: labels },
      series: [{ data: values }]
    });
  };

  const initChart2 = () => {
    if (!chart2Ref.value) return;

    gaugeChart?.dispose();
    gaugeChart = echarts.init(chart2Ref.value);

    updateGauge(0);
  };

  const updateGauge = (value) => {
    if (!gaugeChart) return;

    const val = Math.max(0, Math.min(100, Number(value) || 0));

    gaugeChart.setOption({
      backgroundColor: 'transparent',
      series: [
        {
          type: 'gauge',
          startAngle: 225,
          endAngle: -45,
          min: 0,
          max: 100,
          radius: '88%',
          splitNumber: 10,
          center: ['50%', '58%'],
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.6, '#1f7fff'],
                [0.85, '#20c997'],
                [1, '#67c23a']
              ]
            }
          },
          progress: {
            show: true,
            width: 14
          },
          pointer: {
            show: true,
            length: '58%',
            width: 5
          },
          axisTick: {
            distance: -18,
            length: 6,
            lineStyle: {
              color: '#8fb6ff'
            }
          },
          splitLine: {
            distance: -20,
            length: 12,
            lineStyle: {
              color: '#cfe0ff'
            }
          },
          axisLabel: {
            distance: -28,
            color: '#cfe0ff',
            fontSize: 12
          },
          anchor: {
            show: false
          },
          title: {
            offsetCenter: [0, '28%'],
            color: '#d8e8ff',
            fontSize: 18
          },
          detail: {
            valueAnimation: true,
            offsetCenter: [0, '8%'],
            formatter: '{value}%',
            color: '#ffffff',
            fontSize: 24,
            fontWeight: 'bold'
          },
          data: [
            {
              value: val,
              name: '在线率'
            }
          ]
        }
      ]
    });
  };

  const initChart3 = () => {
    if (!chart3Ref.value) return;

    radarChart?.dispose();
    radarChart = echarts.init(chart3Ref.value);

    updateRadar(24, 3000);
  };

  const updateRadar = (temp, light) => {
    if (!radarChart) return;

    const quality = calcTeaQuality(temp, light);

    radarChart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item'
      },
      radar: {
        center: ['50%', '54%'],
        radius: '64%',
        splitNumber: 5,
        axisName: {
          color: '#d7e8ff',
          fontSize: 12
        },
        splitArea: {
          areaStyle: {
            color: [
              'rgba(64, 158, 255, 0.06)',
              'rgba(64, 158, 255, 0.1)',
              'rgba(64, 158, 255, 0.14)',
              'rgba(64, 158, 255, 0.18)',
              'rgba(64, 158, 255, 0.22)'
            ]
          }
        },
        splitLine: {
          lineStyle: {
            color: 'rgba(120, 170, 255, 0.3)'
          }
        },
        axisLine: {
          lineStyle: {
            color: 'rgba(120, 170, 255, 0.3)'
          }
        },
        indicator: [
          { name: '多酚', max: 30 },
          { name: '氨基酸', max: 10 },
          { name: '咖啡碱', max: 5 },
          { name: '儿茶素', max: 200 },
          { name: '叶绿素', max: 3 }
        ]
      },
      series: [
        {
          type: 'radar',
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: {
            width: 2,
            color: '#34d7ff'
          },
          itemStyle: {
            color: '#34d7ff'
          },
          areaStyle: {
            color: 'rgba(52, 215, 255, 0.28)'
          },
          data: [
            {
              value: quality,
              name: '品质预测'
            }
          ]
        }
      ]
    });
  };

  const handleResize = () => {
    chart1?.resize();
    gaugeChart?.resize();
    radarChart?.resize();
    map?.invalidateSize();
  };

  function initialize() {
    if (initialized) return
    initialized = true
    initChart1()
    initChart2()
    initChart3()
    initMap()
    window.addEventListener('resize', handleResize)

    if (leafletMapRef.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(leafletMapRef.value)
    }
  }

  function destroy() {
    if (!initialized) return
    initialized = false
    window.removeEventListener('resize', handleResize)
    resizeObserver?.disconnect()
    resizeObserver = null

    chart1?.dispose()
    gaugeChart?.dispose()
    radarChart?.dispose()
    chart1 = null
    gaugeChart = null
    radarChart = null

    map?.remove()
    map = null
    markersLayer = null
    hasFittedBounds = false
  }

  return {
    chart1Ref,
    chart2Ref,
    chart3Ref,
    leafletMapRef,
    initialize,
    destroy,
    updateBarChart,
    updateGauge,
    updateMapMarkers,
    updateRadar,
  }
}

