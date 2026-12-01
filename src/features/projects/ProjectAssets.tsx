import { BookOpen, ExternalLink, Files, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PanelTitle } from '../../components/Panel'
import { ConfirmDelete, Field, RecordEditor, ResourceNotice } from '../../components/RecordEditor'
import { openProjectTarget, readAsset, writeAsset, type ProjectAssets as ProjectAssetsData, type ProjectFile } from '../../lib/assets'
import { errorText } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'
import { Feedback, useAction, useAssets } from '../assets/shared'

function FileEditor({ file, projectId, close, saved }: { file: ProjectFile | null; projectId: string; close: () => void; saved: () => void }) {
  const [label, setLabel] = useState(file?.label ?? '')
  const [path, setPath] = useState(file?.path ?? '')
  return <RecordEditor title={file ? '编辑关联文件' : '添加关联文件'} close={close} save={async () => {
    await writeAsset({ kind: 'saveProjectFile', id: file?.id ?? null, label, path, projectId })
    saved()
  }}>
    <Field label="文件名称" wide><input required value={label} onChange={(event) => setLabel(event.target.value)} /></Field>
    <Field label="本地文件绝对路径" wide><input required value={path} onChange={(event) => setPath(event.target.value)} /></Field>
    <p className="field-wide asset-helper">保存本机文件的路径。外部文件仍位于原处，备份时只保存路径。</p>
  </RecordEditor>
}

export function ProjectAssets({ projectId }: { projectId: string }) {
  const { revision, refresh } = usePersonalData()
  const [result, setResult] = useState<{ data?: ProjectAssetsData; error?: string }>()
  const [editing, setEditing] = useState<ProjectFile | null>()
  const [deleting, setDeleting] = useState<ProjectFile>()
  const [noteId, setNoteId] = useState('')
  const allNotes = useAssets('notes')
  const unlinked = allNotes.list.filter((note) => !note.projectId)
  const action = useAction()

  useEffect(() => {
    let active = true
    readAsset('projectAssets', { projectId }).then((data) => { if (active) setResult({ data }) },
      (reason) => { if (active) setResult({ error: errorText(reason) }) })
    return () => { active = false }
  }, [projectId, revision])

  return <section className="panel standalone-panel">
    <PanelTitle icon={Files} title="项目文档">
      <button className="record-button" onClick={() => setEditing(null)}><Plus size={15} />添加关联文件</button>
    </PanelTitle>
    <ResourceNotice loading={!result} error={result?.error} />
    <div className="record-content">
      <Feedback {...action} />
      <div className="asset-related">
        <h3><Files size={16} />本地文件引用</h3>
        {result?.data?.files.length ? <ul className="asset-related-list">{result.data.files.map((file) => <li key={file.id}>
          <div><strong>{file.label}</strong><small className="wrap-anywhere">{file.path}</small></div>
          <div className="record-actions">
            <button className="record-button" disabled={action.busy} onClick={() => void action.run(() => openProjectTarget(projectId, { file: { id: file.id } }))}>
              <ExternalLink size={14} />打开文件
            </button>
            <button className="record-button" onClick={() => setEditing(file)}>编辑</button>
            <button className="record-button record-subtle-danger" onClick={() => setDeleting(file)}>移除</button>
          </div>
        </li>)}</ul> : <p>暂无本地文件引用。</p>}
      </div>
      <div className="asset-related">
        <h3><BookOpen size={16} />知识笔记</h3>
        {result?.data?.notes.length ? <ul className="asset-related-list">{result.data.notes.map((note) => <li key={note.id}>
          <a className="record-title-link" href={'#knowledge/' + note.id}>{note.title}</a>
          <button className="record-button" disabled={action.busy} onClick={() => void action.run(async () => {
            await writeAsset({ kind: 'linkNote', id: note.id, projectId: null }); refresh()
          })}>解除关联</button>
        </li>)}</ul> : <p>暂无关联知识笔记。</p>}
        {unlinked.length > 0 && <div className="asset-link-note">
          <Field label="选择未关联笔记"><select value={noteId} onChange={(event) => setNoteId(event.target.value)}>
            <option value="">选择笔记</option>{unlinked.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}
          </select></Field>
          <button className="record-button" disabled={!noteId || action.busy} onClick={() => void action.run(async () => {
            await writeAsset({ kind: 'linkNote', id: noteId, projectId }); setNoteId(''); refresh()
          })}>关联笔记</button>
        </div>}
      </div>
    </div>
    {editing !== undefined && <FileEditor file={editing} projectId={projectId} close={() => setEditing(undefined)} saved={() => { setEditing(undefined); refresh() }} />}
    {deleting && <ConfirmDelete title="移除关联文件" close={() => setDeleting(undefined)} confirm={async () => {
      await writeAsset({ kind: 'deleteProjectFile', id: deleting.id, projectId }); setDeleting(undefined); refresh()
    }}>将从项目中移除「{deleting.label}」的路径引用。磁盘文件仍可在原路径访问。</ConfirmDelete>}
  </section>
}

