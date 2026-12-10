import { useState, type ReactNode } from 'react'
import { readSectionOpen, writeSectionOpen } from '../editor/storage'

export function Section({ id, title, defaultOpen = true, extra, children }: { id: string; title: string; defaultOpen?: boolean; extra?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(() => readSectionOpen(id, defaultOpen))
  return (
    <details
      className="panel collapsible"
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open
        if (now === open) return
        setOpen(now)
        writeSectionOpen(id, now)
      }}
    >
      <summary>
        {title}
        {extra && <span className="summary-extra">{extra}</span>}
      </summary>
      {children}
    </details>
  )
}
