import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createServer } from 'node:net'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { promisify } from 'node:util'
import { chromium, expect } from '@playwright/test'

const execute = promisify(execFile)
const verify = expect.configure({ timeout: 12_000 })

export async function openDesktop({ executable, data, webview, offlineMarket = false }) {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address()
  await new Promise((resolve) => server.close(resolve))
  const endpoint = `http://127.0.0.1:${port}`
  const offlineProxy = offlineMarket ? {
    HTTP_PROXY: 'http://127.0.0.1:1', HTTPS_PROXY: 'http://127.0.0.1:1', ALL_PROXY: 'http://127.0.0.1:1',
    NO_PROXY: '127.0.0.1,localhost,tauri.localhost,ipc.localhost',
  } : {}
  const app = spawn(executable, {
    cwd: path.dirname(executable),
    env: {
      ...process.env, PERSONALOS_DATA_DIR: data, WEBVIEW2_USER_DATA_FOLDER: path.join(data, webview),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port} --use-angle=swiftshader --enable-unsafe-swiftshader`,
      NO_PROXY: [process.env.NO_PROXY, '127.0.0.1'].filter(Boolean).join(','),
      ...offlineProxy,
    },
    stdio: 'ignore',
  })
  let launchError
  let browser
  app.on('error', (error) => { launchError = error })

  async function close(graceful = false) {
    if (app.pid && app.exitCode === null && app.signalCode === null) {
      let exited = false
      const didExit = new Promise((resolve) => app.once('exit', () => { exited = true; resolve() }))
      if (graceful) {
        await execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
          `(Get-Process -Id ${app.pid} -ErrorAction Stop).CloseMainWindow()`], { windowsHide: true, timeout: 5000 }).catch(() => undefined)
        await Promise.race([didExit, setTimeout(4500)])
      }
      if (!exited) app.kill()
      await Promise.race([didExit, setTimeout(4000)])
      if (graceful) assert.equal(app.exitCode, 0, 'PersonalOS must exit normally before the restart test')
    }
    await browser?.close().catch(() => undefined)
  }

  try {
    for (let attempt = 0; attempt < 120; attempt++) {
      if (launchError) throw launchError
      if (app.exitCode !== null) throw new Error(`PersonalOS exited with code ${app.exitCode}`)
      const response = await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(500) }).catch(() => undefined)
      if (response?.ok) break
      await setTimeout(250)
    }
    browser = await chromium.connectOverCDP(endpoint, { timeout: 8000 })
    const context = browser.contexts()[0]
    const page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 10_000 })
    const errors = []
    const external = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()) })
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (['https:', 'http:'].includes(url.protocol) && !['tauri.localhost', 'ipc.localhost'].includes(url.hostname)) {
        external.push(request.url())
      }
    })
    await verify(page.getByRole('heading', { name: '个人概览' })).toBeVisible()
    await verify(page.getByText('本地记录', { exact: true })).toBeVisible()
    return { page, close, errors, external, pid: app.pid }
  } catch (error) {
    await close()
    throw error
  }
}
