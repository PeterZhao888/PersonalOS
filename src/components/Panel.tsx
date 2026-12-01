import { ArrowUpRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Page } from '../app/navigation'

export function PanelTitle({ icon: Icon, title, action, children }: {
  icon: LucideIcon; title: string; action?: { page: Page; label: string }; children?: ReactNode
}) {
  return (
    <header className="panel-heading">
      <div className="panel-label">
        <Icon aria-hidden="true" size={17} />
        <h2>{title}</h2>
      </div>
      {children}
      {action && <a className="text-link" href={`#${action.page}`}>{action.label}<ArrowUpRight size={14} /></a>}
    </header>
  )
}

export function EmptyState({ icon: Icon, title, detail }: { icon?: LucideIcon; title: string; detail: string }) {
  return <div className="empty-state">
    {Icon && <span className="empty-icon"><Icon aria-hidden="true" size={19} /></span>}
    <div><p>{title}</p><span>{detail}</span></div>
  </div>
}
