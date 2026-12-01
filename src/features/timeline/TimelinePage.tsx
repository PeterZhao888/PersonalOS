import { CalendarDays, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { DateFields, dateLabel, emptyDate } from '../../components/DateFields'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, RecordEditor, RecordHeader, ResourceNotice } from '../../components/RecordEditor'
import { inDesktop } from '../../lib/desktop'
import { eventCategories, type EventInput, type Place, type Project, type TimelineEvent } from '../../lib/personal'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { useRecordSelection } from '../assets/shared'

const blank: EventInput = { ...emptyDate, title: '', category: 'personal', status: 'occurred', description: null, projectIds: [], placeIds: [] }

function Associations({ title, items, selected, update }: {
  title: string; items: { id: string; label: string }[]; selected: string[]; update: (ids: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const matches = items.filter((item) => item.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()))
  return <fieldset className="association-picker">
    <legend>{title}</legend>
    {items.length ? <>
      {items.length > 6 && <Field label={`搜索${title}`}><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></Field>}
      <div>{matches.map(({ id, label }) => <label className="association-option" key={id}>
        <input type="checkbox" checked={selected.includes(id)} onChange={(event) =>
          update(event.target.checked ? [...selected, id] : selected.filter((item) => item !== id))} /><span>{label}</span>
      </label>)}</div>
      {!matches.length && <p className="record-muted">没有匹配记录。</p>}
    </> : <p className="record-muted">暂无可关联记录。</p>}
  </fieldset>
}

function EventEditor({ record, projects, places, close }: { record: TimelineEvent | null; projects: Project[]; places: Place[]; close: () => void }) {
  const { write } = usePersonalData()
  const [draft, setDraft] = useState<EventInput>(() => record ? {
    title: record.title, category: record.category, status: record.status, description: record.description,
    dateStart: record.dateStart, dateEnd: record.dateEnd, datePrecision: record.datePrecision,
    projectIds: record.projectIds, placeIds: record.placeIds,
  } : blank)
  return <RecordEditor title={record ? '编辑事件' : '新增事件'} close={close} action="保存事件" save={async () => {
    await write({ kind: 'saveEvent', id: record?.id ?? null, input: draft })
    close()
  }}>
    <Field label="事件标题" wide><input required autoFocus maxLength={106} value={draft.title}
      onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></Field>
    <Field label="事件分类"><select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as EventInput['category'] })}>
      {Object.entries(eventCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></Field>
    <Field label="事件状态"><select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as EventInput['status'] })}>
      <option value="occurred">已发生</option><option value="planned">计划中</option>
    </select></Field>
    <DateFields dates={draft} update={(dates) => setDraft({ ...draft, ...dates })} />
    <Field label="事件描述" wide><textarea rows={6} value={draft.description ?? ''} onChange={(event) =>
      setDraft({ ...draft, description: event.target.value || null })} /></Field>
    <Associations title="关联项目" items={projects.map(({ id, title }) => ({ id, label: title }))}
      selected={draft.projectIds} update={(projectIds) => setDraft({ ...draft, projectIds })} />
    <Associations title="关联地点" items={places.map(({ id, city, countryName }) => ({ id, label: `${city} · ${countryName}` }))}
      selected={draft.placeIds} update={(placeIds) => setDraft({ ...draft, placeIds })} />
  </RecordEditor>
}

export function TimelinePage() {
  const [searchSelection] = useRecordSelection()
  const { revision, travel, write } = usePersonalData()
  const resource = usePersonalResource('timeline', revision)
  const projects = usePersonalResource('projects', revision)
  const [editing, setEditing] = useState<TimelineEvent | null>()
  const [deleting, setDeleting] = useState<TimelineEvent | null>(null)
  const [year, setYear] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  // The repository sorts ISO partial dates directly and leaves unknown dates last.
  const events = resource.data ?? []
  const years = [...new Set(events.flatMap(({ dateStart }) => dateStart ? [dateStart.slice(0, 4)] : []))].sort().reverse()
  const activeYear = year === 'unknown' || years.includes(year) ? year : ''
  const filtered = events.filter((item) =>
    (!category || item.category === category) && (!status || item.status === status) &&
    (!activeYear || (activeYear === 'unknown' ? item.dateStart === null : item.dateStart?.startsWith(activeYear))),
  )
  const projectNames = new Map(projects.data?.map(({ id, title }) => [id, title]))
  const placeNames = new Map(travel.places.map(({ id, city }) => [id, city]))
  useEffect(() => {
    if (!searchSelection || !resource.data) return
    document.getElementById('event-' + searchSelection)?.scrollIntoView({ block: 'center' })
  }, [searchSelection, resource.data])
  return <div className="page-frame">
    <RecordHeader title="人生时间线" section="TIMELINE" detail="按实际记录的日期回看经历，也可标记未来计划。">
      {inDesktop && <button className="record-button record-primary" onClick={() => setEditing(null)}><Plus size={18} />新增事件</button>}
    </RecordHeader>
    <ResourceNotice loading={resource.loading} error={resource.error} />
    <section className="panel standalone-panel">
      <PanelTitle icon={CalendarDays} title="事件记录" />
      {inDesktop && <div className="record-filters">
        <Field label="年份筛选"><select value={activeYear} onChange={(event) => setYear(event.target.value)}>
          <option value="">全部年份</option>{years.map((item) => <option key={item}>{item}</option>)}<option value="unknown">日期未知</option>
        </select></Field>
        <Field label="分类筛选"><select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">全部分类</option>{Object.entries(eventCategories).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select></Field>
        <Field label="状态筛选"><select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">全部状态</option><option value="occurred">已发生</option><option value="planned">计划中</option>
        </select></Field>
      </div>}
      {filtered.length ? <ol className="record-rows timeline-records" aria-label="人生事件">
        {filtered.map((item) => <li key={item.id} id={'event-' + item.id} data-local-match={item.id === searchSelection}>
          <div className="timeline-date mono">{dateLabel(item)}</div>
          <div className="timeline-copy"><h3>{item.title}</h3>
            <div className="record-tags"><span>{eventCategories[item.category]}</span><span>{item.status === 'occurred' ? '已发生' : '计划中'}</span></div>
            {item.description && <p className="record-prose">{item.description}</p>}
            <div className="record-tags">
              {item.projectIds.map((id) => projectNames.get(id) && <span key={`project-${id}`}>项目 · {projectNames.get(id)}</span>)}
              {item.placeIds.map((id) => placeNames.get(id) && <span key={`place-${id}`}>地点 · {placeNames.get(id)}</span>)}
            </div>
          </div>
          <div className="record-actions">
            <button className="record-button" onClick={() => setEditing(item)} aria-label={`编辑事件 ${item.title}`}>编辑</button>
            <button className="record-button record-subtle-danger" onClick={() => setDeleting(item)} aria-label={`删除事件 ${item.title}`}>删除</button>
          </div>
        </li>)}
      </ol> : !resource.loading && !resource.error && <EmptyState icon={CalendarDays}
        title={category || status || activeYear ? '没有符合条件的事件' : '暂无人生事件'} detail="保存事件后可按年份、分类和状态查看。" />}
    </section>
    {editing !== undefined && <EventEditor record={editing} projects={projects.data ?? []} places={travel.places} close={() => setEditing(undefined)} />}
    {deleting && <ConfirmDelete title="删除人生事件" close={() => setDeleting(null)} confirm={async () => {
      await write({ kind: 'deleteEvent', id: deleting.id })
      setDeleting(null)
    }}>将删除「{deleting.title}」及其关联。项目和地点记录会保留。</ConfirmDelete>}
  </div>
}
