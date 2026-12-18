import type { ComponentProps } from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'
import { cn } from '../../lib/utils'

export function Switch({ className, compact, ...props }: ComponentProps<typeof SwitchPrimitive.Root> & {compact?: boolean}) {
  return <SwitchPrimitive.Root {...props} data-slot="switch" data-compact={compact || undefined} className={cn('ui-switch', className)}>
    <SwitchPrimitive.Thumb data-slot="switch-thumb" />
  </SwitchPrimitive.Root>
}
