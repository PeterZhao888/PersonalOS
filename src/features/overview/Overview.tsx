import { BrainCircuit, BriefcaseBusiness, CalendarDays, Compass, Globe2, Layers3, MapPin, Target, UserRound } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { inDesktop, type RecordItem, type Workspace } from '../../lib/desktop'

const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })
const filters = [
  { id: 'all', label: '全部' }, { id: 'research', label: '科研' },
  { id: 'learning', label: '学习' }, { id: 'personal', label: '个人' },
] as const

export function RecordList({ records }: { records: readonly RecordItem[] }) {
  return <ul className="record-list">{records.map(({ id, title, detail }) =>
    <li key={id}><strong>{title}</strong>{detail && <span>{detail}</span>}</li>,
  )}</ul>
}

export function Overview({ workspace, failed }: { workspace: Workspace | null; failed: boolean }) {
  const [filter, setFilter] = useState<string>('all')
  const projects = workspace?.projects.filter((project) => filter === 'all' || project.category === filter) ?? []
  const counts = [
    { label: '项目', icon: BriefcaseBusiness, count: workspace?.counts.projects, page: 'projects' },
    { label: '到访国家', icon: Globe2, count: workspace?.counts.visitedCountries, page: 'places' },
    { label: '到访城市', icon: Compass, count: workspace?.counts.visitedCities, page: 'places' },
    { label: '实际到访', icon: MapPin, count: workspace?.counts.visitCount, page: 'places' },
    { label: '确认记忆', icon: BrainCircuit, count: workspace?.counts.memories, page: 'memory' },
  ]
  const sourceLabel = workspace ? '本地记录' : failed ? '本地存储暂不可用' : inDesktop ? '读取本地记录…' : '浏览器预览'
  const activities = [
    { title: '最近人生事件', icon: CalendarDays, empty: '暂无人生事件', detail: '教育、科研与生活经历将在这里显示。', page: 'timeline', records: workspace?.events },
    { title: '最近记忆', icon: BrainCircuit, empty: '暂无确认记忆', detail: '已确认的记忆将在这里显示。', page: 'memory', records: workspace?.memories },
    { title: '重点目标', icon: Target, empty: '暂无进行中的目标', detail: '进行中的目标将在这里显示。', page: 'goals', records: workspace?.goals },
  ] as const

  return <div className="overview-content">
    <header className="page-heading overview-heading">
      <div><span className="page-kicker">PERSONAL OVERVIEW</span><h1>个人概览</h1></div>
      <span className="today"><CalendarDays size={15} aria-hidden="true" />{dateFormat.format(new Date())}</span>
    </header>

    <section className="panel profile-panel" aria-label="个人信息摘要">
      <div className="profile-grid-art" aria-hidden="true" />
      <PanelTitle icon={UserRound} title="个人信息" action={{ page: 'profile', label: '打开档案' }} />
      <div className="profile-summary">
        <span className="profile-avatar"><UserRound size={24} aria-hidden="true" /></span>
        <div><h3>{workspace?.profile?.displayName ?? '个人档案待建立'}</h3>
          <p>{workspace?.profile?.bio ?? '在这里汇总你的个人背景与方向。'}</p></div>
      </div>
    </section>

    <div className="overview-stats" aria-label="个人记录统计">
      <div className="stats-caption"><span>{sourceLabel}</span></div>
      <div className="stats-grid">
        {counts.map(({ label, icon: Icon, count, page }) => <a key={label} className="stat" href={`#${page}`}>
          <span className="stat-label"><Icon size={15} aria-hidden="true" />{label}</span>
          <span className="stat-value mono" data-stat={label}>{count ?? '—'}</span>
        </a>)}
      </div>
    </div>

    <section className="panel projects-panel">
      <PanelTitle icon={BriefcaseBusiness} title="项目概览" action={{ page: 'projects', label: '所有项目' }} />
      <div className="project-filters" role="group" aria-label="项目类别">
        {filters.map(({ id, label }) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
      {projects.length ? <RecordList records={projects} /> : <EmptyState icon={Layers3}
        title={filter === 'all' ? '暂无项目' : '该类别暂无项目'} detail="项目及其进展将在这里汇总。" />}
    </section>

    <div className="panel activity-grid">
      {activities.map(({ title, icon, empty, detail, page, records }) => <section className={`activity-panel activity-${page}`} key={page}>
        <PanelTitle icon={icon} title={title} action={{ page, label: '查看' }} />
        {records?.length ? <RecordList records={records} /> : <EmptyState title={empty} detail={detail} />}
      </section>)}
    </div>
  </div>
}
