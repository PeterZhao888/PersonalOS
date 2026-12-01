import { FileUp, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Field, RecordEditor } from '../../components/RecordEditor'
import { memoryCategories, memoryStates, readAsset, sensitivities, writeAsset, type ImportCheck, type ImportDecision, type ImportEntry, type ImportResult, type MemoryInput } from '../../lib/assets'
import { readLocalText } from '../projects/import-text'
import { categoryOptions, Options, parseTags } from './shared'
import { parseMemories, type ImportFormat } from './memory-import'

export function MemoryImport({ close, saved }: { close: () => void; saved: (result: ImportResult) => void }) {
  const [source, setSource] = useState('')
  const [filename, setFilename] = useState('')
  const [format, setFormat] = useState<ImportFormat>('auto')
  const [entries, setEntries] = useState<ImportEntry[]>()
  const [checks, setChecks] = useState<ImportCheck[]>()
  const [decisions, setDecisions] = useState<Record<number, string>>({})
  const [fileReading, setFileReading] = useState(false)
  const [error, setError] = useState('')
  const update = (index: number, patch: Partial<MemoryInput>) => {
    setEntries((current) => current?.map((entry, i) => i === index ? { ...entry, input: { ...entry.input, ...patch } } : entry))
    setChecks(undefined)
    setDecisions({})
  }
  const choose = async (file?: File) => {
    if (!file) return
    setFileReading(true)
    setError('')
    try {
      const kind = /\.(md|markdown)$/i.test(file.name) ? 'markdown' : /\.json$/i.test(file.name) ? 'json' : /\.txt$/i.test(file.name) ? 'text' : null
      if (!kind) throw new Error('请选择 Markdown、TXT 或 PersonalOS JSON。')
      setSource(await readLocalText(file))
      setFilename(file.name)
      setFormat(kind)
    } catch (reason) { setError(reason instanceof Error ? reason.message : '读取文件失败。') }
    finally { setFileReading(false) }
  }
  const save = async () => {
    if (fileReading) throw new Error('正在读取导入文件。')
    if (!entries) {
      setEntries(parseMemories(source, format, filename || undefined))
    } else if (!checks) {
      setChecks(await readAsset('importCheck', { entries }))
    } else {
      const confirmed: ImportDecision[] = []
      let duplicates = 0
      for (const [index, entry] of entries.entries()) {
        const check = checks[index]
        const decision = decisions[index]
        if (decision === 'skip') continue
        if (check.duplicate) {
          duplicates++
          continue
        }
        if (check.batchConflict || check.conflicts.length) {
          if (!decision) throw new Error('请处理第 ' + (index + 1) + ' 条记忆的潜在冲突。')
          confirmed.push(decision === 'keep' ? { ...entry, keepConflict: true } : { ...entry, replaceId: decision })
        } else {
          confirmed.push(entry)
        }
      }
      if (!confirmed.length) { saved({ inserted: 0, duplicates }); return }
      try {
        const report = await writeAsset({ kind: 'importMemories', entries: confirmed })
        saved({ inserted: report.inserted, duplicates: report.duplicates + duplicates })
      }
      catch (reason) {
        setChecks(undefined)
        setDecisions({})
        throw reason
      }
    }
  }
  return <RecordEditor title="导入 AI 记忆" close={close} save={save}
    action={!entries ? '生成导入预览' : !checks ? '检查重复与冲突' : '确认写入'}>
    {!entries ? <>
      <div className="field-wide asset-helper"><FileUp size={18} /><span>选择本地 Markdown、TXT 或 PersonalOS JSON，也可粘贴其他 AI 整理的个人总结。导入内容仅作为文本保存。</span></div>
      <Field label="选择记忆文件" wide><input type="file" accept=".md,.markdown,.txt,.json" disabled={fileReading}
        onChange={(event) => { void choose(event.target.files?.[0]); event.currentTarget.value = '' }} /></Field>
      <Field label="文本格式" wide><select value={format} onChange={(event) => setFormat(event.target.value as ImportFormat)}>
        <Options labels={{ auto: '自动识别', markdown: 'Markdown · 按清晰标题分段', text: 'TXT · 原文保留', json: 'PersonalOS JSON' }} />
      </select></Field>
      <Field label="粘贴或检查原文" wide><textarea rows={10} value={source} onChange={(event) => { setSource(event.target.value); setFilename('') }} /></Field>
      {fileReading && <p className="section-loading field-wide" role="status">正在读取文件…</p>}
      {error && <p className="form-error field-wide" role="alert">{error}</p>}
    </> : <>
      <div className="field-wide form-section-heading">
        <h3>导入预览 · {entries.length} 条</h3>
        <button type="button" className="record-button" onClick={() => { setEntries(undefined); setChecks(undefined); setDecisions({}) }}>返回原文</button>
      </div>
      <div className="field-wide asset-helper"><ShieldCheck size={18} /><span>新增条目保存为待确认。内容相同的条目会跳过。主动选择替代时，新条目会确认并保留旧版。</span></div>
      {entries.map(({ input }, index) => {
        const check = checks?.[index]
        return <div className="field-wide form-subrecord import-entry" key={index}>
          <Field label={'标题 ' + (index + 1)} wide><input required value={input.title} onChange={(event) => update(index, { title: event.target.value })} /></Field>
          <Field label={'分类 ' + (index + 1)}><select value={input.category} onChange={(event) => update(index, { category: event.target.value })}>
            <Options labels={categoryOptions(memoryCategories, [input.category])} />
          </select></Field>
          <Field label={'敏感程度 ' + (index + 1)}><select value={input.sensitivity} onChange={(event) => update(index, { sensitivity: event.target.value })}><Options labels={sensitivities} /></select></Field>
          <Field label={'标签 ' + (index + 1)} wide><input defaultValue={input.tags.join('，')} onChange={(event) => update(index, { tags: parseTags(event.target.value) })} /></Field>
          <Field label={'正文 ' + (index + 1)} wide><textarea required rows={5} value={input.content} onChange={(event) => update(index, { content: event.target.value })} /></Field>
          {check?.duplicate ? <p className="field-wide asset-helper" role="status">检测到重复，将跳过这条记忆。</p> :
            check && (check.batchConflict || check.conflicts.length > 0) ? <Field label={'潜在冲突 ' + (index + 1)} wide>
              <select required value={decisions[index] ?? ''} onChange={(event) => setDecisions((current) => ({ ...current, [index]: event.target.value }))}>
                <option value="">请选择处理方式</option><option value="keep">并存为新草稿</option><option value="skip">跳过这一条</option>
                {check.conflicts.map((candidate) => <option value={candidate.id} key={candidate.id}>替代「{candidate.title}」 · {memoryStates[candidate.status]}</option>)}
              </select>
            </Field> : check && <p className="field-wide asset-helper">未发现相同标题或导入标识的潜在冲突。</p>}
        </div>
      })}
    </>}
  </RecordEditor>
}

