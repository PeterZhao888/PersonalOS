import { MarketWatch } from './MarketWatch'
import { MarketDetail } from './MarketDetail'
import { WorldClock } from './WorldClock'
import { instruments } from './market-data'

export function World({ selected }: { selected: string | null }) {
  const instrument = instruments.find(({ id }) => id === selected)
  return <div className="page-frame world-page">
    <header className="page-heading">
      <span className="page-kicker">WORLD &amp; MARKETS</span>
      <h1>全球视窗</h1>
    </header>
    <div className="world-layout">
      {instrument ? <MarketDetail key={instrument.id} instrument={instrument} /> : <MarketWatch expanded />}
      <WorldClock expanded />
    </div>
  </div>
}
