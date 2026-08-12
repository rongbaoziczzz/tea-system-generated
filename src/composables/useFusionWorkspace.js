import { computed, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { fetchFusionFileBlobUrl, listFusionFiles } from '@/api/fusion'
import { STORAGE_KEYS } from '@/constants/storageKeys'

export function useFusionWorkspace() {
  const fusionScanDir = ref(localStorage.getItem(STORAGE_KEYS.FUSION_SCAN_DIR) || '')
  const fusionScanLoading = ref(false)
  const scannedFusionFiles = ref([])
  const scannedFusionError = ref('')

  const scannedFusionImages = computed(() =>
    scannedFusionFiles.value.filter((item) => item.fileType === 'image')
  )
  const scannedFusionCsvFiles = computed(() =>
    scannedFusionFiles.value.filter((item) => item.fileType === 'csv')
  )

  function releasePreviewUrls() {
    scannedFusionFiles.value.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    })
  }

  async function scanFusionDirectory(showMessage = true) {
    fusionScanLoading.value = true
    scannedFusionError.value = ''
    try {
      const selectedDirectory = fusionScanDir.value.trim()
      const data = await listFusionFiles(selectedDirectory || undefined)
      releasePreviewUrls()
      const files = data?.files || []
      scannedFusionFiles.value = await Promise.all(
        files.map(async (item) => {
          if (item.fileType !== 'image') return item
          try {
            const previewUrl = await fetchFusionFileBlobUrl(selectedDirectory || undefined, item.name)
            return { ...item, previewUrl }
          } catch (error) {
            console.warn(`Fusion preview load failed: ${item.name}`, error)
            return { ...item, previewUrl: '' }
          }
        })
      )

      if (selectedDirectory) {
        localStorage.setItem(STORAGE_KEYS.FUSION_SCAN_DIR, selectedDirectory)
      } else {
        localStorage.removeItem(STORAGE_KEYS.FUSION_SCAN_DIR)
      }
      if (showMessage) {
        ElMessage.success(`已扫描到 ${scannedFusionFiles.value.length} 个 TeaMonitorFusion 结果文件`)
      }
    } catch (error) {
      releasePreviewUrls()
      scannedFusionFiles.value = []
      scannedFusionError.value =
        error?.response?.data?.detail || error?.message || 'TeaMonitorFusion 结果目录扫描失败'
      if (showMessage) ElMessage.error(scannedFusionError.value)
    } finally {
      fusionScanLoading.value = false
    }
  }

  onBeforeUnmount(releasePreviewUrls)

  return {
    fusionScanDir,
    fusionScanLoading,
    scannedFusionFiles,
    scannedFusionError,
    scannedFusionImages,
    scannedFusionCsvFiles,
    scanFusionDirectory,
    releasePreviewUrls,
  }
}
