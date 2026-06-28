import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PanelProps {
  title?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  action?: ReactNode
}

export default function Panel({ title, children, className, bodyClassName, action }: PanelProps) {
  return (
    <div
      className={cn(
        'flex flex-col bg-base-700 border border-base-500/40 panel-shadow rounded-sm',
        className,
      )}
    >
      {title && (
        <div className="flex items-center justify-between px-3 py-2 border-b border-base-500/40">
          {typeof title === 'string' ? (
            <h3 className="font-display text-xs font-semibold tracking-wider text-ink-300 uppercase">
              {title}
            </h3>
          ) : (
            <div>{title}</div>
          )}
          {action}
        </div>
      )}
      <div className={cn('flex-1 min-h-0', bodyClassName)}>{children}</div>
    </div>
  )
}
