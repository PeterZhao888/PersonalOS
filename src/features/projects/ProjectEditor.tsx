import { FileUp } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { Field, RecordEditor } from '../../components/RecordEditor'
import { errorText, projectCategories, projectStatuses, type ProjectDetail, type ProjectInput } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'
import { readProjectFile } from './import-text'

const Preview = lazy(() => import('./MarkdownPreview'))
const blankProject: ProjectInput = {
  title: '', category: 'research', status: 'planned', summary: null, startedOn: null,
  localPath: null, externalUrl: null, bodyMarkdown: '',
}

export function ProjectEditor({ project, close, saved }: {
  project: ProjectDetail | null; close: () => void; saved: (id: string) => void
}) {
  const { write } = usePersonalData()
  const [draft, setDraft] = useState<ProjectInput>(() => project ? {
    title: project.title, category: project.category, status: project.status, summary: project.summary,
    startedOn: project.startedOn, localPath: project.localPath, externalUrl: project.externalUrl, bodyMarkdown: project.bodyMarkdown,
  } : blankProject)
  const [preview, setPreview] = useState(false)
  const [pendingFile, setPendingFile] = useState<{ name: string; source: string } | null>(null)
  const [importError, setImportError] = useState('')
  const [importing, setImporting] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const update = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) => setDraft((current) => ({ ...current, [key]: value }))

  async function read(file: File) {
    setImportError('')
    setImporting(true)
    setPendingFile(null)
    try { setPendingFile({ name: file.name, source: await readProjectFile(file) }) }
    catch (error) { setImportError(errorText(error)) }
    finally { setImporting(false) }
  }

  return <RecordEditor title={project ? '编辑项目' : '新增项目'} close={close} action="保存项目" save={async () => {
    if (pendingFile || importing) throw new Error('请先采用或取消导入内容。')
    saved(await write({ kind: 'saveProject', id: project?.id ?? null, input: draft }))
  }}>
    <Field label="项目名称" wide><input value={draft.title} required autoFocus maxLength={106}
      onChange={(event) => update('title', event.target.value)} /></Field>
    <Field label="项目分类"><select value={draft.category} onChange={(event) => update('category', event.target.value as ProjectInput['category'])}>
      {Object.entries(projectCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></Field>
    <Field label="项目状态"><select value={draft.status} onChange={(event) => update('status', event.target.value as ProjectInput['status'])}>
      {Object.entries(projectStatuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></Field>
    <Field label="开始日期"><input type="date" max="9999-12-31" value={draft.startedOn ?? ''}
      onChange={(event) => update('startedOn', event.target.value || null)} /></Field>
    <Field label="本地目录"><input placeholder="D:\\Projects\\MyProject" maxLength={4096} value={draft.localPath ?? ''}
      onChange={(event) => update('localPath', event.target.value || null)} /></Field>
    <Field label="外部链接" wide><input type="url" placeholder="https://" maxLength={4096} value={draft.externalUrl ?? ''}
      onChange={(event) => update('externalUrl', event.target.value || null)} /></Field>
    <Field label="项目简介" wide><textarea rows={2} value={draft.summary ?? ''}
      onChange={(event) => update('summary', event.target.value || null)} /></Field>
    <section className="field-wide markdown-editor">
      <div className="form-section-heading">
        <h3>项目正文</h3>
        <div className="record-actions">
          <button type="button" className="record-button" aria-pressed={!preview} onClick={() => setPreview(false)}>编辑正文</button>
          <button type="button" className="record-button" aria-pressed={preview} onClick={() => setPreview(true)}>预览正文</button>
          <button type="button" className="record-button" disabled={importing} onClick={() => input.current?.click()}>
            <FileUp size={16} />导入 Markdown / TXT
          </button>
          <input hidden type="file" accept=".md,.markdown,.txt" ref={input} aria-label="选择 Markdown 或 TXT 文件" onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void read(file)
          }} />
        </div>
      </div>
      {importError && <p className="form-error" role="alert">{importError}</p>}
      {importing && <p className="section-loading" role="status">正在读取文件…</p>}
      {pendingFile ? <section className="import-review" aria-label="导入预览">
        <h4>{pendingFile.name}</h4>
        {draft.bodyMarkdown && <p>采用文件内容将替换当前项目正文草稿。</p>}
        <Suspense fallback={<p className="section-loading">正在加载预览…</p>}><Preview source={pendingFile.source} /></Suspense>
        <div className="record-actions">
          <button type="button" className="record-button" onClick={() => setPendingFile(null)}>取消导入</button>
          <button type="button" className="record-button record-primary" onClick={() => {
            update('bodyMarkdown', pendingFile.source)
            setPendingFile(null)
            setPreview(true)
          }}>采用导入内容</button>
        </div>
      </section> : preview ? <Suspense fallback={<p className="section-loading">正在加载预览…</p>}><Preview source={draft.bodyMarkdown} /></Suspense>
        : <Field label="Markdown 正文"><textarea className="markdown-input mono" rows={9} value={draft.bodyMarkdown}
          onChange={(event) => update('bodyMarkdown', event.target.value)} /></Field>}
    </section>
  </RecordEditor>
}
