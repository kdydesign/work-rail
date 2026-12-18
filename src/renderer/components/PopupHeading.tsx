import type {ReactElement, ReactNode} from 'react'
import {Slot} from 'radix-ui'
import {tr} from '../../shared/locale'
import {IconButton} from './Icon'

// Keep each dialog's title primitive and dismissal policy, including native <dialog>.
export function PopupHeading({children, onClose, closeLabel = tr('닫기'), disabled, actions}: {
  children: ReactElement
  onClose: () => void
  closeLabel?: string
  disabled?: boolean
  actions?: ReactNode
}) {
  return <div className="glass-popup-heading">
    <Slot.Root className="glass-popup-title">{children}</Slot.Root>
    {actions}
    <IconButton icon="close" label={closeLabel} disabled={disabled} onClick={onClose}/>
  </div>
}

// A new close button must not take the initial focus away from the first choice.
export function focusPopupChoice(event: Event) {
  if (!(event.currentTarget instanceof HTMLElement)) return
  const choice = event.currentTarget.querySelector<HTMLButtonElement>('.glass-popup-body button:enabled, .glass-popup-footer button:enabled')
  if (choice) {
    event.preventDefault()
    choice.focus()
  }
}
