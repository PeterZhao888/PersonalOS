import { Archive, CheckCircle2, Clock3, Download, FolderOpen, HardDrive, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { RecordEditor } from '../../components/RecordEditor'
import { backupRequest, type BackupOverview, type BackupPreview } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData } from '../../lib/personal-data'
import { byteLabel, dateLabel, Feedback, useAction } from './shared'

const counts: Record<string, string> = { goals: '目标', interests: '兴趣', knowledge: '知识笔记', memories: '记忆', projects: '项目', visits: '访问记录' }

export function BackupPanel() {
  const [overview, setOverview] = useState<BackupOverview>()
  const [preview, setPreview] = useState<BackupPreview>()
  const { refresh } = usePersonalData()
  const action = useAction()
  const { run, busy } = action

  useEffect(() => {
    if (!inDesktop) return
    let active = true
    void run(async () => {
      const response = await backupRequest({ kind: 'overview' })
      if (active) setOverview(response)
    })
    return () => { active = false }
  }, [run])

  const refreshHistory = async () => setOverview(await backupRequest({ kind: 'overview' }))
  const close = () => {
    setPreview(undefined)
    void run(async () => { await backupRequest({ kind: 'cancelPreview' }) })
  }

  return <section id="backup-panel" className="panel standalone-panel backup-panel" aria-label="备份与恢复">
    <PanelTitle icon={Archive} title="备份与恢复" />
    <div className="backup-body">
      <div className="asset-helper"><ShieldCheck size={18} /><p>ZIP 保存个人数据库及托管附件，并用 SHA-256 校验。普通 ZIP 未加密。行情缓存和 Windows 凭据存储位于独立位置。</p></div>
      <Feedback {...action} />
      <div className="setting-row backup-setting">
        <FolderOpen size={18} aria-hidden="true" />
        <span><strong>备份目录</strong><small className="wrap-anywhere">{overview?.directory ?? (inDesktop ? '正在读取本地目录…' : '在 Windows 桌面版选择目录')}</small></span>
        {inDesktop && <div className="record-actions">
          <button className="record-button" disabled={busy} onClick={() => void run(async () => {
            setOverview(await backupRequest({ kind: 'chooseDirectory' }))
          })}>选择目录</button>
          {overview?.directory !== overview?.defaultDirectory && <button className="record-button" disabled={busy} onClick={() => void run(async () => {
            setOverview(await backupRequest({ kind: 'resetDirectory' }))
          })}>使用默认目录</button>}
        </div>}
      </div>
      <label className="setting-row backup-setting"><Clock3 size={18} aria-hidden="true" /><span>
        <strong>每日自动备份</strong><small>应用运行期间，每个本地自然日生成一份备份。{overview?.lastDaily && ' 最近成功 ' + overview.lastDaily}</small>
      </span><input type="checkbox" className="setting-switch" checked={overview?.daily ?? false} disabled={!overview || busy} onChange={(event) => {
        const enabled = event.target.checked
        void run(async () => { setOverview(await backupRequest({ kind: 'daily', enabled })) })
      }} /></label>
      {overview?.dailyError && <p className="form-error" role="alert">最近的自动备份失败。请检查备份目录与磁盘空间。</p>}
      {inDesktop && <div className="record-actions backup-actions">
        <button className="record-button record-primary" disabled={busy} onClick={() => void run(async () => {
          const path = await backupRequest({ kind: 'create' })
          await refreshHistory()
          return '备份已创建。' + (path ? ' ' + path : '')
        })}><HardDrive size={16} />创建备份</button>
        <button className="record-button" disabled={busy} onClick={() => void run(async () => {
          const response = await backupRequest({ kind: 'previewFile' })
          if (response) setPreview(response)
        })}><FolderOpen size={16} />校验本地备份</button>
        <button className="record-button" disabled={busy} onClick={() => void run(async () => {
          if (await backupRequest({ kind: 'exportData' })) return '完整个人数据 ZIP 已保存。'
        })}><Download size={16} />导出完整个人数据</button>
      </div>}
      <div className="asset-related backup-history">
        <div className="form-section-heading"><h3>备份历史</h3>{inDesktop && <button className="record-button" disabled={busy}
          onClick={() => void run(refreshHistory)}>刷新</button>}</div>
        {overview?.history.length ? <ul className="asset-related-list">{overview.history.map((item) => <li key={item.folderId + item.name}>
          <div><strong>{item.name.includes('-protection-') ? '恢复前保护备份' : item.name.includes('-daily-') ? '每日自动备份' : '手动备份'}</strong>
            <small>{dateLabel(item.createdAt)} · {byteLabel(item.bytes)}</small><small className="wrap-anywhere" title={item.directory}>{item.name}</small></div>
          <button className="record-button" disabled={busy} onClick={() => void run(async () => {
            const response = await backupRequest({ kind: 'previewHistory', name: item.name, folderId: item.folderId })
            if (response) setPreview(response)
          })}>校验并预览</button>
        </li>)}</ul> : <EmptyState icon={Archive} title="暂无备份" detail="创建第一份快照后可在这里查看、校验和恢复。" />}
      </div>
    </div>
    {preview && <RecordEditor title="备份校验与恢复预览" action="确认恢复" danger close={close} save={async () => {
      const path = await backupRequest({ kind: 'restore', token: preview.token })
      setPreview(undefined)
      refresh(true)
      void run(async () => {
        await refreshHistory()
        return '恢复完成。恢复前数据已保存至 ' + path
      })
    }}>
      <div className="field-wide asset-helper"><CheckCircle2 size={17} /><span>数据库完整性、外键、附件以及 SHA-256 校验通过。</span></div>
      <dl className="field-wide asset-meta">
        <div><dt>备份文件</dt><dd>{preview.name}</dd></div>
        <div><dt>备份时间</dt><dd>{dateLabel(preview.manifest.createdAt)}</dd></div>
        <div><dt>大小</dt><dd>{byteLabel(preview.bytes)}</dd></div>
        <div><dt>应用版本</dt><dd>{preview.manifest.appVersion}</dd></div>
        <div><dt>Schema</dt><dd>{preview.manifest.schemaVersion}</dd></div>
        {Object.entries(preview.counts).map(([key, count]) => <div key={key}><dt>{counts[key] ?? key}</dt><dd>{count}</dd></div>)}
        <div><dt>托管附件</dt><dd>{Object.keys(preview.manifest.files).length - 1}</dd></div>
      </dl>
      <details className="field-wide backup-checksums"><summary>查看文件校验值</summary>
        <ul>{Object.entries(preview.manifest.files).map(([name, item]) => <li key={name}><strong>{name}</strong><code>{item.sha256}</code></li>)}</ul>
      </details>
      <p className="confirmation-copy field-wide">恢复会用此备份替换当前个人数据。应用会先自动创建一份保护备份。</p>
    </RecordEditor>}
  </section>
}

