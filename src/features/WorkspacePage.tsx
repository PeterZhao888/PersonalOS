import { Database, HardDrive, LockKeyhole, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PanelTitle } from '../components/Panel'
import { inDesktop, type Workspace } from '../lib/desktop'
import { displayScales, errorText, setDisplayScale, type DisplayScale } from '../lib/personal'
import { usePersonalData, usePersonalResource } from '../lib/personal-data'
import { BackupPanel } from './assets/BackupPanel'
import { MarketSettings } from './world/MarketSettings'

export function Settings({ animation, updateAnimation, workspace, failed }: {
  animation: boolean; updateAnimation: (enabled: boolean) => void; workspace: Workspace | null; failed: boolean
}) {
  const { revision, refresh } = usePersonalData()
  const scale = usePersonalResource('displayScale', revision)
  useEffect(() => {
    const scrollToBackup = () => {
      if (window.location.hash === '#settings/backup') {
        document.getElementById('backup-panel')?.scrollIntoView({ block: 'start' })
      }
    }
    scrollToBackup()
    window.addEventListener('hashchange', scrollToBackup)
    return () => window.removeEventListener('hashchange', scrollToBackup)
  }, [])
  const [saving, setSaving] = useState(false)
  const [scaleError, setScaleError] = useState('')
  return <div className="page-frame settings-page">
    <header className="page-heading">
      <span className="page-kicker">SETTINGS</span><h1>设置</h1><p>调整界面动效，查看本地存储与隐私信息。</p>
    </header>
    <section className="panel standalone-panel">
      <PanelTitle icon={Sparkles} title="外观与动效" />
      <label className="setting-row"><span><strong>全局显示比例</strong><small>{inDesktop ? '随应用重启保留，并应用到所有页面。' : '在 Windows 桌面端调整和保存。'}</small></span>
        <select className="scale-select" aria-label="全局显示比例" value={scale.data ?? 100}
          disabled={!inDesktop || scale.loading || !!scale.error || saving} onChange={async (event) => {
            const percent = Number(event.target.value) as DisplayScale
            setSaving(true)
            setScaleError('')
            try { await setDisplayScale(percent); refresh() }
            catch (error) { setScaleError(errorText(error)) }
            finally { setSaving(false) }
          }}>
          {displayScales.map((percent) => <option key={percent} value={percent}>{percent}%</option>)}
        </select>
      </label>
      {(scaleError || scale.error) && <p className="form-error setting-error" role="alert">{scaleError || scale.error}</p>}
      <label className="setting-row"><span><strong>地球自动旋转与界面过渡</strong><small>界面同时遵循系统的减少动态效果设置。</small></span>
        <input type="checkbox" className="setting-switch" checked={animation} onChange={(event) => updateAnimation(event.target.checked)} />
      </label>
    </section>
    <section className="panel standalone-panel">
      <PanelTitle icon={Database} title="本地存储" />
      <div className="setting-row"><HardDrive size={18} aria-hidden="true" /><span><strong>数据目录</strong>
        <small className="wrap-anywhere">{workspace?.dataDirectory ?? (failed ? '暂时无法读取数据目录' : inDesktop ? '正在读取…' : '桌面端启动后可查看')}</small></span></div>
      <div className="setting-row"><LockKeyhole size={18} aria-hidden="true" /><span><strong>数据与隐私</strong>
        <small>个人数据库与行情缓存分别存储。当前应用在本机运行，数据库使用 Windows 账户权限保护。</small></span></div>
    </section>
    <BackupPanel />
    <MarketSettings />
  </div>
}
