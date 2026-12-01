import { CalendarDays, Flag, Plus } from 'lucide-react'
import { useState } from 'react'
import { PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, RecordEditor } from '../../components/RecordEditor'
import type { LogInput, Milestone, MilestoneInput, ProjectDetail, ProjectLog } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'

const emptyLog: LogInput = { date: '', kind: '进展', content: '' }
const emptyMilestone: MilestoneInput = { title: '', status: 'pending', dueOn: null }

function LogEditor({ projectId, log, close }: { projectId: string; log: ProjectLog | null; close: () => void }) {
  const { write } = usePersonalData()
  const [draft, setDraft] = useState<LogInput>(log ? { date: log.date, kind: log.kind, content: log.content } : emptyLog)
  return <RecordEditor title={log ? '编辑进展日志' : '新增进展日志'} close={close} action="保存日志" save={async () => {
    await write({ kind: 'saveLog', id: log?.id ?? null, projectId, input: draft })
    close()
  }}>
    <Field label="日志日期"><input type="date" max="9999-12-31" value={draft.date} required
      onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></Field>
    <Field label="日志类型"><input value={draft.kind} required maxLength={50}
      onChange={(event) => setDraft({ ...draft, kind: event.target.value })} /></Field>
    <Field label="日志内容" wide><textarea value={draft.content} rows={6} required
      onChange={(event) => setDraft({ ...draft, content: event.target.value })} /></Field>
  </RecordEditor>
}

function MilestoneEditor({ projectId, milestone, close }: { projectId: string; milestone: Milestone | null; close: () => void }) {
  const { write } = usePersonalData()
  const [draft, setDraft] = useState<MilestoneInput>(milestone ? {
    title: milestone.title, status: milestone.status, dueOn: milestone.dueOn,
  } : emptyMilestone)
  return <RecordEditor title={milestone ? '编辑里程碑' : '新增里程碑'} close={close} action="保存里程碑" save={async () => {
    await write({ kind: 'saveMilestone', id: milestone?.id ?? null, projectId, input: draft })
    close()
  }}>
    <Field label="里程碑名称" wide><input value={draft.title} required maxLength={100}
      onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></Field>
    <Field label="截止日期"><input type="date" max="9999-12-31" value={draft.dueOn ?? ''}
      onChange={(event) => setDraft({ ...draft, dueOn: event.target.value || null })} /></Field>
    <Field label="里程碑状态"><select value={draft.status}
      onChange={(event) => setDraft({ ...draft, status: event.target.value as MilestoneInput['status'] })}>
      <option value="pending">待完成</option><option value="completed">已完成</option>
    </select></Field>
  </RecordEditor>
}

export function ProjectActivity({ project }: { project: ProjectDetail }) {
  const { write } = usePersonalData()
  const [log, setLog] = useState<ProjectLog | null>()
  const [milestone, setMilestone] = useState<Milestone | null>()
  const [remove, setRemove] = useState<{ id: string; kind: 'deleteLog' | 'deleteMilestone'; label: string } | null>(null)

  return <>
    <section className="panel standalone-panel">
      <PanelTitle icon={Flag} title="里程碑">
        <button className="record-button" onClick={() => setMilestone(null)}><Plus size={16} />新增里程碑</button>
      </PanelTitle>
      {project.milestones.length ? <ul className="record-rows">
        {project.milestones.map((item) => <li key={item.id}>
          <div><strong>{item.title}</strong>
            <small>{item.status === 'completed' ? `已完成${item.completedOn ? ` · ${item.completedOn}` : ''}` : '待完成'}
              {item.dueOn && ` · 截止 ${item.dueOn}`}</small></div>
          <div className="record-actions">
            <button className="record-button" onClick={() => setMilestone(item)}>编辑</button>
            <button className="record-button record-subtle-danger" onClick={() => setRemove({ id: item.id, kind: 'deleteMilestone', label: item.title })}>删除</button>
          </div>
        </li>)}
      </ul> : <p className="record-content record-muted">暂无里程碑。</p>}
    </section>
    <section className="panel standalone-panel">
      <PanelTitle icon={CalendarDays} title="进展日志">
        <button className="record-button" onClick={() => setLog(null)}><Plus size={16} />新增日志</button>
      </PanelTitle>
      {project.logs.length ? <ul className="record-rows">
        {project.logs.map((item) => <li key={item.id}>
          <div><strong>{item.kind}</strong><small>{item.date}</small><p className="record-prose">{item.content}</p></div>
          <div className="record-actions">
            <button className="record-button" onClick={() => setLog(item)}>编辑</button>
            <button className="record-button record-subtle-danger" onClick={() => setRemove({ id: item.id, kind: 'deleteLog', label: `${item.date} ${item.kind}` })}>删除</button>
          </div>
        </li>)}
      </ul> : <p className="record-content record-muted">暂无进展日志。</p>}
    </section>
    {log !== undefined && <LogEditor projectId={project.id} log={log} close={() => setLog(undefined)} />}
    {milestone !== undefined && <MilestoneEditor projectId={project.id} milestone={milestone} close={() => setMilestone(undefined)} />}
    {remove && <ConfirmDelete title={remove.kind === 'deleteLog' ? '删除进展日志' : '删除里程碑'} close={() => setRemove(null)} confirm={async () => {
      await write({ kind: remove.kind, id: remove.id, projectId: project.id })
      setRemove(null)
    }}>将删除「{remove.label}」。</ConfirmDelete>}
  </>
}
