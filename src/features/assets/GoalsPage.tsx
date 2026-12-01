import { CalendarDays, Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDelete, Field, RecordEditor, RecordHeader } from '../../components/RecordEditor'
import { goalCategories, goalStates, horizons, writeAsset, type Goal, type GoalInput, type GoalMilestone } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { AssetDetailHeader, AssetLayout, categoryOptions, matches, Options, Row, SearchField, useAssets, useRecordSelection } from './shared'

const blank: GoalInput = { title: '', category: 'personal', horizon: 'long', status: 'planned', startedOn: null, dueOn: null, notes: '', projectId: null, progress: null, milestones: [] }
type DraftStep = GoalMilestone & { key: string }

function GoalEditor({ goal, categories, close, saved }: { goal: Goal | null; categories: Record<string, string>; close: () => void; saved: (id: string) => void }) {
  const [entry, setEntry] = useState<GoalInput>(goal ?? blank)
  const [steps, setSteps] = useState<DraftStep[]>(() => entry.milestones.map((step) => ({ ...step, key: step.id ?? crypto.randomUUID() })))
  const { revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const update = (patch: Partial<GoalInput>) => setEntry((value) => ({ ...value, ...patch }))
  const updateStep = (key: string, patch: Partial<GoalMilestone>) => setSteps((current) =>
    current.map((step) => step.key === key ? { ...step, ...patch } : step))
  return <RecordEditor title={goal ? '编辑目标' : '新建目标'} close={close} save={async () => {
    const milestones = steps.map(({ key: _key, ...step }) => step)
    saved(await writeAsset({ kind: 'saveGoal', id: goal?.id ?? null, input: { ...entry, milestones } }))
  }}>
    <Field label="目标标题" wide><input required autoFocus value={entry.title} onChange={(event) => update({ title: event.target.value })} /></Field>
    <Field label="目标分类"><select value={entry.category} onChange={(event) => update({ category: event.target.value })}><Options labels={categories} /></select></Field>
    <Field label="时间跨度"><select value={entry.horizon} onChange={(event) => update({ horizon: event.target.value })}><Options labels={horizons} /></select></Field>
    <Field label="目标状态"><select value={entry.status} onChange={(event) => update({ status: event.target.value })}><Options labels={goalStates} /></select></Field>
    <Field label="关联项目"><select value={entry.projectId ?? ''} onChange={(event) => update({ projectId: event.target.value || null })}>
      <option value="">无关联</option>{projects.map((project) => <option value={project.id} key={project.id}>{project.title}</option>)}
    </select></Field>
    <Field label="开始日期"><input type="date" value={entry.startedOn ?? ''} onChange={(event) => update({ startedOn: event.target.value || null })} /></Field>
    <Field label="截止日期"><input type="date" min={entry.startedOn ?? undefined} value={entry.dueOn ?? ''} onChange={(event) => update({ dueOn: event.target.value || null })} /></Field>
    <Field label="手动进度（%）" wide><input type="number" min={0} max={100} step={1} value={entry.progress ?? ''}
      placeholder="留空时使用已完成的里程碑" onChange={(event) => update({ progress: event.target.value ? event.target.valueAsNumber : null })} /></Field>
    <Field label="目标描述" wide><textarea rows={5} value={entry.notes} onChange={(event) => update({ notes: event.target.value })} /></Field>
    <div className="field-wide form-section-heading"><h3>里程碑</h3>
      <button type="button" className="record-button" disabled={steps.length >= 100} onClick={() => setSteps((current) =>
        [...current, { id: null, key: crypto.randomUUID(), title: '', dueOn: null, completed: false }])}><Plus size={15} />新增里程碑</button>
    </div>
    {steps.map((step, index) => <div className="field-wide form-subrecord" key={step.key}>
      <Field label={'里程碑名称 ' + (index + 1)} wide><input required value={step.title} onChange={(event) => updateStep(step.key, { title: event.target.value })} /></Field>
      <Field label={'里程碑截止日期 ' + (index + 1)}><input type="date" value={step.dueOn ?? ''} onChange={(event) => updateStep(step.key, { dueOn: event.target.value || null })} /></Field>
      <label className="asset-checkbox"><input type="checkbox" checked={step.completed} onChange={(event) => updateStep(step.key, { completed: event.target.checked })} />已完成里程碑 {index + 1}</label>
      <button type="button" className="record-button record-subtle-danger" onClick={() => setSteps((current) => current.filter((item) => item.key !== step.key))}>移除此里程碑</button>
    </div>)}
  </RecordEditor>
}

export default function GoalsPage() {
  const resource = useAssets('goals')
  const { refresh, revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const [selected, select] = useRecordSelection()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [horizon, setHorizon] = useState('')
  const [status, setStatus] = useState('')
  const [before, setBefore] = useState('')
  const [draft, setDraft] = useState<Goal | null>()
  const [deleting, setDeleting] = useState<Goal>()
  const categories = categoryOptions(goalCategories, resource.list.map((item) => item.category))
  const list = resource.list.filter((item) => (!category || item.category === category) &&
    (!horizon || item.horizon === horizon) && (!status || item.status === status) &&
    (!before || !!item.dueOn && item.dueOn <= before) && matches(search, item.title, item.notes, ...item.milestones.map((step) => step.title)))
  const goal = resource.list.find((item) => item.id === selected) ?? list[0]
  const project = goal && projects.find((item) => item.id === goal.projectId)
  const completed = goal?.milestones.filter((item) => item.completed).length ?? 0
  const total = goal?.milestones.length ?? 0
  const percent = goal?.progress ?? (total ? Math.round(completed / total * 100) : null)
  return <div className="page-frame assets-page">
    <RecordHeader title="目标" section="GOALS" detail="安排短期行动与长期计划，按里程碑记录实际进展。">
      {inDesktop && <button className="record-button record-primary" onClick={() => setDraft(null)}><Plus size={17} />新建目标</button>}
    </RecordHeader>
    <AssetLayout loading={resource.loading} error={resource.error} icon={Target}
      empty={resource.list.length ? '没有匹配的目标' : '暂无目标'} emptyDetail="设定目标后可跟踪状态、截止日期与里程碑。"
      filters={<>
        <SearchField label="搜索目标" value={search} setValue={(value) => { select(undefined); setSearch(value) }} />
        <Field label="分类"><select value={category} onChange={(event) => { select(undefined); setCategory(event.target.value) }}><Options labels={categories} all="全部分类" /></select></Field>
        <Field label="时间跨度"><select value={horizon} onChange={(event) => { select(undefined); setHorizon(event.target.value) }}><Options labels={horizons} all="全部跨度" /></select></Field>
        <Field label="状态"><select value={status} onChange={(event) => { select(undefined); setStatus(event.target.value) }}><Options labels={goalStates} all="全部状态" /></select></Field>
        <Field label="截止日期不晚于"><input type="date" value={before} onChange={(event) => { select(undefined); setBefore(event.target.value) }} /></Field>
      </>}
      toolbar={list.length > 0 && <div className="asset-list-meta">{list.length} 项目标</div>}
      rows={list.length > 0 && <ul className="asset-list">{list.map((item) => <Row key={item.id} title={item.title}
        summary={(categories[item.category] ?? item.category) + ' · ' + horizons[item.horizon] + ' · ' + goalStates[item.status]}
        select={() => select(item.id)} selected={goal?.id === item.id}>{item.dueOn && <small><CalendarDays size={13} /> {item.dueOn}</small>}</Row>)}</ul>}
      detail={goal && <>
        <AssetDetailHeader title={goal.title} meta={(categories[goal.category] ?? goal.category) + ' / ' + horizons[goal.horizon] + ' / ' + goalStates[goal.status]}>
          <button className="record-button" onClick={() => setDraft(goal)}>编辑目标</button>
          <button className="record-button record-subtle-danger" onClick={() => setDeleting(goal)}>删除目标</button>
        </AssetDetailHeader>
        <dl className="asset-meta">
          {goal.startedOn && <div><dt>开始</dt><dd>{goal.startedOn}</dd></div>}
          {goal.dueOn && <div><dt>截止</dt><dd>{goal.dueOn}</dd></div>}
          {project && <div><dt>关联项目</dt><dd><a href={'#projects/' + project.id}>{project.title}</a></dd></div>}
        </dl>
        {goal.notes && <p className="record-prose asset-document">{goal.notes}</p>}
        <div className="asset-related">
          <h3>目标进展</h3>
          {percent === null ? <p>添加里程碑或填写手动进度后可查看完成情况。</p> : <div className="goal-progress">
            <p><strong>{percent}%</strong><span>{goal.progress !== null ? '手动进度' : '已完成 ' + completed + ' / ' + total + ' 个里程碑'}</span></p>
            <progress value={percent} max={100} aria-label="目标进度" />
          </div>}
          {total > 0 && <ul className="asset-related-list" aria-label="目标里程碑">{goal.milestones.map((item) => <li key={item.id}>
            <div><strong>{item.title}</strong>{item.dueOn && <small>{item.dueOn}</small>}</div>
            <small>{item.completed ? '已完成' : '待完成'}</small>
          </li>)}</ul>}
        </div>
      </>}
    />
    {draft !== undefined && <GoalEditor goal={draft} categories={categories} close={() => setDraft(undefined)} saved={(id) => {
      select(id); setDraft(undefined); refresh()
    }} />}
    {deleting && <ConfirmDelete title="删除目标" close={() => setDeleting(undefined)} confirm={async () => {
      await writeAsset({ kind: 'deleteGoal', id: deleting.id }); setDeleting(undefined); select(undefined); refresh()
    }}>「{deleting.title}」及其里程碑将从本地数据库删除。</ConfirmDelete>}
  </div>
}

