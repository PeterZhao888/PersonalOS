import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { init, use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import { formatPrice, timestamp, type Instrument, type Point } from './market-data'

use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

export default function PriceChart({ points, instrument }: { points: Point[]; instrument: Instrument }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current) return
    const chart = init(host.current, undefined, { devicePixelRatio: Math.min(window.devicePixelRatio, 1.5) })
    const dateOnly = points[0].time.length === 10
    const values = points.map(({ time, price }) => [Date.parse(time), price])
    const date = new Intl.DateTimeFormat('zh-CN', {
      month: 'numeric', day: 'numeric', ...(dateOnly ? { timeZone: 'UTC' } : {}),
    })
    const withinDay = values.at(-1)![0] - values[0][0] < 2 * 86_400_000 && !dateOnly
    const hours = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    chart.setOption({
      animation: false,
      grid: { left: 12, right: 22, top: 22, bottom: 24, outerBoundsMode: 'same' },
      tooltip: {
        trigger: 'axis', renderMode: 'richText', confine: true,
        backgroundColor: '#172235', borderColor: '#354761', textStyle: { color: '#e8eef7' },
        formatter: (items: unknown) => {
          const item = Array.isArray(items) ? items[0] as { dataIndex: number } | undefined : undefined
          const point = item && points[item.dataIndex]
          return point ? `${timestamp(point.time)}\n${formatPrice(point.price, instrument.decimals)} ${instrument.unit}` : ''
        },
      },
      xAxis: { type: 'time', splitNumber: 5, boundaryGap: false, axisLine: { lineStyle: { color: '#324057' } },
        axisLabel: { color: '#a0b1c8', hideOverlap: true, formatter: (time: number) => withinDay ? hours.format(time) : date.format(time) } },
      yAxis: { type: 'value', scale: true, splitNumber: 4, splitLine: { lineStyle: { color: '#26344a' } },
        axisLabel: { color: '#a0b1c8', formatter: (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: instrument.decimals }) } },
      series: [{ type: 'line', data: values, showSymbol: false, lineStyle: { color: '#8cd4ee', width: 2 }, itemStyle: { color: '#8cd4ee' },
        areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [{ offset: 0, color: '#8cd4ee32' }, { offset: 1, color: '#8cd4ee02' }] } } }],
    })
    const resize = new ResizeObserver(() => chart.resize())
    resize.observe(host.current)
    return () => { resize.disconnect(); chart.dispose() }
  }, [instrument, points])
  return <div className="market-price-chart" ref={host} role="img"
    aria-label={`${instrument.name}历史价格图，${points.length} 个观测值`} />
}
