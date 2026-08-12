<template>
  <el-config-provider :locale="zhCn">
    <router-view />
  </el-config-provider>
</template>

<script setup>
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
</script>

<style>
:root {
  --app-bg: #f5f7fa;
  --panel-bg: #ffffff;
  --panel-border: #ebeef5;
  --text-primary: #303133;
}

:root[data-theme='dark'] {
  --app-bg: #111827;
  --panel-bg: #18212f;
  --panel-border: #2a3648;
  --text-primary: #e5edf7;
}

html,
body,
#app {
  margin: 0;
  min-height: 100%;
  background: var(--app-bg);
  color: var(--text-primary);
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

.el-empty {
  padding: 24px 0;
}

.el-empty__image {
  display: none;
}

.equal-card-row {
  row-gap: 16px;
}

.equal-card-row > .el-col {
  display: flex;
}

.equal-card-row > .el-col > .el-card {
  width: 100%;
  height: 100%;
}

body {
  transition: background-color 0.2s ease, color 0.2s ease;
}
</style>
