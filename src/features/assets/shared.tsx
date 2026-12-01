import { AlertCircle, Eye, Pencil, Search } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { EmptyState } from '../../components/Panel'
import { Field, ResourceNotice } from '../../components/RecordEditor'
import { readAsset, type AssetQueries } from '../../lib/assets'
import { inDesktop } from '../../lib/desktop'
import { errorText } from '../../lib/personal'
import { usePersonalData } from '../../lib/personal-data'

const MarkdownPreview = lazy(() => import('../projects/MarkdownPreview'))
type SimpleKind = 'memories' | 'notes' | 'goals' | 'interests'

export function useAssets<K extends SimpleKind>(kind: K) {
  const { revision } = usePersonalData()
  const [result, setResult] = useState<{ data?: AssetQueries[K][1]; error?: string }>()
  useEffect(() => {
    if (!inDesktop) return
    let active = true
    readAsset(kind).then((data) => { if (active) setResult({ data }) },
      (error) => { if (active) setResult({ error: errorText(error) }) })
    return () => { active = false }
  }, [kind, revision])
  return { list: result?.data ?? [], loading: inDesktop && !result, error: result?.error }
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const run = useCallback(async (work: () => Promise<void | string>) => {
    setBusy(true)
    setMessage('')
    setError('')
    try { setMessage(await work() || '') }
    catch (reason) { setError(errorText(reason)) }
    finally { setBusy(false) }
  }, [])
  return { busy, message, error, run }
}

export function Feedback({ error, message }: { error: string; message: string }) {
  return <>{error && <p className="form-error asset-feedback" role="alert"><AlertCircle size={16} />{error}</p>}
    {message && <p className="asset-feedback asset-success" role="status">{message}</p>}</>
}

export function routeRecord() {
  const id = window.location.hash.split('/')[1]
  return id && /^[a-zA-Z0-9_-]+$/.test(id) ? id : undefined
}

export function useRecordSelection() {
  const [selected, select] = useState(routeRecord)
  useEffect(() => {
    const update = () => select(routeRecord())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return [selected, select] as const
}

export function categoryOptions(defaults: Record<string, string>, categories: string[]) {
  return { ...defaults, ...Object.fromEntries([...new Set(categories)].filter((key) => !Object.hasOwn(defaults, key)).sort().map((key) => [key, key])) }
}

export function Options({ labels, all }: { labels: Record<string, string>; all?: string }) {
  return <>{all && <option value="">{all}</option>}{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</>
}

export function SearchField({ label, value, setValue }: { label: string; value: string; setValue: (value: string) => void }) {
  return <Field label={label} icon={<Search size={16} aria-hidden="true" />}><input type="search" value={value}
    placeholder="输入关键词…" onChange={(event) => setValue(event.target.value)} /></Field>
}

export function matches(search: string, ...fields: string[]) {
  const needle = search.trim().toLocaleLowerCase()
  return !needle || fields.some((value) => value.toLocaleLowerCase().includes(needle))
}

export function parseTags(value: string) {
  return [...new Set(value.split(/[,，\n]/).map((tag) => tag.trim()).filter(Boolean))]
}

export function Tags({ values }: { values: string[] }) {
  return values.length ? <div className="record-tags">{[...new Set(values)].map((tag) => <span key={tag}>{tag}</span>)}</div> : null
}

const dateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' })

export function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateTime.format(date)
}

export function byteLabel(value: number) {
  return value >= 1048576 ? (value / 1048576).toFixed(1) + ' MiB' : value >= 1024 ? (value / 1024).toFixed(1) + ' KiB' : value + ' B'
}

export function SafeMarkdown({ source }: { source: string }) {
  return <Suspense fallback={<p className="section-loading" role="status">正在加载 Markdown…</p>}><MarkdownPreview source={source} /></Suspense>
}

export function MarkdownField({ label = 'Markdown 正文', value, onChange }: { label?: string; value: string; onChange: (value: string) => void }) {
  const [preview, setPreview] = useState(false)
  return <div className="field-wide markdown-editor">
    <div className="record-actions markdown-toolbar" role="group" aria-label="Markdown 编辑与预览">
      <button type="button" className="record-button" aria-pressed={!preview} onClick={() => setPreview(false)}><Pencil size={14} />编辑</button>
      <button type="button" className="record-button" aria-pressed={preview} onClick={() => setPreview(true)}><Eye size={15} />预览</button>
    </div>
    {preview ? <div className="markdown-editor-preview">{value.trim() ? <SafeMarkdown source={value} /> : <p>输入 Markdown 后可预览。</p>}</div>
      : <Field label={label} wide><textarea value={value} rows={10} placeholder="支持 Markdown 标题、列表与代码块" onChange={(event) => onChange(event.target.value)} /></Field>}
  </div>
}

export function AssetLayout({ filters, toolbar, rows, detail, loading, error, empty, emptyDetail, icon }: {
  filters: ReactNode; toolbar?: ReactNode; rows: ReactNode; detail: ReactNode; loading: boolean; error?: string;
  empty: string; emptyDetail: string; icon: Parameters<typeof EmptyState>[0]['icon']
}) {
  return <>
    <ResourceNotice loading={loading} error={error} />
    <div className="asset-workspace">
      <section className="panel asset-index" aria-label="本地记录列表">
        <div className="asset-filters">{filters}</div>
        {toolbar}
        {rows || (!loading && !error && <EmptyState icon={icon} title={empty} detail={emptyDetail} />)}
      </section>
      <section className="panel asset-detail" aria-label="记录详情">
        {detail || <EmptyState icon={icon} title="选择一条记录" detail={inDesktop ? '从列表打开详情，或新建一条记录。' : '在 Windows 桌面版编辑和保存本地记录。'} />}
      </section>
    </div>
  </>
}

export function Row({ title, summary, selected, select, children, checked, toggle }: {
  title: string; summary: string; selected: boolean; select: () => void; children?: ReactNode; checked?: boolean; toggle?: () => void
}) {
  return <li className="asset-row" data-selected={selected}>
    {toggle && <input type="checkbox" aria-label={'选择 ' + title} checked={checked} onChange={toggle} />}
    <button type="button" aria-pressed={selected} onClick={select}>
      <strong>{title}</strong><small>{summary}</small>{children}
    </button>
  </li>
}

export function AssetDetailHeader({ title, meta, children }: { title: string; meta: string; children?: ReactNode }) {
  return <header className="asset-detail-header"><p>{meta}</p><h2>{title}</h2>{children && <div className="record-actions">{children}</div>}</header>
}

