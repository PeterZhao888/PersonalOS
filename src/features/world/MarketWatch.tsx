import { Activity, ChevronRight } from 'lucide-react'
import { PanelTitle } from '../../components/Panel'
import { inDesktop } from '../../lib/desktop'
import { formatChange, formatPrice, instruments, marketMessage, timestamp, useMarket, type Instrument, type Quote, type QuoteStatus } from './market-data'

const instrumentById = new Map(instruments.map((instrument) => [instrument.id, instrument]))

export function MarketStatus({ status = 'Unavailable', issue }: { status?: QuoteStatus; issue?: string | null }) {
  return <span className="quote-status" data-status={status} title={issue ? marketMessage(issue) : undefined}>
    <span aria-hidden="true" />{status}
  </span>
}

export function MarketMove({ quote, instrument, expanded }: { quote?: Quote; instrument: Instrument; expanded?: boolean }) {
  const value = quote?.changeValue ?? null
  return <span className="market-move mono" data-direction={value === null || value === 0 ? 'flat' : value > 0 ? 'up' : 'down'}
    title={instrument.change}>
    {formatChange(quote?.changePercent, 2, '%')}
    {expanded && <small>{formatChange(value, instrument.decimals)}</small>}
  </span>
}

function Sparkline({ prices }: { prices: number[] }) {
  if (prices.length < 2) return <span className="market-spark-empty" aria-hidden="true">—</span>
  const min = Math.min(...prices)
  const span = Math.max(...prices) - min
  const coordinates = prices.map((price, i) => [
    2 + 60 * i / (prices.length - 1), span === 0 ? 12 : 21 - 18 * (price - min) / span,
  ].map((n) => n.toFixed(1)).join(',')).join(' ')
  return <svg viewBox="0 0 64 24" className="market-spark" aria-hidden="true"
    data-direction={prices.at(-1)! > prices[0] ? 'up' : prices.at(-1)! < prices[0] ? 'down' : 'flat'}>
    <polyline points={coordinates} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function MarketWatch({ expanded = false }: { expanded?: boolean }) {
  const { snapshot, ready, error, refresh, refreshing } = useMarket()
  const { preferences, quotes } = snapshot
  const byId = new Map(quotes.map((quote) => [quote.instrumentId, quote]))
  const visible = preferences.instruments.filter((item) => item.enabled)
    .flatMap(({ id }) => { const instrument = instrumentById.get(id); return instrument ? [instrument] : [] })
  const notice = error || (!inDesktop ? '浏览器预览 · 桌面端提供行情' : !ready ? '正在读取行情缓存…' :
    !preferences.enabled ? '行情已关闭' : !visible.length ? '未选择显示品种' : '')

  return <section className={`panel market-panel ${expanded ? 'market-expanded' : 'market-compact'}`} aria-label="Market Watch"
    data-rise-green={preferences.riseIsGreen}>
    <PanelTitle icon={Activity} title={expanded ? '市场行情' : 'Market Watch'} action={expanded ? undefined : { page: 'world', label: '查看全部' }}>
      {expanded && inDesktop && <button type="button" className="market-control" disabled={!ready || !preferences.enabled || refreshing}
        onClick={() => void refresh(true)}>{refreshing ? '刷新中…' : '刷新'}</button>}
    </PanelTitle>
    {notice && <p className="market-caption" role="status">{notice}</p>}
    {ready && preferences.enabled && visible.length > 0 && <>
      {expanded && <div className="market-columns" aria-hidden="true">
        <span>品种</span><span>最新价</span><span>涨跌幅 / 涨跌额</span><span>近期走势</span><span>状态</span>
      </div>}
      <ul className="market-list">
        {visible.map((instrument) => {
          const quote = byId.get(instrument.id)
          return <li key={instrument.id}>
            <a className="market-item" href={`#world/${instrument.id}`} aria-label={`查看${instrument.name} ${instrument.symbol}详情`}>
              <span className="market-symbol">
                <strong>{expanded ? instrument.name : instrument.symbol}</strong>
                <small>{expanded ? `${instrument.symbol} · ${instrument.category}` : instrument.name}</small>
                {expanded && <small className="market-source" title={quote?.source ?? instrument.source}>{quote?.source ?? instrument.source}</small>}
              </span>
              <span className="mono market-number">{formatPrice(quote?.price, instrument.decimals)}
                {expanded && <small>{instrument.unit}</small>}
              </span>
              <MarketMove quote={quote} instrument={instrument} expanded={expanded} />
              {expanded && <Sparkline prices={quote?.sparkline ?? []} />}
              <span className="market-row-status">
                <MarketStatus status={quote?.status} issue={quote?.issue} />
                {expanded && quote?.quoteTimestamp && <small title="来源报价时间"><time dateTime={quote.quoteTimestamp}>{timestamp(quote.quoteTimestamp)}</time></small>}
                {expanded && quote?.fetchedAt && <small title="最近成功抓取"><time dateTime={quote.fetchedAt}>{timestamp(quote.fetchedAt)}</time></small>}
              </span>
              <ChevronRight size={13} className="market-chevron" aria-hidden="true" />
            </a>
          </li>
        })}
      </ul>
    </>}
  </section>
}
