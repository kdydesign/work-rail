import type { ComponentPropsWithRef } from 'react'

export type ActionVariant = 'flat' | 'soft' | 'solid' | 'outline'
type ActionProps = ComponentPropsWithRef<'button'> & {
  variant?: ActionVariant
  size?: 'compact' | 'standard' | 'large'
  tone?: 'danger'
  iconOnly?: boolean
}

/** Plain DOM button for commands. The same data attributes style Radix actions. */
export function ActionButton({
  variant = 'flat', size = 'standard', tone, iconOnly, type = 'button', ...props
}: ActionProps) {
  return <button type={type} data-wr-variant={variant} data-wr-size={size}
    data-wr-tone={tone} data-wr-icon={iconOnly || undefined} {...props} />
}
