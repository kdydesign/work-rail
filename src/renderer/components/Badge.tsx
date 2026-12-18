import type { AriaAttributes, ReactNode } from 'react'

export type BadgeTone = 'shared' | 'role' | 'neutral' | 'attention' | 'success' | 'error'

type BadgeProps = AriaAttributes & {
  children: ReactNode
  tone?: BadgeTone
  size?: 'compact' | 'standard'
  className?: string
  title?: string
}

export function Badge({ tone = 'neutral', size = 'standard', ...props }: BadgeProps) {
  return <span data-badge={tone} data-size={size} {...props} />
}
