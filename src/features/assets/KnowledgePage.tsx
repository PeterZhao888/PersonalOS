import { BookOpen, Download, FileUp, Paperclip, Plus } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDelete, Field, RecordEditor, RecordHeader } from '../../components/RecordEditor'
import { chooseAttachment, noteCategories, saveAssetFile, sensitivities, writeAsset, type Attachment, type Note, type NoteInput } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { errorText } from '../../lib/personal'
import { usePersonalData, usePersonalResource } from '../../lib/personal-data'
import { readProjectFile } from '../projects/import-text'
import { AssetDetailHeader, AssetLayout, byteLabel, categoryOptions, dateLabel, Feedback, MarkdownField, matches, Options, parseTags, Row, SafeMarkdown, SearchField, Tags, useAction, useAssets, useRecordSelection } from './shared'

const blank: NoteInput = { title: '', markdown: '', category: 'reference', tags: [], projectId: null, sensitivity: 'ordinary' }
type Draft = { id?: string; input: NoteInput }

function NoteEditor({ draft, categories, close, saved }: { draft: Draft; categories: Record<string, string>; close: () => void; saved: (id: string) => void }) {
  const [note, setNote] = useState(draft.input)
  const { revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const update = (patch: Partial<NoteInput>) => setNote((current) => ({ ...current, ...patch }))
  return <RecordEditor title={draft.id ? '编辑笔记' : '新建笔记'} close={close}
    save={async () => saved(await writeAsset({ kind: 'saveNote', id: draft.id ?? null, input: note }))}>
    <Field label="笔记标题" wide><input autoFocus required value={note.title} onChange={(event) => update({ title: event.target.value })} /></Field>
    <Field label="知识分类"><select value={note.category} onChange={(event) => update({ category: event.target.value })}><Options labels={categories} /></select></Field>
    <Field label="敏感程度"><select value={note.sensitivity} onChange={(event) => update({ sensitivity: event.target.value })}><Options labels={sensitivities} /></select></Field>
    <Field label="关联项目"><select value={note.projectId ?? ''} onChange={(event) => update({ projectId: event.target.value || null })}>
      <option value="">无关联</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
    </select></Field>
    <Field label="标签"><input defaultValue={note.tags.join('，')} placeholder="用逗号分隔" onChange={(event) => update({ tags: parseTags(event.target.value) })} /></Field>
    <MarkdownField value={note.markdown} onChange={(markdown) => update({ markdown })} />
  </RecordEditor>
}

export default function KnowledgePage() {
  const resource = useAssets('notes')
  const { refresh, revision } = usePersonalData()
  const projects = usePersonalResource('projects', revision).data ?? []
  const [selected, select] = useRecordSelection()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [draft, setDraft] = useState<Draft>()
  const [deleting, setDeleting] = useState<Note>()
  const [attachment, setAttachment] = useState<{ note: Note; file: Attachment }>()
  const [importError, setImportError] = useState('')
  const feedback = useAction()
  const categories = categoryOptions(noteCategories, resource.list.map((item) => item.category))
  const list = resource.list.filter((item) => (!category || item.category === category) &&
    (!projectFilter || item.projectId === projectFilter) && matches(search, item.title, item.markdown, categories[item.category] ?? '', ...item.tags))
  const note = resource.list.find((item) => item.id === selected) ?? list[0]
  const project = note && projects.find((item) => item.id === note.projectId)
  const importFile = async (file?: File) => {
    if (!file) return
    setImportError('')
    try {
      const markdown = await readProjectFile(file)
      setDraft({ input: { ...blank, title: file.name.replace(/\.(md|markdown|txt)$/i, ''), markdown } })
    } catch (reason) { setImportError(errorText(reason)) }
  }
  return <div className="page-frame assets-page">
    <RecordHeader title="知识库" section="KNOWLEDGE" detail="用 Markdown 整理资料与研究笔记，附上本地文件并关联项目。">
      {inDesktop && <div className="record-actions">
        <label className="record-button file-trigger"><FileUp size={16} />导入 Markdown / TXT
          <input type="file" aria-label="导入笔记文件" accept=".md,.markdown,.txt" onChange={(event) => {
            void importFile(event.target.files?.[0]); event.currentTarget.value = ''
          }} />
        </label>
        <button className="record-button record-primary" onClick={() => setDraft({ input: blank })}><Plus size={17} />新建笔记</button>
      </div>}
    </RecordHeader>
    <Feedback error={importError || feedback.error} message={feedback.message} />
    <AssetLayout loading={resource.loading} error={resource.error} icon={BookOpen}
      empty={resource.list.length ? '没有匹配的笔记' : '暂无知识笔记'} emptyDetail="新建一篇 Markdown，或从本机导入已有笔记。"
      filters={<>
        <SearchField label="搜索笔记" value={search} setValue={(value) => { select(undefined); setSearch(value) }} />
        <Field label="分类"><select value={category} onChange={(event) => { select(undefined); setCategory(event.target.value) }}><Options labels={categories} all="全部分类" /></select></Field>
        <Field label="项目"><select value={projectFilter} onChange={(event) => { select(undefined); setProjectFilter(event.target.value) }}>
          <option value="">所有项目</option>{projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></Field>
      </>}
      toolbar={list.length > 0 && <div className="asset-list-meta">{list.length} 篇笔记</div>}
      rows={list.length > 0 && <ul className="asset-list">{list.map((item) => <Row key={item.id} title={item.title}
        summary={(categories[item.category] ?? item.category) + ' · ' + dateLabel(item.updatedAt)}
        select={() => select(item.id)} selected={note?.id === item.id}><Tags values={item.tags} /></Row>)}</ul>}
      detail={note && <>
        <AssetDetailHeader title={note.title} meta={(categories[note.category] ?? note.category) + ' / ' + sensitivities[note.sensitivity]}>
          <button className="record-button" onClick={() => setDraft({ id: note.id, input: note })}>编辑笔记</button>
          <button className="record-button" disabled={feedback.busy} onClick={() => void feedback.run(async () => {
            const ok = await saveAssetFile({ kind: 'note', text: note.markdown })
            return ok ? 'Markdown 笔记已保存。' : undefined
          })}><Download size={15} />导出笔记</button>
          <button className="record-button record-subtle-danger" onClick={() => setDeleting(note)}>删除笔记</button>
        </AssetDetailHeader>
        <dl className="asset-meta">
          <div><dt>更新</dt><dd>{dateLabel(note.updatedAt)}</dd></div>
          {project && <div><dt>关联项目</dt><dd><a href={'#projects/' + project.id}>{project.title}</a></dd></div>}
        </dl>
        <Tags values={note.tags} />
        <div className="asset-document">{note.markdown.trim() ? <SafeMarkdown source={note.markdown} /> : <p>这篇笔记还没有正文。</p>}</div>
        <div className="asset-related">
          <div className="form-section-heading"><h3><Paperclip size={16} />本地附件</h3>
            <button className="record-button" disabled={feedback.busy} onClick={() => void feedback.run(async () => {
              if (await chooseAttachment(note.id)) { refresh(); return '附件已添加。' }
            })}>添加附件</button>
          </div>
          {note.attachments.length ? <ul className="asset-related-list">{note.attachments.map((file) => <li key={file.id}>
            <div><strong>{file.name}</strong><small>{byteLabel(file.size)}</small></div><div className="record-actions">
              <button className="record-button" disabled={feedback.busy} onClick={() => void feedback.run(async () => {
                if (await saveAssetFile({ kind: 'attachment', noteId: note.id, id: file.id })) return '附件已另存。'
              })}>另存附件</button>
              <button className="record-button record-subtle-danger" onClick={() => setAttachment({ note, file })}>移除</button>
            </div>
          </li>)}</ul> : <p>可添加文件副本。每个附件上限 20 MiB，随笔记备份。</p>}
        </div>
      </>}
    />
    {draft && <NoteEditor draft={draft} categories={categories} close={() => setDraft(undefined)} saved={(id) => {
      select(id); setDraft(undefined); refresh()
    }} />}
    {deleting && <ConfirmDelete title="删除笔记" close={() => setDeleting(undefined)} confirm={async () => {
      await writeAsset({ kind: 'deleteNote', id: deleting.id }); setDeleting(undefined); select(undefined); refresh()
    }}>「{deleting.title}」及其托管附件将从本地数据库删除。</ConfirmDelete>}
    {attachment && <ConfirmDelete title="移除附件" close={() => setAttachment(undefined)} confirm={async () => {
      await writeAsset({ kind: 'deleteAttachment', noteId: attachment.note.id, id: attachment.file.id }); setAttachment(undefined); refresh()
    }}>将移除「{attachment.file.name}」的托管副本。</ConfirmDelete>}
  </div>
}

