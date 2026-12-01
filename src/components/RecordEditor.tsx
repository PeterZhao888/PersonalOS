import { X } from 'lucide-react'
import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { errorText } from '../lib/personal'

export function RecordEditor({ title, children, close, save, action = '保存', danger = false }: {
  title: string; children: ReactNode; close: () => void; save: () => Promise<void>; action?: string; danger?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errorRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => { if (error) errorRef.current?.focus() }, [error])

  return <dialog ref={dialog} className={`record-dialog ${danger ? 'confirm-dialog' : ''}`} aria-label={title}
    onCancel={(event) => { event.preventDefault(); if (!pending.current) close() }}>
    <form className="editor-form" onSubmit={async (event) => {
      event.preventDefault()
      if (pending.current) return
      pending.current = true
      setBusy(true)
      setError('')
      try { await save() } catch (reason) { setError(errorText(reason)) }
      finally { pending.current = false; setBusy(false) }
    }}>
      <header className="editor-header">
        <h2>{title}</h2><button type="button" className="icon-button" aria-label="关闭表单" onClick={close} disabled={busy}><X size={20} /></button>
      </header>
      <div className="editor-scroll">
        {error && <p className="form-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
        <fieldset className="editor-fields" disabled={busy}>{children}</fieldset>
      </div>
      <footer className="editor-footer">
        <button className="record-button" type="button" onClick={close} disabled={busy}>取消</button>
        <button className={`record-button ${danger ? 'record-danger' : 'record-primary'}`} type="submit" disabled={busy}>
          {busy ? '正在处理…' : action}
        </button>
      </footer>
    </form>
  </dialog>
}

export function ConfirmDelete({ title, children, close, confirm }: {
  title: string; children: ReactNode; close: () => void; confirm: () => Promise<void>
}) {
  return <RecordEditor title={title} close={close} save={confirm} action="确认删除" danger><p className="confirmation-copy">{children}</p></RecordEditor>
}

export function Field({ label, children, wide = false, icon }: {
  label: string; children: ReactElement<{ id?: string }>; wide?: boolean; icon?: ReactNode
}) {
  const generated = useId()
  const id = children.props.id ?? generated
  const input = cloneElement(children, { id })
  return <div className={`record-field ${wide ? 'field-wide' : ''}`}>
    <label htmlFor={id}>{label}</label>
    {icon ? <div className="record-search">{icon}{input}</div> : input}
  </div>
}

export function RecordHeader({ title, section, detail, children }: { title: string; section: string; detail?: string; children?: ReactNode }) {
  return <header className="page-heading records-heading">
    <div><span className="page-kicker">{section}</span><h1>{title}</h1>{detail && <p>{detail}</p>}</div>{children}
  </header>
}

export function ResourceNotice({ loading, error }: { loading: boolean; error?: string | null }) {
  if (error) return <p className="form-error" role="alert">{error}</p>
  return loading ? <p className="section-loading" role="status">正在读取本地记录…</p> : null
}
