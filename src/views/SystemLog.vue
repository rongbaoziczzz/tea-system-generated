<template>
  <div class="page">
    <el-card shadow="never">
      <div class="toolbar">
        <div>
          <h2>系统日志</h2>
          <p>记录用户行为与关键系统事件。</p>
        </div>
        <el-button type="danger" plain @click="clearAll">清空日志</el-button>
      </div>
    </el-card>

    <el-card shadow="hover">
      <el-table :data="logs" stripe>
        <el-table-column prop="time" label="时间" width="180" />
        <el-table-column prop="module" label="模块" width="140" />
        <el-table-column prop="action" label="动作" width="140" />
        <el-table-column prop="result" label="结果" width="120">
          <template #default="{ row }">
            <el-tag :type="row.result === '成功' ? 'success' : 'danger'">{{ row.result }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="detail" label="详情" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { clearLogs, getLogs, addLog, logVersion } from '@/utils/logger'

const logs = computed(() => {
  logVersion.value
  return getLogs()
})

async function clearAll() {
  try {
    await ElMessageBox.confirm('确认清空系统日志吗？', '提示', { type: 'warning' })
    clearLogs()
    addLog('系统日志', '清空日志', '成功', '用户清空全部日志')
    ElMessage.success('日志已清空')
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      ElMessage.error('清空日志失败')
    }
  }
}
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar h2 {
  margin: 0 0 8px;
}

.toolbar p {
  margin: 0;
  color: #606266;
}
</style>
