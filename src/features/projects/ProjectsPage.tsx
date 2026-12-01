import { Archive, BriefcaseBusiness, Copy, ExternalLink, Plus, Search } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, RecordEditor, RecordHeader, ResourceNotice } from '../../components/RecordEditor'
import { inDesktop, type Workspace } from '../../lib/desktop'
import { projectCategories, projectStatuses, type ProjectDetail } from '../../lib/personal'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { openProjectTarget } from '../../lib/assets'
import { Feedback, useAction, useRecordSelection } from '../assets/shared'
import { ProjectAssets } from './ProjectAssets'
import { ProjectActivity } from './ProjectActivity'
import { ProjectEditor } from './ProjectEditor'

const MarkdownPreview = lazy(() => import('./MarkdownPreview'))
const ProjectChart = lazy(() => import('../overview/ProjectChart'))

function Reference({ label, value, open, busy }: { label: string; value: string; open: () => void; busy: boolean }) {
  const [copy, setCopy] = useState('')
  return <div className="project-reference">
    <dt>{label}</dt><dd><span className="wrap-anywhere">{value}</span>
      <button type="button" className="record-button" aria-label={'打开' + label} onClick={open} disabled={busy}><ExternalLink size={15} />打开</button>
      <button type="button" className="record-button" aria-label={`复制${label}`} onClick={async () => {
        try { await navigator.clipboard.writeText(value); setCopy('已复制') }
        catch { setCopy('可选中文字手动复制') }
      }}><Copy size={15} />复制</button>
    </dd>
    {copy && <small role="status">{copy}</small>}
  </div>
}

export function ProjectsPage({ workspace }: { workspace: Workspace | null }) {
  const { revision, write } = usePersonalData()
  const list = usePersonalResource('projects', revision)
  const [selected, setSelected] = useRecordSelection()
  const open = useAction()
  const detail = usePersonalResource('project', revision, selected)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [draft, setDraft] = useState<ProjectDetail | null>()
  const [confirmation, setConfirmation] = useState<'archive' | 'delete' | null>(null)
  const needle = search.trim().toLocaleLowerCase()
  const projects = (list.data ?? []).filter((project) =>
    (!category || project.category === category) && (!status || project.status === status) &&
    (!needle || `${project.title} ${project.summary ?? ''}`.toLocaleLowerCase().includes(needle)),
  )
  const project = detail.data

  return <div className="page-frame">
    <RecordHeader title="项目" section="PROJECTS" detail="项目正文、进展日志和里程碑。">
      {inDesktop && <button className="record-button record-primary" onClick={() => setDraft(null)}><Plus size={18} />新增项目</button>}
    </RecordHeader>
    <ResourceNotice loading={list.loading} error={list.error} />
    <section className="panel standalone-panel">
      <PanelTitle icon={BriefcaseBusiness} title="项目列表" />
      {inDesktop && <div className="record-filters">
        <Field label="搜索项目" icon={<Search size={17} />}>
          <input type="search" placeholder="搜索名称或简介" value={search} onChange={(event) => setSearch(event.target.value)} />
        </Field>
        <Field label="分类筛选"><select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">全部分类</option>
          {Object.entries(projectCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></Field>
        <Field label="状态筛选"><select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">全部状态</option>
          {Object.entries(projectStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></Field>
      </div>}
      {projects.length ? <ul className="record-rows project-list" aria-label="项目列表">
        {projects.map((item) => <li key={item.id}>
          <div><button type="button" className="record-title-link" aria-pressed={item.id === selected}
            onClick={() => setSelected(item.id)}>{item.title}</button>
            {item.summary && <p className="record-summary">{item.summary}</p>}</div>
          <div className="record-tags"><span>{projectCategories[item.category]}</span><span>{projectStatuses[item.status]}</span>
            {item.startedOn && <span className="mono">{item.startedOn}</span>}</div>
        </li>)}
      </ul> : !list.loading && !list.error && <EmptyState icon={BriefcaseBusiness}
        title={search || category || status ? '没有符合条件的项目' : '暂无项目'} detail="本地保存的项目会在这里显示。" />}
    </section>
    {selected && <div className="project-details" aria-label="项目详情">
      <ResourceNotice loading={detail.loading} error={detail.error} />
      {project && <>
        <section className="panel standalone-panel">
          <PanelTitle icon={BriefcaseBusiness} title="项目详情">
            <div className="record-actions">
              <a className="record-button" href={'#context/' + project.id}>导出项目 AI 上下文</a>
              <button className="record-button" onClick={() => setDraft(project)}>编辑项目</button>
              {project.status !== 'archived' && <button className="record-button" onClick={() => setConfirmation('archive')}>归档项目</button>}
              <button className="record-button record-subtle-danger" onClick={() => setConfirmation('delete')}>删除项目</button>
            </div>
          </PanelTitle>
          <div className="record-content">
            <h3>{project.title}</h3>
            <Feedback {...open} />
            {project.summary && <p className="record-prose">{project.summary}</p>}
            {(project.localPath || project.externalUrl) && <dl className="project-references">
              {project.localPath && <Reference label="本地目录" value={project.localPath} busy={open.busy} open={() => void open.run(() => openProjectTarget(project.id, 'folder'))} />}
              {project.externalUrl && <Reference label="外部链接" value={project.externalUrl} busy={open.busy} open={() => void open.run(() => openProjectTarget(project.id, 'link'))} />}
            </dl>}
            {project.bodyMarkdown && <Suspense fallback={<p className="section-loading">正在加载正文…</p>}>
              <MarkdownPreview source={project.bodyMarkdown} />
            </Suspense>}
          </div>
        </section>
        <ProjectAssets key={'assets-' + project.id} projectId={project.id} />
        <ProjectActivity key={project.id} project={project} />
      </>}
    </div>}
    {!selected && !!workspace?.projectStatuses.length && <section className="panel standalone-panel">
      <PanelTitle icon={BriefcaseBusiness} title="项目状态分布" />
      <Suspense fallback={<p className="section-loading">正在加载图表…</p>}><ProjectChart statuses={workspace.projectStatuses} /></Suspense>
    </section>}
    {draft !== undefined && <ProjectEditor project={draft} close={() => setDraft(undefined)} saved={(id) => {
      setSelected(id)
      setDraft(undefined)
    }} />}
    {project && confirmation === 'archive' && <RecordEditor title="归档项目" action="确认归档" close={() => setConfirmation(null)} save={async () => {
      await write({ kind: 'archiveProject', id: project.id })
      setConfirmation(null)
    }}><p className="confirmation-copy"><Archive size={18} />「{project.title}」归档后可在状态筛选中查看，也可编辑状态恢复。</p></RecordEditor>}
    {project && confirmation === 'delete' && <ConfirmDelete title="删除项目" close={() => setConfirmation(null)} confirm={async () => {
      await write({ kind: 'deleteProject', id: project.id })
      setSelected(undefined)
      setConfirmation(null)
    }}>「{project.title}」的正文、日志和里程碑将一并删除。关联人生事件会保留，项目关联将移除。</ConfirmDelete>}
  </div>
}
