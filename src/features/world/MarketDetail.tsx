import { ArrowLeft } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { inDesktop } from '../../lib/desktop'
import { MarketMove, MarketStatus } from './MarketWatch'
import { formatPrice, marketMessage, readHistory, timestamp, useMarket, type History, type Instrument, type Range } from './market-data'

const PriceChart = lazy(() => import('./PriceChart'))

function MarketTime({ value }: { value?: string | null }) {
  return value ? <time dateTime={value} title={value}>{timestamp(value)}</time> : '—'
}

export function MarketDetail({ instrument }: { instrument: Instrument }) {
  const { snapshot } = useMarket()
  const quote = snapshot.quotes.find(({ instrumentId }) => instrumentId === instrument.id)
  const historyRevision = quote?.historyRevision
  const keyConfigured = snapshot.providers.find(({ id }) => id === 'gold-api')?.keyConfigured
  const enabled = snapshot.preferences.enabled
  const [range, setRange] = useState<Range>('1M')
  const [loaded, setLoaded] = useState<{ range: Range; data: History }>()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    if (!inDesktop || !enabled) return
    let cancelled = false
    void readHistory(instrument.id, range).then(
      (data) => { if (!cancelled) setLoaded({ range, data }) },
      (error: unknown) => { if (!cancelled) setLoaded({ range, data: { points: [], ranges: [], interval: 'day',
        issue: typeof error === 'string' ? error : 'market_storage' } }) },
    )
    return () => { cancelled = true }
  }, [instrument.id, range, enabled, historyRevision, keyConfigured, quote?.fetchedAt])

  const history = loaded?.data
  const points = enabled && loaded?.range === range ? history?.points : undefined
  const canChart = points && points.length > 1
  const historyBasis = instrument.id === 'gold' || instrument.id === 'silver' ? 'UTC 日均价'
    : instrument.id === 'bitcoin' ? history?.interval === 'hour' ? '小时收盘价' : 'UTC 日收盘价' : '日度观测值'
  const observationLabel = quote?.quoteTimestamp?.length === 10 ? '报价日期' : '报价时间'

  return <section aria-labelledby="instrument-heading">
    <a href="#world" className="text-link market-back"><ArrowLeft size={15} aria-hidden="true" />返回行情</a>
    <div className="panel market-terminal-detail" data-rise-green={snapshot.preferences.riseIsGreen}>
      <header className="market-detail-heading">
        <div>
          <span className="market-detail-symbol mono">{instrument.symbol}</span>
          <h2 tabIndex={-1} id="instrument-heading" ref={heading}>{instrument.name}</h2>
        </div>
        <MarketStatus status={quote?.status} issue={quote?.issue} />
      </header>
      <div className="market-detail-price">
        <strong className="mono">{formatPrice(quote?.price, instrument.decimals)}</strong>
        <span>{instrument.unit}</span>
        {quote?.price != null && <MarketMove quote={quote} instrument={instrument} expanded />}
      </div>
      <p className="market-basis">{instrument.basis} {instrument.change}。</p>
      <dl className="market-facts">
        <div><dt>数据来源</dt><dd>{quote?.source ?? instrument.source}{instrument.copyright && <small>{instrument.copyright}</small>}</dd></div>
        <div><dt>{observationLabel}</dt><dd><MarketTime value={quote?.quoteTimestamp} /></dd></div>
        <div><dt>抓取时间</dt><dd><MarketTime value={quote?.fetchedAt} /></dd></div>
      </dl>
      {quote?.issue && <p className="market-detail-issue" role="status">{marketMessage(quote.issue)}</p>}
      <div className="market-history">
        <div className="market-history-heading">
          <h3>历史走势{canChart && <small>{historyBasis}</small>}</h3>
          {!!history?.ranges.length && history.issue !== 'history_key_required' &&
            <div role="group" aria-label="历史时间范围" className="market-ranges">
              {history.ranges.map((item) => <button key={item} type="button" aria-pressed={range === item}
                onClick={() => setRange(item)}>{item}</button>)}
            </div>}
        </div>
        {canChart ? <Suspense fallback={<p className="market-history-note" role="status">正在加载图表…</p>}>
          <PriceChart points={points} instrument={instrument} />
        </Suspense> : <div className="market-history-note">
          {!inDesktop || !snapshot.preferences.enabled ? '历史行情不可用'
            : loaded?.range !== range ? '正在读取历史行情…'
            : history?.issue ? marketMessage(history.issue) : '当前时间范围没有可用历史数据'}
          {history?.issue === 'history_key_required' && <a className="text-link" href="#settings">打开行情设置</a>}
        </div>}
      </div>
    </div>
  </section>
}
