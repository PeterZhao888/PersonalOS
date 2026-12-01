import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { expect } from '@playwright/test'
import { openDesktop } from './desktop-test-session.mjs'

const executable = path.resolve(process.argv[2] ?? 'src-tauri/target/x86_64-pc-windows-msvc/release/personalos.exe')
const evidence = path.resolve('output/phase5')
const screenshots = path.resolve('output/playwright/phase5')
const build = path.resolve('.build')
await Promise.all([mkdir(build, { recursive: true }), mkdir(evidence, { recursive: true }), mkdir(screenshots, { recursive: true })])
const data = await mkdtemp(path.join(build, 'phase5-smoke-'))
const dataFiles = await mkdtemp(path.join(build, 'phase5-documents-'))
const verify = expect.configure({ timeout: 12_000 })
const click = (scope, name) => scope.getByRole('button', { name, exact: true }).click()
const field = (scope, name) => scope.getByLabel(name, { exact: true })
const modal = (page, name) => page.getByRole('dialog', { name, exact: true })
const route = (page, name) => page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name, exact: true }).click()
const command = (page, name, args) => page.evaluate(([name, args]) => window.__TAURI_INTERNALS__.invoke(name, args), [name, args])
async function screenshot(page, name) {
  if (!name.includes('backup')) await page.getByRole('main').evaluate((main) => { main.scrollTop = 0 })
  await page.screenshot({ path: path.join(screenshots, name + '.png'), animations: 'disabled' })
}

async function demoScreenshot(page, name) {
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Emulation.setDeviceMetricsOverride', {
      width: 1440, height: 1040, deviceScaleFactor: 1, mobile: false,
    })
    await page.evaluate(() => {
      const label = document.createElement('div')
      label.id = 'fictional-demo-label'
      label.textContent = '虚构演示 · FICTIONAL DATA'
      Object.assign(label.style, {
        position: 'fixed', top: '14px', left: '50%', transform: 'translateX(-50%)',
        zIndex: '9999', color: '#c9f3ff', background: '#112a3a', border: '1px solid #2d6687',
        borderRadius: '8px', padding: '6px 11px', font: '600 12px system-ui', pointerEvents: 'none',
      })
      document.body.append(label)
    })
    await screenshot(page, 'demo-' + name)
  } finally {
    await page.evaluate(() => document.getElementById('fictional-demo-label')?.remove())
    await session.send('Emulation.clearDeviceMetricsOverride')
    await session.detach()
  }
}
const execute = promisify(execFile)

const title = '云岬鸟类观测计划'
const noteTitle = '观测笔记 · 样线与记录方法'
const memoryTitle = '云岬观测记录偏好'
const goalTitle = '完成云岬第一季资料整理'
const interestTitle = '《沿着海岸画地图》'

async function fillDialog(page, open, name, fields, selects = {}, action = '保存') {
  await click(page, open)
  const dialog = modal(page, name)
  for (const [key, value] of Object.entries(fields)) await field(dialog, key).fill(value)
  for (const [key, value] of Object.entries(selects)) await field(dialog, key).selectOption(value)
  await click(dialog, action)
  await verify(dialog).not.toBeVisible()
}

