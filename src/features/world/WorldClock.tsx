import { Clock3 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { PanelTitle } from '../../components/Panel'
import { clockReading, createClockFormatter, defaultCities, type ClockCity } from './clock'

export function WorldClock({ cities = defaultCities, expanded = false }: { cities?: readonly ClockCity[]; expanded?: boolean }) {
  const clocks = useMemo(() => cities.map((city) => ({ ...city, formatter: createClockFormatter(city.zone) })), [cities])
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const refresh = () => { if (!document.hidden) setNow(new Date()) }
    const timer = window.setInterval(refresh, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [])

  return <section className="panel clock-panel" aria-label="World Clock">
    <PanelTitle icon={Clock3} title="World Clock">
      <span className="panel-meta"><span className="status-dot cyan" />本机时间</span>
    </PanelTitle>
    <div className={`clock-grid ${expanded ? 'clock-grid-expanded' : ''}`}>
      {clocks.map(({ id, name, code, zone, formatter }) => {
        const reading = clockReading(formatter, now)
        return <div key={id} className="clock-cell" data-time-zone={zone}>
          <div className="clock-city"><span>{name}</span><span className="mono clock-code">{code}</span></div>
          <time className="clock-time mono" dateTime={now.toISOString()}>{reading.time}<small>:{reading.seconds}</small></time>
          <div className="clock-offset mono">{reading.offset}{expanded && <span>{reading.date}</span>}</div>
        </div>
      })}
    </div>
  </section>
}
