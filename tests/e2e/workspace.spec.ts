import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const output = process.env.PERSONALOS_SCREENSHOTS || 'output/playwright'

function observeErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  return () => expect(errors).toEqual([])
}

const ready = (page: Page) => expect(page.locator('[data-earth-status]')).toHaveAttribute('data-earth-status', 'ready')

test('all navigation routes, keyboard search, project filters and saved display preference', async ({ page }) => {
  const noErrors = observeErrors(page)
  await page.goto('/')
  const nav = page.getByRole('navigation', { name: '主导航' })
  const routes = [
    ['Profile', '个人档案'], ['Timeline', '人生时间线'], ['Projects', '项目'],
    ['Places', '地点与足迹'], ['World', '全球视窗'], ['Goals', '目标'], ['Interests', '兴趣档案'],
    ['AI Memory', 'AI 记忆'], ['Knowledge', '知识库'], ['AI Context', '导出 AI 上下文'], ['Settings', '设置'], ['Overview', '个人概览'],
  ]
  for (const [label, title] of routes) {
    const link = nav.getByRole('link', { name: label, exact: true })
    await link.click()
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
    await expect(link).toHaveAttribute('aria-current', 'page')
  }
  await page.getByRole('button', { name: '科研', exact: true }).click()
  await expect(page.getByText('该类别暂无项目')).toBeVisible()
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('dialog', { name: '快速跳转' })).toBeVisible()
  await page.getByRole('textbox', { name: '搜索页面' }).fill('设置')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: '设置' })).toBeVisible()
  const scale = page.getByLabel('全局显示比例', { exact: true })
  await expect(scale.locator('option')).toHaveText(['90%', '100%', '110%', '125%', '150%'])
  const motion = page.getByRole('checkbox', { name: /地球自动旋转与界面过渡/ })
  await motion.uncheck()
  await page.reload()
  await expect(motion).not.toBeChecked()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: '个人概览' })).toBeVisible()
  noErrors()
})

test('desktop overview has three columns and an independently scrollable global pane', async ({ page }) => {
  const noErrors = observeErrors(page)
  await page.goto('/')
  await ready(page)
  const rail = page.getByRole('complementary', { name: '全球信息' })
  const sidebar = page.locator('.sidebar')
  const main = page.getByRole('main')
  expect(await sidebar.getByRole('link', { name: 'Overview' }).evaluate((link) => getComputedStyle(link).fontSize)).toBe('15px')
  expect(await rail.getByRole('heading', { name: '3D Earth' }).evaluate((title) => getComputedStyle(title).fontSize)).toBe('18px')
  expect((await sidebar.boundingBox())!.x).toBeLessThan((await main.boundingBox())!.x)
  expect((await main.boundingBox())!.x).toBeLessThan((await rail.boundingBox())!.x)
  const ordering = await rail.getByRole('heading', { level: 2 }).allTextContents()
  expect(ordering).toEqual(['3D Earth', 'World Clock', 'Market Watch'])
  await rail.evaluate((el) => { el.scrollTop = el.scrollHeight })
  await expect.poll(() => rail.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(await main.evaluate((el) => el.scrollTop)).toBe(0)
  noErrors()
})

test('WebGL globe spins, drags, zooms, resets, selects demo cities and enters full screen', async ({ page }) => {
  const noErrors = observeErrors(page)
  await page.goto('/#places')
  await ready(page)
  const viewport = page.getByTestId('earth-canvas')
  await expect(viewport.locator('canvas')).toBeVisible()
  const view = () => viewport.getAttribute('data-view')
  await expect(viewport).toHaveAttribute('data-view', /^-?[0-9]/)
  const initial = await view()
  await expect.poll(view).not.toBe(initial)
  await page.getByRole('button', { name: '暂停自转' }).click()
  await page.getByRole('button', { name: '恢复默认视角' }).click()
  await expect.poll(async () => {
    const [x, , z] = (await view())!.split(',').map(Number)
    return Math.atan2(-z, x) * 180 / Math.PI
  }).toBeCloseTo(21, 1)
  const home = await view()
  const { x, y, width, height } = (await viewport.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  await page.mouse.move(x + width / 2 + 105, y + height / 2 + 24, { steps: 12 })
  await page.mouse.up()
  await expect.poll(view).not.toBe(home)
  const distance = async () => Math.hypot(...(await view())!.split(',').map(Number))
  const startDistance = await distance()
  await page.mouse.wheel(0, -450)
  await expect.poll(distance).toBeLessThan(startDistance - 0.15)
  await page.getByRole('button', { name: '恢复默认视角' }).click()
  await expect.poll(distance).toBeCloseTo(3.95, 2)
  await expect(page.locator('[data-marker]')).toHaveCount(0)
  await page.getByRole('button', { name: '显示 DEMO 城市' }).click()
  await page.locator('[data-marker="aurora"]').click()
  const detail = page.getByRole('complementary', { name: '地点详情' })
  await expect(detail.getByRole('heading', { name: '极光港' })).toBeVisible()
  await expect(detail.getByText(/虚构演示地点/)).toBeVisible()
  await page.getByRole('checkbox', { name: '国家边界' }).uncheck()
  await page.getByRole('checkbox', { name: '国家边界' }).check()
  await page.getByRole('button', { name: '全屏地球仪', exact: true }).click()
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
  await page.getByRole('button', { name: '退出全屏' }).click()
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false)
  noErrors()
})

test('clock ticks offline, all nine instruments have honest empty states and quote metadata', async ({ page, context, baseURL }) => {
  const noErrors = observeErrors(page)
  const external: string[] = []
  page.on('request', (request) => { if (!request.url().startsWith(`${baseURL}/`)) external.push(request.url()) })
  await page.clock.install({ time: new Date('2026-07-15T12:00:00Z') })
  await page.goto('/#world')
  const clock = page.getByRole('region', { name: 'World Clock' })
  await expect(clock.locator('time')).toHaveCount(4)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  for (const [label, time] of [['New York', '08:00'], ['London', '13:00'], ['Beijing', '20:00'], ['Tokyo', '21:00']]) {
    await expect(clock.getByText(label, { exact: true })).toBeVisible()
    await expect(clock.locator('time').filter({ hasText: time })).toBeVisible()
  }
  const first = clock.locator('time').first()
  const current = await first.innerText()
  await page.clock.runFor(1200)
  await expect(first).not.toHaveText(current)
  await context.setOffline(false)
  const market = page.getByRole('region', { name: 'Market Watch' })
  await expect(market.getByText('浏览器预览 · 桌面端提供行情')).toBeVisible()
  await expect(market.getByText('Unavailable', { exact: true })).toHaveCount(9)
  await expect(market.locator('.market-number')).toHaveCount(9)
  await expect(market.locator('.market-number').first()).toContainText('—')
  await market.getByRole('link', { name: /XAU\/USD/ }).click()
  await expect(page).toHaveURL(/#world\/gold$/)
  const details = page.getByRole('region', { name: '现货黄金', exact: true })
  await expect(details.getByText('数据来源')).toBeVisible()
  await expect(details.getByText('报价时间')).toBeVisible()
  await expect(details.getByText('抓取时间', { exact: true })).toBeVisible()
  await expect(details.getByText('历史行情不可用')).toBeVisible()
  expect(external).toEqual([])
  noErrors()
})

test('no WebGL still permits opening a demo location from the 2D list', async ({ page }) => {
  const noErrors = observeErrors(page)
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: object) {
      if (type.startsWith('webgl')) return null
      return Reflect.apply(original, this, [type, options])
    } as typeof original
  })
  await page.goto('/#places')
  await expect(page.getByText('3D 地球暂不可用')).toBeVisible()
  await page.getByRole('button', { name: '显示 DEMO 城市' }).click()
  await page.getByRole('button', { name: '云岭站', exact: true }).click()
  await expect(page.getByRole('heading', { name: '云岭站' })).toBeVisible()
  noErrors()
})