async function seedBase(page) {
  await command(page, 'personal_write', { change: {
    kind: 'saveProfile', id: null, input: { displayName: '林岚（虚构）', bio: '示例人物关注海岸生态与可复查的观察记录。', items: [
      { id: null, section: 'education', label: '教育', value: '虚构的远杉学院 · 环境科学课程', sensitivity: 'ordinary' },
      { id: null, section: 'research', label: '科研方向', value: '海岸鸟类观测中的抽样与可重复性', sensitivity: 'ordinary' },
      { id: null, section: 'custom', label: '高敏感演示字段', value: 'FIXTURE-PRIVATE-EXCLUDED', sensitivity: 'high' },
    ] },
  } })
  const projectId = await command(page, 'personal_write', { change: {
    kind: 'saveProject', id: null, input: { title, category: 'research', status: 'active',
      summary: '虚构科研项目，用于演示如何组织非真实的观察记录。', startedOn: '2026-02-01',
      bodyMarkdown: '## 项目范围\n\n记录潮间带样线的观察和取样约定。', localPath: dataFiles,
      externalUrl: 'https://example.invalid/fictional-project' },
  } })
  const placeId = await command(page, 'personal_write', { change: {
    kind: 'savePlace', id: null, input: { city: '虚构的云岬样本地点', countryCode: 'GB', countryName: '英国（虚构行程）', latitude: 50, longitude: -2 },
  } })
  await command(page, 'personal_write', { change: {
    kind: 'saveVisit', id: null, placeId, input: { status: 'visited', dateStart: '2026-02', dateEnd: null, datePrecision: 'month', purpose: '虚构的生态观测行程', notes: null },
  } })
  await command(page, 'personal_write', { change: {
    kind: 'saveEvent', id: null, input: { title: '云岬观测样线试行', category: 'research', status: 'occurred',
      datePrecision: 'day', dateStart: '2026-02-03', dateEnd: null, description: '虚构时间线条目。', projectIds: [projectId], placeIds: [placeId] },
  } })
  const writeMemory = (title, content, category, status, sensitivity) => command(page, 'asset_write', { change: {
    kind: 'saveMemory', id: null, input: { title, content, category, status, sensitivity, source: '虚构验收数据', tags: [], projectId: null },
  } })
  await writeMemory('研究协作的交互偏好', '区分观察、解释和待核实的问题，标明推断所依据的资料。', 'ai_instructions', 'confirmed', 'ordinary')
  await writeMemory('高敏感演示条目', 'FIXTURE-HIGH-BODY-EXCLUDED', 'personal_background', 'confirmed', 'high')
  await writeMemory('归档演示条目', 'FIXTURE-ARCHIVED-EXCLUDED', 'other', 'archived', 'ordinary')
  return projectId
}

async function importFile(page, { filename, content }, expected) {
  await click(page, '导入记忆')
  const form = modal(page, '导入 AI 记忆')
  await field(form, '选择记忆文件').setInputFiles({ name: filename, mimeType: 'text/plain', buffer: Buffer.from(content) })
  await verify(field(form, '粘贴或检查原文')).not.toHaveValue('')
  await click(form, '生成导入预览')
  await verify(form.getByRole('heading', { name: '导入预览 · ' + expected + ' 条' })).toBeVisible()
  return form
}

async function chooseNativeFile(pid, destination) {
  const script = path.resolve('scripts/desktop-dialog-test.ps1')
  try {
    await execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', script,
      '-AppProcessId', String(pid), '-Selection', destination], { windowsHide: true, timeout: 16_000 })
  } catch (reason) {
    throw new Error(reason.stderr?.trim() || 'Windows file dialog test failed', { cause: reason })
  }
}

function verifyEmptyDatabase() {
  const personal = new DatabaseSync(path.join(data, 'personalos.db'), { readOnly: true })
  const market = new DatabaseSync(path.join(data, 'market-cache.db'), { readOnly: true })
  try {
    assert.equal(personal.prepare('PRAGMA user_version').get().user_version, 3)
    const tables = personal.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()
    assert.equal(tables.length, 19)
    for (const { name } of tables) {
      const identifier = `"${name.replaceAll('"', '""')}"`
      assert.equal(personal.prepare(`SELECT count(*) AS n FROM ${identifier}`).get().n, 0, name)
    }
    assert.equal(market.prepare('PRAGMA user_version').get().user_version, 2)
    assert.equal(market.prepare('SELECT count(*) AS n FROM market_instruments').get().n, 9)
    for (const table of ['market_quotes_cache', 'market_history']) {
      assert.equal(market.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0)
    }
  } finally {
    personal.close()
    market.close()
  }
}

