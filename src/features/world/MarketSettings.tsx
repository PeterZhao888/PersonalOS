import { Activity, ArrowDown, ArrowUp } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { PanelTitle } from '../../components/Panel'
import { inDesktop } from '../../lib/desktop'
import { instruments, marketMessage, timestamp, useMarket } from './market-data'

const minutes = [5, 10, 15, 20, 30, 45, 60]

export function MarketSettings() {
  const { snapshot, update, ready, refresh, refreshing, saveKey, clear, error } = useMarket()
  const { preferences, providers } = snapshot
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [failure, setFailure] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const disabled = !inDesktop || !ready || saving

  const apply = async (action: () => Promise<void>, success: string) => {
    setSaving(true)
    setFailure('')
    setMessage('')
    try { await action(); setMessage(success) }
    catch (error) { setFailure(marketMessage(error)) }
    finally { setSaving(false) }
  }

  const move = (index: number, direction: -1 | 1) => {
    const order = [...preferences.instruments]
    const other = index + direction
    if (other < 0 || other >= order.length) return
    const selected = order[index]
    order[index] = order[other]
    order[other] = selected
    void apply(() => update({ ...preferences, instruments: order }), '品种顺序已保存')
  }

  const submitKey = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const key = String(new FormData(form).get('gold-key') ?? '').trim()
    form.reset()
    void apply(() => saveKey(key), '密钥已保存')
  }

  const gold = providers.find(({ id }) => id === 'gold-api')
  return <section className="panel standalone-panel market-settings" aria-label="Market Data">
    <PanelTitle icon={Activity} title="Market Data · 行情数据" />
    {!inDesktop && <p className="market-caption">在 Windows 桌面端管理行情数据。</p>}
    <label className="setting-row"><span><strong>启用行情</strong><small>控制 Overview 和 World 的行情显示与自动刷新。</small></span>
      <input className="setting-switch" type="checkbox" checked={preferences.enabled} disabled={disabled}
        onChange={(event) => { const enabled = event.target.checked; void apply(() => update({ ...preferences, enabled }), '行情设置已保存') }} />
    </label>
    <label className="setting-row"><span><strong>刷新间隔</strong><small>应用在后台时放慢刷新。各数据源的请求间隔和配额优先。</small></span>
      <select className="scale-select" value={preferences.refreshMinutes} disabled={disabled || !preferences.enabled}
        onChange={(event) => { const refreshMinutes = Number(event.target.value); void apply(() => update({ ...preferences, refreshMinutes }), '刷新间隔已保存') }}>
        {minutes.map((value) => <option key={value} value={value}>{value} 分钟</option>)}
      </select>
    </label>
    <label className="setting-row"><span><strong>涨跌配色</strong><small>涨跌方向同时以数值正负号表示。</small></span>
      <select className="scale-select" value={preferences.riseIsGreen ? 'green' : 'red'} disabled={disabled}
        onChange={(event) => { const riseIsGreen = event.target.value === 'green'; void apply(() => update({ ...preferences, riseIsGreen }), '配色已保存') }}>
        <option value="green">绿涨红跌</option><option value="red">红涨绿跌</option>
      </select>
    </label>
    <div className="market-setting-section">
      <h3>数据提供商</h3>
      <ul className="market-provider-list">
        {providers.map((provider) => <li key={provider.id}>
          <span>{provider.name}</span>
          <span>{marketMessage(provider.status)}{provider.lastSuccessAt && <small>最近成功 {timestamp(provider.lastSuccessAt)}</small>}</span>
        </li>)}
      </ul>
      <form className="market-key-form" onSubmit={submitKey} autoComplete="off">
        <label htmlFor="gold-api-key">Gold API Key <small>{gold?.keyConfigured ? '已配置' : '历史行情可选'}</small></label>
        <div>
          <input className="scale-select" id="gold-api-key" name="gold-key" type="password" required minLength={8} maxLength={256}
            autoComplete="new-password" disabled={disabled} spellCheck={false} />
          <button className="market-control" disabled={disabled} type="submit">保存密钥</button>
          {gold?.keyConfigured && <button className="market-control" disabled={disabled} type="button"
            onClick={() => void apply(() => saveKey(null), '密钥已移除')}>移除</button>}
        </div>
        <small>从 gold-api.com 的免费账户申请。用于黄金和白银的历史日均价。</small>
      </form>
    </div>
    <div className="market-setting-section">
      <h3>显示与排序</h3>
      <ul className="market-preference-list">
        {preferences.instruments.map((item, index) => {
          const instrument = instruments.find(({ id }) => id === item.id)
          if (!instrument) return null
          return <li key={item.id}>
            <label><input type="checkbox" checked={item.enabled} disabled={disabled} onChange={(event) => {
              const enabled = event.target.checked
              const next = preferences.instruments.map((selection) => selection.id === item.id ? { ...selection, enabled } : selection)
              void apply(() => update({ ...preferences, instruments: next }), '显示设置已保存')
            }} /><span>{instrument.name} <small>{instrument.symbol}</small></span></label>
            <button type="button" className="icon-button" aria-label={`上移${instrument.name}`} disabled={disabled || index === 0}
              onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
            <button type="button" className="icon-button" aria-label={`下移${instrument.name}`} disabled={disabled || index === preferences.instruments.length - 1}
              onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
          </li>
        })}
      </ul>
    </div>
    <div className="market-setting-actions">
      <button className="market-control" disabled={disabled || refreshing || !preferences.enabled}
        onClick={() => void refresh(true)}>{refreshing ? '刷新中…' : '手动刷新'}</button>
      <button className="market-control" disabled={disabled} onClick={() => {
        if (!confirmClear) { setConfirmClear(true); return }
        setConfirmClear(false)
        void apply(clear, '报价和历史缓存已清理')
      }}>{confirmClear ? '确认清理行情缓存' : '清理行情缓存'}</button>
      {confirmClear && <button className="text-link" onClick={() => setConfirmClear(false)}>取消</button>}
    </div>
    {(failure || error) && <p className="form-error setting-error" role="alert">{failure || error}</p>}
    {message && <p className="market-caption" role="status">{message}</p>}
  </section>
}
