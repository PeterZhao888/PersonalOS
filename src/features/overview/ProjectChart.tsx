import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { init, use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import type { Workspace } from '../../lib/desktop'

use([BarChart, GridComponent, TooltipComponent, CanvasRenderer])
const names: Record<string, string> = { planned: '计划中', active: '进行中', paused: '已暂停', completed: '已完成' }

export default function ProjectChart({ statuses }: { statuses: Workspace['projectStatuses'] }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!host.current) return
    const chart = init(host.current, undefined, { devicePixelRatio: Math.min(window.devicePixelRatio, 1.5) })
    chart.setOption({
      animation: false,
      grid: { left: 77, right: 22, top: 14, bottom: 30 },
      tooltip: { trigger: 'axis', renderMode: 'richText' },
      xAxis: { type: 'value', minInterval: 1, axisLabel: { color: '#a0aec2' }, splitLine: { lineStyle: { color: '#233047' } } },
      yAxis: { type: 'category', data: statuses.map(({ status }) => names[status] ?? status), axisLabel: { color: '#a0aec2' } },
      series: [{ type: 'bar', data: statuses.map(({ count }) => count), itemStyle: { color: '#6fbedb', borderRadius: [0, 4, 4, 0] } }],
    })
    const resize = new ResizeObserver(() => chart.resize())
    resize.observe(host.current)
    return () => { resize.disconnect(); chart.dispose() }
  }, [statuses])
  return <div className="project-chart" ref={host} role="img"
    aria-label={statuses.map(({ status, count }) => `${names[status] ?? status} ${count} 个`).join('，')} />
}