let desktop
try {
  desktop = await openDesktop({ executable, data, webview: 'initial-webview', offlineMarket: true })
  let { page } = desktop
  verifyEmptyDatabase()
  const licenses = await page.evaluate(async () => (await fetch('/licenses/THIRD-PARTY-NOTICES.txt')).text())
  assert.match(licenses, /PersonalOS third-party license texts and upstream notices/)
  const goldProvider = async () => (await command(page, 'market_snapshot')).providers.find(({ id }) => id === 'gold-api')
  const setTestKey = async (key) => {
    // The initial background refresh can hold the market lock briefly.
    await expect(async () => { await command(page, 'market_set_key', { key }) }).toPass({ timeout: 12_000 })
  }
  assert.equal((await goldProvider()).keyConfigured, false)
  await setTestKey('fictional-isolated-test-key')
  assert.equal((await goldProvider()).keyConfigured, true)
  await setTestKey(null)
  assert.equal((await goldProvider()).keyConfigured, false)
  console.log('PASS first-run empty SQLite databases and isolated credential operations')
  const projectId = await seedBase(page)
  await route(page, 'AI Memory')
  await fillDialog(page, '新建记忆', '新建记忆', { 记忆标题: memoryTitle, 'Markdown 正文': '## 野外记录\n\n保留日期与来源，并区分实际观察和推断。\n\n- 每条记录附可追溯的样线编号。\n- 记录天气时保留原始单位。', 标签: '海岸，样线' }, {
    记忆分类: 'research', 确认状态: 'confirmed', 关联项目: projectId,
  })
  await verify(page.getByRole('heading', { name: memoryTitle })).toBeVisible()
  await fillDialog(page, '新建记忆', '新建记忆', { 记忆标题: '临时演示记忆', 'Markdown 正文': '临时核对。' })
  await fillDialog(page, '编辑记忆', '编辑记忆', { 记忆标题: '修改后的临时记忆' })
  await click(page,'删除记忆')
  await click(modal(page, '删除记忆'), '确认删除')
  await verify(page.getByRole('heading', { name: '修改后的临时记忆' })).toHaveCount(0)

  const markdownUpload = { filename: '观察总结.md', content: '# 样线测试口径\n\n初稿口径。\n\n# 记录标签偏好\n\n记录时写明来源。' }
  let form = await importFile(page, markdownUpload, 2)
  await field(form,'标题 2').fill('现场标签偏好')
  await click(form,'检查重复与冲突')
  await click(form,'确认写入')
  await verify(page.getByText('已导入 2 条记忆，跳过 0 条重复记录。')).toBeVisible()
  form = await importFile(page, { ...markdownUpload, content: markdownUpload.content.replace('记录标签偏好', '现场标签偏好') }, 2)
  await click(form,'检查重复与冲突')
  await verify(form.getByText('检测到重复，将跳过这条记忆。')).toHaveCount(2)
  await click(form,'确认写入')
  await verify(page.getByText('已导入 0 条记忆，跳过 2 条重复记录。')).toBeVisible()

  form = await importFile(page, { filename: '备用观察口径.txt', content: '原始 TXT：为样线保留观察编号。\n<em>按原文保留</em>' }, 1)
  await click(form,'检查重复与冲突')
  await click(form,'确认写入')
  await verify(page.getByText('已导入 1 条记忆，跳过 0 条重复记录。')).toBeVisible()

  const syntheticJson = JSON.stringify({ format: 'personalos-memory', version: 1, memories: [{
    id: 'fictional-cape-memory', title: '样线测试口径', content: '更新口径。保留原版作为历史。', category: 'other',
    source: '虚构的结构化导入', tags: ['样线'], sensitivity: 'ordinary',
  }] })
  form = await importFile(page, { filename: 'fixture.json', content: syntheticJson }, 1)
  await click(form,'检查重复与冲突')
  const conflict = field(form, '潜在冲突 1')
  await conflict.selectOption({ label: '替代「样线测试口径」 · 待确认' })
  await click(form,'确认写入')
  await verify(page.getByText('已导入 1 条记忆，跳过 0 条重复记录。')).toBeVisible()
  await field(page,'状态').selectOption('superseded')
  await verify(page.getByRole('heading', { name: '样线测试口径' })).toBeVisible()
  await field(page,'状态').selectOption('current')
  await field(page,'搜索记忆').fill('现场标签')
  await click(page,'批量管理')
  await click(page,'选择当前结果')
  await click(page,'归档')
  await verify(page.getByText('没有匹配的记忆')).toBeVisible()
  await click(page,'结束批量管理')
  await field(page,'搜索记忆').fill('')
  await page.getByRole('button', { name: new RegExp(memoryTitle) }).click()
  await screenshot(page, '01-ai-memory')
  await demoScreenshot(page, 'ai-memory')

  await route(page, 'Knowledge')
  const noteBody = '## 样线约定\n\n每条样线保持固定编号，遇到缺测时只记录缺测原因。\n\n### 复查步骤\n\n1. 核对时间与潮位字段。\n2. 逐条核对原始记录与摘要。\n'
  await field(page,'导入笔记文件').setInputFiles({ name: '采样笔记.md', mimeType: 'text/markdown', buffer: Buffer.from(noteBody) })
  let edit = modal(page, '新建笔记')
  await field(edit,'笔记标题').fill(noteTitle)
  await field(edit,'知识分类').selectOption('research')
  await field(edit,'关联项目').selectOption(projectId)
  await field(edit,'标签').fill('样线，方法')
  await click(edit,'预览')
  await verify(edit.getByRole('heading', { name: '样线约定' })).toBeVisible()
  await click(edit,'保存')
  await verify(page.getByRole('heading', { name: noteTitle })).toBeVisible()
  const note = (await command(page,'asset_read',{ request: { kind: 'notes' } })).data[0]
  const appendix = path.join(dataFiles, 'fictional-observation.txt')
  await writeFile(appendix, 'Fictional attachment. No real personal data.\n', 'utf8')
  await click(page,'添加附件')
  await chooseNativeFile(desktop.pid, appendix)
  await verify(page.getByText('fictional-observation.txt', { exact: true })).toBeVisible()
  await screenshot(page, '02-knowledge')
  await demoScreenshot(page, 'knowledge')
  const noteFile = path.join(dataFiles,'personalos_note.md')
  await click(page,'导出笔记')
  await chooseNativeFile(desktop.pid, noteFile)
  await verify(page.getByText('Markdown 笔记已保存。')).toBeVisible()
  assert.equal(await readFile(noteFile, 'utf8'), noteBody)

  await route(page, 'Goals')
  await click(page,'新建目标')
  edit = modal(page,'新建目标')
  await field(edit,'目标标题').fill(goalTitle)
  await field(edit,'目标分类').selectOption('research')
  await field(edit,'目标状态').selectOption('active')
  await field(edit,'开始日期').fill('2026-02-01')
  await field(edit,'截止日期').fill('2027-03-01')
  await field(edit,'关联项目').selectOption(projectId)
  await field(edit,'目标描述').fill('把虚构的观测数据及记录说明整理为可复查的资料包。')
  await click(edit,'新增里程碑')
  await field(edit,'里程碑名称 1').fill('核对样线记录')
  await field(edit,'里程碑截止日期 1').fill('2026-05-30')
  await field(edit,'已完成里程碑 1').check()
  await click(edit,'新增里程碑')
  await field(edit,'里程碑名称 2').fill('完成说明文档')
  await click(edit,'保存')
  await verify(page.getByRole('progressbar', { name: '目标进度' })).toHaveAttribute('value','50')
  await screenshot(page,'03-goals')
  await demoScreenshot(page, 'goals')

  await route(page, 'Interests')
  await fillDialog(page,'新建兴趣','新建兴趣',{
    兴趣名称: interestTitle, 兴趣分类: '手工制图', 个人评价: '喜欢通过绘制剖面理解海岸地貌。', 备注: '此书名和个人评价均为虚构演示。', 标签: '制图，海岸', 记录日期: '2026-03-12',
  })
  await field(page,'搜索兴趣').fill('绘制剖面')
  await verify(page.getByRole('heading',{ name: interestTitle })).toBeVisible()
  await screenshot(page,'04-interests')

  await route(page, 'Overview')
  await verify(page.locator('[data-earth-status]')).toHaveAttribute('data-earth-status', 'ready')
  const pauseGlobe = page.getByRole('button', { name: '暂停自转', exact: true })
  if (await pauseGlobe.isVisible()) await pauseGlobe.click()
  await click(page, '恢复默认视角')
  await demoScreenshot(page, 'overview')

  await page.keyboard.press('Control+k')
  await field(page,'搜索页面').fill('样线与记录方法')
  await modal(page,'快速跳转').getByRole('button', { name: /样线与记录方法/ }).click()
  await verify(page.getByRole('heading',{ name: noteTitle })).toBeVisible()
  await route(page,'Projects')
  await click(page,title)
  await fillDialog(page,'添加关联文件','添加关联文件',{ 文件名称: '虚构观测附件引用', 本地文件绝对路径: appendix })
  await verify(page.getByText('虚构观测附件引用', { exact: true })).toBeVisible()
  await verify(page.getByRole('link',{ name: noteTitle })).toBeVisible()
  await page.getByRole('link',{ name: '导出项目 AI 上下文' }).click()
  await verify(field(page,'上下文预览内容')).toHaveValue(/Project Context.*云岬鸟类观测计划/s)
  await verify(field(page,'上下文预览内容')).toHaveValue(/观测笔记 · 样线与记录方法/)
  await route(page, 'AI Context')
  await field(page,noteTitle).check()
  await click(page,'生成导出预览')
  const preview = field(page,'上下文预览内容')
  await verify(preview).toHaveValue(/General Context/s)
  const markdown = await preview.inputValue()
  for (const expected of [title,noteTitle,memoryTitle,goalTitle,interestTitle,'教育经历','科研方向','虚构的云岬样本地点','研究协作的交互偏好']) assert.ok(markdown.includes(expected),expected)
  for (const excluded of ['FIXTURE-PRIVATE-EXCLUDED','FIXTURE-HIGH-BODY-EXCLUDED','FIXTURE-ARCHIVED-EXCLUDED','初稿口径。',dataFiles]) assert.ok(!markdown.includes(excluded),excluded)
  await screenshot(page,'06-ai-context')
  const markdownPath = path.join(dataFiles,'AI_CONTEXT.md')
  await click(page,'保存当前格式')
  await chooseNativeFile(desktop.pid,markdownPath)
  await verify(page.getByText('上下文已保存至选定位置。')).toBeVisible()
  assert.equal(await readFile(markdownPath,'utf8'),markdown)
  await click(page,'personalos_context.json')
  const json = await preview.inputValue()
  assert.equal(JSON.parse(json).format,'personalos-context')
  const jsonPath = path.join(dataFiles,'personalos_context.json')
  await click(page,'保存当前格式')
  await chooseNativeFile(desktop.pid,jsonPath)
  await verify(page.getByText('上下文已保存至选定位置。')).toBeVisible()
  assert.equal(await readFile(jsonPath,'utf8'),json)
  await writeFile(path.join(evidence,'AI_CONTEXT.md'),markdown,'utf8')
  await writeFile(path.join(evidence,'personalos_context.json'),json,'utf8')
  console.log('PASS native memory CRUD / batch archive, Markdown/TXT/JSON preview and deduplication, replacement, knowledge and project links, attachment/file dialogs, deterministic context saves')

  await route(page,'Overview')
  await verify(page.getByText(goalTitle, { exact: true })).toBeVisible()
  await verify(page.getByRole('complementary',{ name: '全球信息' }).getByRole('heading',{ name: 'World Clock' })).toBeVisible()
  await verify(page.getByRole('complementary',{ name: '全球信息' }).getByRole('heading',{ name: 'Market Watch' })).toBeVisible()
  await verify(page.locator('[data-earth-status]')).toHaveAttribute('data-earth-status','ready')
  await route(page,'Settings')
  await field(page,'全局显示比例').selectOption('110')
  await verify(field(page,'全局显示比例')).toHaveValue('110')
  const backup = page.getByRole('region',{ name: '备份与恢复' })
  await click(backup,'创建备份')
  await verify(backup.getByText('手动备份',{ exact: true })).toBeVisible()
  const files = await readdir(path.join(data,'backups'))
  assert.equal(files.length,1)
  await field(page,'全局显示比例').selectOption('100')
  await verify(field(page,'全局显示比例')).toHaveValue('100')
  await backup.evaluate((element) => element.scrollIntoView({ block: 'start' }))
  await screenshot(page,'05-backup')
  const fullExport = path.join(dataFiles,'personalos-data.zip')
  await click(backup,'导出完整个人数据')
  await chooseNativeFile(desktop.pid,fullExport)
  await verify(backup.getByText('完整个人数据 ZIP 已保存。')).toBeVisible()
  assert.equal((await readFile(fullExport)).subarray(0,4).toString('hex'),'504b0304')
  await click(backup,'校验本地备份')
  await chooseNativeFile(desktop.pid,fullExport)
  const filePreview = modal(page,'备份校验与恢复预览')
  await verify(filePreview.getByText('personalos-data.zip', { exact: true })).toBeVisible()
  await click(filePreview,'取消')
  await verify(filePreview).not.toBeVisible()

  await field(page,'全局显示比例').selectOption('125')
  await verify(field(page,'全局显示比例')).toHaveValue('125')
  await route(page,'Knowledge')
  await click(page,'删除笔记')
  await click(modal(page,'删除笔记'),'确认删除')
  await verify(page.getByText('暂无知识笔记',{ exact: true })).toBeVisible()
  await route(page,'Settings')
  await verify(field(page,'全局显示比例')).toHaveValue('125')
  await field(page,'全局显示比例').selectOption('100')
  await verify(field(page,'全局显示比例')).toHaveValue('100')
  await click(backup,'校验并预览')
  const restore = modal(page,'备份校验与恢复预览')
  await verify(restore.getByText('数据库完整性、外键、附件以及 SHA-256 校验通过。')).toBeVisible()
  await screenshot(page,'07-backup-verify')
  await click(restore,'确认恢复')
  await verify(backup.getByText(/恢复完成/)).toBeVisible()
  await verify(field(page,'全局显示比例')).toHaveValue('110')
  await verify(backup.getByText('恢复前保护备份',{ exact: true })).toBeVisible()
  await route(page,'Knowledge')
  await verify(page.getByRole('heading',{ name: noteTitle })).toBeVisible()
  await verify(page.getByText('fictional-observation.txt',{ exact: true })).toBeVisible()
  assert.deepEqual(desktop.errors,[])
  assert.deepEqual(desktop.external,[])
  await desktop.close(true)

  desktop = await openDesktop({ executable, data, webview: 'restart-webview', offlineMarket: true })
  page = desktop.page
  await verify(page.getByText(goalTitle, { exact: true })).toBeVisible()
  await route(page,'Settings')
  await verify(field(page,'全局显示比例')).toHaveValue('110')
  const current = new DatabaseSync(path.join(data,'personalos.db'), { readOnly: true })
  const integrity = current.prepare('PRAGMA integrity_check').get().integrity_check
  const foreignKeyIssues = current.prepare('PRAGMA foreign_key_check').all()
  const version = current.prepare('PRAGMA user_version').get().user_version
  const attachment = current.prepare('SELECT content FROM note_attachments WHERE note_id=?').get(note.id).content
  assert.equal(Buffer.from(attachment).toString('utf8'),await readFile(appendix,'utf8'))
  assert.equal(integrity,'ok')
  assert.deepEqual(foreignKeyIssues,[])
  assert.equal(version,3)
  assert.equal(current.prepare('SELECT count(*) AS n FROM interests').get().n,1)
  assert.equal(current.prepare("SELECT count(*) AS n FROM memories WHERE status='superseded'").get().n,1)
  current.close()
  assert.deepEqual(desktop.errors,[])
  assert.deepEqual(desktop.external,[])
  await writeFile(path.join(evidence,'native-verification.json'), JSON.stringify({
    mode: 'isolated-fictional-fixtures', integrity, foreignKeyIssues: 0, version,
    executableSha256: createHash('sha256').update(await readFile(executable)).digest('hex'),
    originalBackup: files[0], verifiedAndRestored: true, protectedBeforeRestore: true, attachmentByteMatchAfterRestart: true,
    scaleAfterRestoreAndRestart: 110, reached: ['AI Memory', 'Knowledge', 'Goals', 'Interests', 'AI Context', 'Settings Backup'],
    windowsFileDialogs: ['add attachment', 'save note', 'save Markdown context', 'save JSON context', 'export full data ZIP', 'open ZIP for verification'],
  },null,2) + '\n','utf8')
  console.log('PASS native ZIP create, preview, protected restore, attachment bytes and scale persist after a fresh WebView restart. Isolated data:',data)
} catch (error) {
  await desktop?.page.screenshot({ path: path.join(screenshots,'native-failure.png') }).catch(() => undefined)
  if (desktop?.errors.length) console.error(desktop.errors)
  throw error
} finally {
  await desktop?.close()
}

