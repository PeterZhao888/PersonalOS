import { Archive, ArrowDown, ArrowUp, CornerDownLeft, Search, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { navigation, type Page } from '../app/navigation'
import { readAsset, type SearchHit } from '../lib/assets'
import { inDesktop } from '../lib/desktop'

type Result = { key: string; page: Page; record?: string; label: string; title: string; icon: LucideIcon }
const pages: Result[] = [
  ...navigation.map(({ id, label, title, icon }) => ({ key: id, page: id, label, title, icon })),
  { key: 'backup', page: 'settings', record: 'backup', label: 'Backup Restore', title: '备份与恢复', icon: Archive },
]

export function CommandPalette({ close, navigate }: { close: () => void; navigate: (page: Page, id?: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const [local, setLocal] = useState<{ needle: string; hits: SearchHit[] }>()
  const needle = query.trim().toLowerCase()
  const results = pages.filter(({ label, title }) => (label + ' ' + title).toLowerCase().includes(needle))
  if (local?.needle === needle) {
    for (const hit of local.hits) {
      const route = navigation.find((item) => item.id === hit.page)!
      results.push({ key: hit.page + '-' + hit.id, page: hit.page, record: hit.id, label: route.label, title: hit.title, icon: route.icon })
    }
  }
  const highlighted = Math.min(selected, Math.max(0, results.length - 1))
  const go = (result: Result) => navigate(result.page, result.record)

  useEffect(() => {
    if (!inDesktop || Array.from(needle).length < 2) return
    let active = true
    const delayed = window.setTimeout(() => {
      readAsset('search', { query: needle }).then((hits) => { if (active) setLocal({ needle, hits }) },
        () => { if (active) setLocal({ needle, hits: [] }) })
    }, 120)
    return () => { active = false; window.clearTimeout(delayed) }
  }, [needle])

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog ref={dialog} className="command-dialog" aria-label="快速跳转"
    onCancel={(event) => { event.preventDefault(); close() }}
    onClick={(event) => { if (event.target === event.currentTarget) close() }}
  >
    <div className="command-content" onKeyDown={(event) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (!results.length || event.target instanceof HTMLButtonElement) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const next = (highlighted + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
        setSelected(next)
        document.getElementById('command-' + results[next].key)?.scrollIntoView({ block: 'nearest' })
      }
      if (event.key === 'Enter') { event.preventDefault(); go(results[highlighted]) }
    }}>
      <div className="command-input">
        <Search size={19} aria-hidden="true" />
        <input autoFocus aria-label="搜索页面" placeholder="搜索页面或本地记录…" value={query}
          onChange={(event) => { setQuery(event.target.value); setSelected(0) }} />
        <button className="icon-button" onClick={close} aria-label="关闭搜索"><X size={17} /></button>
      </div>
      <div className="command-results">
        {results.map(({ icon: Icon, key, label, title, ...target }, index) =>
          <button key={key} id={'command-' + key} className="command-row" data-selected={index === highlighted}
            onPointerMove={() => setSelected(index)} onClick={() => navigate(target.page, target.record)}>
            <Icon size={17} aria-hidden="true" /><span>{title}</span><small>{label}</small>
          </button>,
        )}
        {!results.length && <p className="command-empty">没有匹配的页面或本地记录。</p>}
      </div>
      <footer><span><ArrowUp size={12} /><ArrowDown size={12} />选择</span><span><CornerDownLeft size={13} />打开</span></footer>
    </div>
  </dialog>
}