test('common window sizes remain usable and capture Overview and Places', async ({ page }) => {
  const noErrors = observeErrors(page)
  await mkdir(output, { recursive: true })
  await page.goto('/')
  await ready(page)
  await page.getByRole('button', { name: '暂停自转' }).click()
  await page.getByRole('button', { name: '恢复默认视角' }).click()
  await page.mouse.move(10, 54)
  await page.screenshot({ path: `${output}/overview.png`, animations: 'disabled' })
  await page.getByRole('link', { name: '打开地球仪' }).click()
  await ready(page)
  await page.getByRole('button', { name: '暂停自转' }).click()
  await page.getByRole('button', { name: '恢复默认视角' }).click()
  await page.getByRole('button', { name: '显示 DEMO 城市' }).click()
  await page.locator('[data-marker="aurora"]').click()
  await page.screenshot({ path: `${output}/places.png`, animations: 'disabled' })

  for (const [width, height] of [[1920, 1080], [1280, 720], [1024, 768], [760, 620], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/#overview')
    await expect(page.getByRole('heading', { name: '个人概览' })).toBeVisible()
    const overflow = await page.evaluate(() => {
      const main = document.querySelector('main')!
      const rail = document.querySelector('.world-rail')!
      return Math.max(main.scrollWidth - main.clientWidth, rail.scrollWidth - rail.clientWidth, document.documentElement.scrollWidth - innerWidth)
    })
    expect(overflow, `${width} × ${height}`).toBeLessThanOrEqual(1)
    const rail = page.getByRole('complementary', { name: '全球信息' })
    if (width < 820) {
      expect((await rail.boundingBox())!.y).toBeGreaterThan((await page.getByRole('main').boundingBox())!.y)
    }
  }
  await page.getByRole('region', { name: '3D 地球仪' }).scrollIntoViewIfNeeded()
  await ready(page)
  await page.getByRole('button', { name: '打开导航' }).click()
  await page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: 'World', exact: true }).click()
  await expect(page.getByRole('heading', { name: '全球视窗' })).toBeVisible()
  noErrors()
})
