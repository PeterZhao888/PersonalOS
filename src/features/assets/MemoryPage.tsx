import { Archive, BrainCircuit, FileUp, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDelete, Field, RecordEditor, RecordHeader } from '../../components/RecordEditor'
import { memoryCategories, memoryStates, sensitivities, writeAsset, type Memory, type MemoryInput } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { MemoryImport } from './MemoryImport'
import { AssetDetailHeader, AssetLayout, categoryOptions, dateLabel, Feedback, MarkdownField, matches, Options, parseTags, Row, SafeMarkdown, SearchField, Tags, useAction, useAssets, useRecordSelection } from './shared'

type Draft = { memory?: Memory; replace?: Memory }

function MemoryEditor({ draft, categories, close, saved }: { draft: Draft; categories: Record<string, string>; close: () => void; saved: (id: string) => void }) {
  const previous = draft.memory ?? draft.replace
  const { revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const [entry, setEntry] = useState<MemoryInput>(() => ({
    title: previous?.title ?? '', content: previous?.content ?? '', category: previous?.category ?? 'personal_background',
    tags: previous?.tags ?? [], sensitivity: previous?.sensitivity ?? 'ordinary', source: previous?.source ?? '手动录入',
    status: draft.replace ? 'confirmed' : previous?.status ?? 'draft', projectId: previous?.projectId ?? null,
  }))
  const update = (patch: Partial<MemoryInput>) => setEntry((value) => ({ ...value, ...patch }))
  const { superseded: _superseded, ...states } = memoryStates
  return <RecordEditor title={draft.replace ? '新建替代记忆' : draft.memory ? '编辑记忆' : '新建记忆'}
    close={close} save={async () => saved(await writeAsset({ kind: 'saveMemory', id: draft.memory?.id ?? null, input: entry, replaceId: draft.replace?.id }))}>
    {draft.replace && <p className="field-wide asset-helper">保存后，新记忆成为已确认版本，旧记忆会进入已替代状态。</p>}
    <Field label="记忆标题" wide><input required value={entry.title} autoFocus onChange={(event) => update({ title: event.target.value })} /></Field>
    <Field label="记忆分类"><select value={entry.category} onChange={(event) => update({ category: event.target.value })}><Options labels={categories} /></select></Field>
    <Field label="敏感程度"><select value={entry.sensitivity} onChange={(event) => update({ sensitivity: event.target.value })}><Options labels={sensitivities} /></select></Field>
    <Field label="信息来源" wide><input required value={entry.source} onChange={(event) => update({ source: event.target.value })} /></Field>
    <Field label="确认状态"><select disabled={!!draft.replace} value={entry.status} onChange={(event) => update({ status: event.target.value })}><Options labels={states} /></select></Field>
    <Field label="关联项目"><select value={entry.projectId ?? ''} onChange={(event) => update({ projectId: event.target.value || null })}>
      <option value="">无关联</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
    </select></Field>
    <Field label="标签" wide><input defaultValue={entry.tags.join('，')} placeholder="用逗号分隔" onChange={(event) => update({ tags: parseTags(event.target.value) })} /></Field>
    <MarkdownField value={entry.content} onChange={(content) => update({ content })} />
  </RecordEditor>
}

export default function MemoryPage() {
  const resource = useAssets('memories')
  const { refresh, revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const [selected, select] = useRecordSelection()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('current')
  const [sensitivity, setSensitivity] = useState('')
  const [batch, setBatch] = useState(false)
  const [checked, setChecked] = useState<string[]>([])
  const [draft, setDraft] = useState<Draft>()
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState<string[]>()
  const feedback = useAction()
  const categories = categoryOptions(memoryCategories, resource.list.map((item) => item.category))
  const states = { current: '当前记忆', ...memoryStates, all: '全部状态' }
  const list = resource.list.filter((item) => (!category || item.category === category) &&
    (status === 'all' || (status === 'current' ? ['draft', 'confirmed'].includes(item.status) : item.status === status)) &&
    (!sensitivity || item.sensitivity === sensitivity) &&
    matches(search, item.title, item.content, item.source, categories[item.category] ?? '', ...item.tags))
  const memory = resource.list.find((item) => item.id === selected) ?? list[0]
  const previous = memory && resource.list.find((item) => item.id === memory.supersedesId)
  const successor = memory && resource.list.find((item) => item.supersedesId === memory.id)
  const project = memory && projects.find((item) => item.id === memory.projectId)
  const ids = list.filter((item) => checked.includes(item.id) && item.status !== 'superseded').map((item) => item.id)
  const operation = (ids: string[], operation: 'confirm' | 'archive') => feedback.run(async () => {
    await writeAsset({ kind: 'memoryBatch', ids, operation })
    refresh()
    setChecked([])
    return operation === 'archive' ? '记忆已归档。' : '记忆已确认。'
  })

  return <div className="page-frame assets-page">
    <RecordHeader title="AI 记忆" section="AI MEMORY" detail="整理个人背景、长期偏好和跨 AI 使用的交互指令。">
      <div className="record-actions">
        <a className="record-button" href="#context">导出 AI 上下文</a>
        {inDesktop && <><button className="record-button" onClick={() => setImporting(true)}><FileUp size={16} />导入记忆</button>
          <button className="record-button record-primary" onClick={() => setDraft({})}><Plus size={17} />新建记忆</button></>}
      </div>
    </RecordHeader>
    <Feedback {...feedback} />
    <AssetLayout loading={resource.loading} error={resource.error} icon={BrainCircuit}
      empty={resource.list.length ? '没有匹配的记忆' : '暂无本地记忆'} emptyDetail="你可以新建记忆，或从本地文件与个人总结导入。"
      filters={<>
        <SearchField label="搜索记忆" value={search} setValue={(value) => { select(undefined); setSearch(value) }} />
        <Field label="分类"><select value={category} onChange={(event) => { select(undefined); setCategory(event.target.value) }}><Options labels={categories} all="全部分类" /></select></Field>
        <Field label="状态"><select value={status} onChange={(event) => { select(undefined); setStatus(event.target.value) }}><Options labels={states} /></select></Field>
        <Field label="敏感程度"><select value={sensitivity} onChange={(event) => { select(undefined); setSensitivity(event.target.value) }}><Options labels={sensitivities} all="全部级别" /></select></Field>
      </>}
      toolbar={inDesktop && resource.list.length > 0 && <div className="asset-list-meta record-actions">
        <span>{list.length} 条记忆</span>
        <button className="record-button" aria-pressed={batch} onClick={() => { setBatch(!batch); setChecked([]) }}>{batch ? '结束批量管理' : '批量管理'}</button>
        {batch && <div className="record-actions asset-bulk">
          <button className="record-button" onClick={() => setChecked(list.filter((item) => item.status !== 'superseded').map((item) => item.id))}>选择当前结果</button>
          <button className="record-button" disabled={!ids.length || feedback.busy} onClick={() => void operation(ids, 'confirm')}>确认</button>
          <button className="record-button" disabled={!ids.length || feedback.busy} onClick={() => void operation(ids, 'archive')}>归档</button>
          <button className="record-button record-subtle-danger" disabled={!ids.length || feedback.busy} onClick={() => setDeleting(ids)}>删除</button>
        </div>}
      </div>}
      rows={list.length > 0 && <ul className="asset-list">{list.map((item) => <Row key={item.id} title={item.title}
        summary={(categories[item.category] ?? item.category) + ' · ' + dateLabel(item.updatedAt)}
        select={() => select(item.id)} selected={memory?.id === item.id}
        checked={checked.includes(item.id)} toggle={batch && item.status !== 'superseded' ? () => setChecked((current) =>
          current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]) : undefined}>
        <Tags values={[memoryStates[item.status] ?? item.status, ...item.tags]} />
      </Row>)}</ul>}
      detail={memory && <>
        <AssetDetailHeader title={memory.title} meta={(categories[memory.category] ?? memory.category) + ' / ' + memoryStates[memory.status]}>
          {memory.status !== 'superseded' && <>
            <button className="record-button" onClick={() => setDraft({ memory })}>编辑记忆</button>
            {memory.status !== 'confirmed' && <button className="record-button" disabled={feedback.busy} onClick={() => void operation([memory.id], 'confirm')}>确认记忆</button>}
            {memory.status !== 'archived' && <button className="record-button" disabled={feedback.busy} onClick={() => void operation([memory.id], 'archive')}><Archive size={14} />归档记忆</button>}
            <button className="record-button" onClick={() => setDraft({ replace: memory })}>新增替代记忆</button>
            {!previous && !successor && <button className="record-button record-subtle-danger" onClick={() => setDeleting([memory.id])}><Trash2 size={14} />删除记忆</button>}
          </>}
        </AssetDetailHeader>
        <dl className="asset-meta">
          <div><dt>来源</dt><dd>{memory.source}</dd></div>
          <div><dt>敏感程度</dt><dd>{sensitivities[memory.sensitivity]}</dd></div>
          <div><dt>创建</dt><dd>{dateLabel(memory.createdAt)}</dd></div>
          <div><dt>更新</dt><dd>{dateLabel(memory.updatedAt)}</dd></div>
          {project && <div><dt>关联项目</dt><dd><a href={'#projects/' + project.id}>{project.title}</a></dd></div>}
          {previous && <div><dt>替代历史</dt><dd><button className="record-title-link" onClick={() => select(previous.id)}>{previous.title}</button></dd></div>}
          {successor && <div><dt>后续版本</dt><dd><button className="record-title-link" onClick={() => select(successor.id)}>{successor.title}</button></dd></div>}
        </dl>
        <Tags values={memory.tags} />
        <div className="asset-document"><SafeMarkdown source={memory.content} /></div>
      </>}
    />
    {draft && <MemoryEditor draft={draft} categories={categories} close={() => setDraft(undefined)} saved={(id) => {
      refresh(); select(id); setDraft(undefined)
    }} />}
    {importing && <MemoryImport close={() => setImporting(false)} saved={(report) => {
      setImporting(false)
      refresh()
      void feedback.run(async () => '已导入 ' + report.inserted + ' 条记忆，跳过 ' + report.duplicates + ' 条重复记录。')
    }} />}
    {deleting && <ConfirmDelete title="删除记忆" close={() => setDeleting(undefined)} confirm={async () => {
      await writeAsset({ kind: 'memoryBatch', ids: deleting, operation: 'delete' })
      setDeleting(undefined); setChecked([]); select(undefined); refresh()
    }}>将从本地数据库删除所选 {deleting.length} 条记忆。</ConfirmDelete>}
  </div>
}

