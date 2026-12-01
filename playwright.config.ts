import { defineConfig } from '@playwright/test'

const preview = 'http://127.0.0.1:1470'
process.env.NO_PROXY = [process.env.NO_PROXY, '127.0.0.1', 'localhost'].filter(Boolean).join(',')

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './output/playwright/runs',
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: preview,
    viewport: { width: 1440, height: 900 },
    channel: process.env.PERSONALOS_PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chromium'),
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 1470 --strictPort',
    url: preview,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
