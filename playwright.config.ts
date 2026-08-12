import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:4174', headless: true },
  webServer: {
    command: process.platform === 'win32'
      ? 'npm.cmd run preview -- --host 127.0.0.1 --port 4174'
      : 'npm run preview -- --host 127.0.0.1 --port 4174',
    port: 4174,
    timeout: 120000,
    reuseExistingServer: false,
  },
})
