import { Clipboard, Download, FileOutput, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { EmptyState, PanelTitle } from '../../components/Panel'
import { Field, RecordHeader } from '../../components/RecordEditor'
import { readAsset, saveAssetFile, scopes, type ContextFiles, type ContextOptions, type Scope, type Template } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { Feedback, Options, routeRecord, useAction, useAssets } from './shared'

const templates: Record<Template, { title: string; detail: string; scopes: Scope[] }> = {
  general: { title: 'General Context', detail: '完整个人背景', scopes: Object.keys(scopes) as Scope[] },
  research: { title: 'Research Context', detail: '科研项目与学术背景', scopes: ['education', 'research', 'projects', 'timeline', 'goals', 'memories', 'aiInstructions', 'knowledge'] },
  project: { title: 'Project Context', detail: '指定项目与关联记录', scopes: ['projects', 'timeline', 'goals', 'memories', 'aiInstructions', 'knowledge'] },
}

export default function ContextPage() {
  const initialProject = useRef(routeRecord()).current
  const [template, setTemplate] = useState<Template>(initialProject ? 'project' : 'general')
  const [projectId, setProjectId] = useState(initialProject ?? '')
  const [scope, setScope] = useState(templates[template].scopes)
  const [category, setCategory] = useState('')
  const [tag, setTag] = useState('')
  const [updatedSince, setUpdatedSince] = useState('')
  const [notesSelected, setNotesSelected] = useState<string[] | null>(initialProject ? null : [])
  const [includeHigh, setIncludeHigh] = useState(false)
  const [files, setFiles] = useState<ContextFiles>()
  const [active, setActive] = useState<'markdown' | 'json'>('markdown')
  const generatedOnOpen = useRef(false)
  const outputRef = useRef<HTMLTextAreaElement>(null)
  const { revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision)
  const notes = useAssets('notes')
  const related = notes.list.filter((note) => (!projectId || note.projectId === projectId) && (includeHigh || note.sensitivity !== 'high'))
  const noteIds = notesSelected ?? related.map((note) => note.id)
  const action = useAction()
  const { run } = action
  const options: ContextOptions = { template, scopes: scope, category: category.trim() || null, tag: tag.trim() || null,
    projectId: projectId || null, updatedSince: updatedSince || null, noteIds, includeHigh }

  useEffect(() => {
    if (!inDesktop || !initialProject || generatedOnOpen.current || notes.loading || !projects.data) return
    const project = projects.data.find((item) => item.id === initialProject)
    if (!project) return
    generatedOnOpen.current = true
    void run(async () => {
      const linked = notes.list.filter((note) => note.projectId === initialProject && note.sensitivity !== 'high').map((note) => note.id)
      setFiles(await readAsset('context', { options: { template: 'project', scopes: templates.project.scopes, projectId: initialProject,
        noteIds: linked, category: null, tag: null, updatedSince: null, includeHigh: false } }))
    })
  }, [initialProject, notes.list, notes.loading, projects.data, run])

  const changeTemplate = (value: Template) => {
    setFiles(undefined); setTemplate(value); setScope(templates[value].scopes)
    if (value !== 'project') setProjectId('')
    setNotesSelected([])
  }
  const changeScope = (key: Scope) => { setFiles(undefined); setScope(scope.includes(key) ? scope.filter((item) => item !== key) : [...scope, key]) }
  return <div className="page-frame assets-page context-page">
    <RecordHeader title="导出 AI 上下文" section="AI CONTEXT" detail="选择要分享的本地记录，预览 Markdown 或 PersonalOS JSON 后再复制或保存。" />
    <div className="asset-helper export-notice"><ShieldCheck size={19} />
      <p>上下文文件可供其他 AI 阅读。目标平台是否写入原生长期记忆，由该平台决定。导出前请检查准备分享的内容。</p>
    </div>
    <Feedback {...action} />
    <div className="context-layout">
      <section className="panel standalone-panel">
        <PanelTitle icon={FileOutput} title="导出配置" />
        <fieldset className="context-config" disabled={action.busy}>
          <div className="context-templates" role="group" aria-label="导出模板">
            {Object.entries(templates).map(([key, value]) => <button className="context-template" key={key} aria-pressed={template === key} onClick={() => changeTemplate(key as Template)}>
              <strong>{value.title}</strong><small>{value.detail}</small>
            </button>)}
          </div>
          <div className="context-fields">
            <Field label="项目"><select value={projectId} onChange={(event) => { setFiles(undefined); setProjectId(event.target.value); setNotesSelected([]) }}>
              <option value="">{template === 'project' ? '请选择项目' : '全部适用项目'}</option>
              {projects.data?.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></Field>
            <Field label="分类标识"><input value={category} placeholder="例如 research" onChange={(event) => { setFiles(undefined); setCategory(event.target.value) }} /></Field>
            <Field label="标签"><input value={tag} placeholder="完整标签" onChange={(event) => { setFiles(undefined); setTag(event.target.value) }} /></Field>
            <Field label="更新日期自"><input type="date" value={updatedSince} onChange={(event) => { setFiles(undefined); setUpdatedSince(event.target.value) }} /></Field>
          </div>
          <fieldset className="context-scopes"><legend>导出范围</legend>
            {Object.entries(scopes).map(([key, label]) => <label className="asset-checkbox" key={key}>
              <input type="checkbox" checked={scope.includes(key as Scope)} onChange={() => changeScope(key as Scope)} />{label}
            </label>)}
          </fieldset>
          {scope.includes('knowledge') && <fieldset className="context-notes"><legend>选择知识文档</legend>
            {related.length ? related.map((note) => <label className="asset-checkbox" key={note.id}>
              <input type="checkbox" checked={noteIds.includes(note.id)} onChange={(event) => {
                setFiles(undefined); setNotesSelected(event.target.checked ? [...noteIds, note.id] : noteIds.filter((id) => id !== note.id))
              }} />{note.title}
            </label>) : <p>当前范围内没有可选的知识笔记。</p>}
          </fieldset>}
          <label className="asset-checkbox context-sensitive"><input type="checkbox" checked={includeHigh} onChange={(event) => {
            setFiles(undefined); setIncludeHigh(event.target.checked)
          }} />包括标记为高敏感的记录</label>
          <p className="context-hint">记忆仅导出已确认的版本。会排除已识别的凭据、行情密钥和本地路径。</p>
          <button className="record-button record-primary" disabled={!inDesktop || !scope.length || template === 'project' && !projectId}
            onClick={() => void run(async () => { setFiles(await readAsset('context', { options })) })}>生成导出预览</button>
        </fieldset>
      </section>
      <section className="panel standalone-panel context-preview">
        <PanelTitle icon={FileOutput} title="导出预览">
          {files && <span className="context-count">{files.count} 条记录</span>}
        </PanelTitle>
        {files ? <div className="context-preview-body">
          <div className="record-actions">
            <button className="record-button" aria-pressed={active === 'markdown'} onClick={() => setActive('markdown')}>AI_CONTEXT.md</button>
            <button className="record-button" aria-pressed={active === 'json'} onClick={() => setActive('json')}>personalos_context.json</button>
          </div>
          <textarea ref={outputRef} aria-label="上下文预览内容" readOnly value={files[active]} spellCheck={false} />
          <div className="record-actions">
            <button className="record-button" disabled={action.busy} onClick={() => void run(async () => {
              try { await navigator.clipboard.writeText(files[active]); return '已复制当前格式。' }
              catch { outputRef.current?.select(); return '已选择文本，可按 Ctrl+C 复制。' }
            })}><Clipboard size={15} />复制当前格式</button>
            <button className="record-button record-primary" disabled={action.busy} onClick={() => void run(async () => {
              const saved = await saveAssetFile({ kind: active === 'markdown' ? 'contextMarkdown' : 'contextJson', text: files[active] })
              if (saved) return '上下文已保存至选定位置。'
            })}><Download size={15} />保存当前格式</button>
          </div>
        </div> : <EmptyState icon={FileOutput} title={action.busy ? '正在生成预览' : '等待生成预览'}
          detail={inDesktop ? '生成后可查看将要导出的原文和字段。' : '在 Windows 桌面版生成本地数据的导出预览。'} />}
      </section>
    </div>
  </div>
}

