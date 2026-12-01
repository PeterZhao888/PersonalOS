import { invoke } from '@tauri-apps/api/core'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { inDesktop } from '../../lib/desktop'
import instruments from './instruments.json'

export { instruments }
export type Instrument = typeof instruments[number]
export type QuoteStatus = 'Live' | 'Delayed' | 'Closed' | 'Stale' | 'Unavailable'
export type Quote = {
  instrumentId: string; status: QuoteStatus; price: number | null; source: string | null;
  quoteTimestamp: string | null; fetchedAt: string | null; changeValue: number | null; changePercent: number | null;
  sparkline: number[]; issue: string | null; historyRevision: number
}
export type Preferences = {
  enabled: boolean; refreshMinutes: number; riseIsGreen: boolean;
  instruments: { id: string; enabled: boolean }[]
}
type Provider = { id: string; name: string; status: string; lastSuccessAt: string | null; keyConfigured: boolean }
type Snapshot = { preferences: Preferences; quotes: Quote[]; providers: Provider[] }
export type Range = '1D' | '1W' | '1M' | '3M' | '1Y'
export type Point = { time: string; price: number }
export type History = { ranges: Range[]; points: Point[]; interval: 'hour' | 'day'; issue: string | null }

const initial: Snapshot = {
  preferences: { enabled: true, refreshMinutes: 5, riseIsGreen: true,
    instruments: instruments.map(({ id }) => ({ id, enabled: true })) },
  quotes: [],
  providers: [],
}

const messages: Record<string, string> = {
  network: '网络不可达或请求超时',
  server: '数据源暂时不可用',
  quota: '达到数据源限额，等待重试',
  credentials: '历史数据密钥无效或权限不足',
  credential_storage: '暂时无法访问 Windows 凭据管理器',
  invalid_key: '请输入有效的 API Key',
  access: '数据源拒绝访问',
  format: '返回数据格式异常',
  no_data: '数据源暂未返回有效数据',
  unlicensed: '暂无可用的授权数据源',
  history_key_required: '设置 Gold API Key 后可获取历史日均价',
  disabled: '行情已关闭',
  pending: '等待首次获取',
  ok: '连接正常',
  market_busy: '正在刷新行情，请稍后再试',
  market_storage: '暂时无法读取本地行情缓存',
}

export function marketMessage(code: unknown) {
  return typeof code === 'string' && messages[code] ? messages[code] : '行情暂时不可用'
}

export function readHistory(id: string, range: Range) {
  return invoke<History>('market_history', { id, range })
}

type MarketContextValue = {
  snapshot: Snapshot; ready: boolean; refreshing: boolean; error: string;
  refresh: (manual?: boolean) => Promise<void>;
  update: (preferences: Preferences) => Promise<void>;
  saveKey: (key: string | null) => Promise<void>;
  clear: () => Promise<void>;
}
const MarketContext = createContext<MarketContextValue | null>(null)

export function MarketProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState(initial)
  const [ready, setReady] = useState(!inDesktop)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const settingsRevision = useRef(0)

  const refresh = useCallback(async (manual = false) => {
    if (!inDesktop || inFlight.current) return
    const revision = settingsRevision.current
    inFlight.current = true
    setRefreshing(true)
    try {
      const result = await invoke<Snapshot>('market_refresh', { manual })
      if (settingsRevision.current === revision) setSnapshot(result)
      setReady(true)
      setError('')
    } catch (error) {
      setError(marketMessage(error))
    } finally {
      inFlight.current = false
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (!inDesktop) return
    let cancelled = false
    void invoke<Snapshot>('market_snapshot').then((result) => {
      if (!cancelled && settingsRevision.current === 0 && !inFlight.current) setSnapshot(result)
    }).catch((error: unknown) => {
      if (!cancelled) setError(marketMessage(error))
    }).finally(() => {
      if (!cancelled) { setReady(true); void refresh() }
    })
    const tick = () => { void refresh() }
    const timer = window.setInterval(tick, 30000)
    window.addEventListener('focus', tick)
    window.addEventListener('online', tick)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
      window.removeEventListener('online', tick)
    }
  }, [refresh])

  const mutate = async (command: string, args?: Record<string, unknown>) => {
    const result = await invoke<Snapshot>(command, args)
    settingsRevision.current += 1
    setSnapshot(result)
    setError('')
  }

  return <MarketContext.Provider value={{ snapshot, ready, refreshing, error, refresh,
    update: (preferences) => mutate('market_preferences', { preferences }),
    saveKey: (key) => mutate('market_set_key', { key }),
    clear: () => mutate('market_clear'),
  }}>{children}</MarketContext.Provider>
}

export function useMarket() {
  const value = useContext(MarketContext)
  if (!value) throw new Error('Market provider is required')
  return value
}

export function formatPrice(value: number | null | undefined, digits: number) {
  return value == null ? '—' : value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatChange(value: number | null | undefined, digits = 2, suffix = '') {
  if (value == null) return '—'
  const rounded = Number(value.toFixed(digits))
  return (rounded > 0 ? '+' : '') + formatPrice(rounded, digits) + suffix
}

const localDateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23' })

export function timestamp(value?: string | null) {
  if (!value) return '—'
  return value.length === 10 ? value : localDateTime.format(new Date(value))
}
