import { ActionButton } from '../components/ActionButton'
import { tr } from '../../shared/locale'
import { AlertDialog, Dialog } from 'radix-ui'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { PopupHeading } from '../components/PopupHeading'
import { deviceError } from './useDeviceRail'

export function DeviceDialog({ title, children, confirm, disabled, danger, discardMessage, className, focusAfterSubmit, validate, onSubmit, onSubmitError, onClose }: {
  title: string
  children: ReactNode
  confirm: string
  disabled?: boolean
  danger?: boolean
  discardMessage?: string
  className?: string
  focusAfterSubmit?: () => void
  validate?: (form: HTMLFormElement) => boolean
  onSubmit: () => Promise<void>
  onSubmitError?: (message: string) => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const cancel = useRef<HTMLButtonElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const pending = useRef(false)
  const submitted = useRef(false)
  const [opener] = useState(() => document.activeElement)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || confirmDiscard || pending.current || (validate && !validate(event.currentTarget))) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      await onSubmit()
      submitted.current = true
      onClose()
    } catch (cause) {
      const report = onSubmitError ?? setError
      report(deviceError(cause))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  function requestClose() {
    if (pending.current || confirmDiscard) return
    if (discardMessage) {
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setConfirmDiscard(true)
    } else onClose()
  }
  return <Dialog.Root open onOpenChange={open => { if (!open) requestClose() }}>
    <Dialog.Portal>
      <Dialog.Overlay className="workrail-dialog-overlay"
        onPointerDown={event => event.preventDefault()}/>
      <Dialog.Content data-slot="dialog-content" className={'workrail-dialog glass-popup device-dialog' + (className ? ' ' + className : '')} aria-describedby={undefined}
        onPointerDownOutside={event => event.preventDefault()}
        onOpenAutoFocus={event => {
          if (!danger) return
          event.preventDefault()
          cancel.current?.focus()
        }}
        onCloseAutoFocus={event => {
          event.preventDefault()
          const canRestoreOpener = opener instanceof HTMLElement && opener.isConnected
          if (focusAfterSubmit && (submitted.current || !canRestoreOpener)) focusAfterSubmit()
          else if (canRestoreOpener) opener.focus()
        }}>
        <PopupHeading closeLabel={tr("{0} 닫기", title)} onClose={requestClose} disabled={busy}>
          <Dialog.Title>{title}</Dialog.Title>
        </PopupHeading>
        <form className="glass-popup-form" noValidate={!!validate} onSubmit={submit}>
          <div className="glass-popup-body device-dialog-body planrail-scroll">
            <fieldset disabled={busy}>{children}</fieldset>
          </div>
          {error && <p role="alert" className="device-error">{error}</p>}
          <div className="glass-popup-footer">
            <Dialog.Close ref={cancel} type="button" className="workrail-control" data-wr-variant="flat" disabled={busy}>{tr("취소")}</Dialog.Close>
            <ActionButton variant="solid" type="submit" disabled={busy || disabled} className="workrail-control" tone={danger ? 'danger' : undefined}>
              {busy ? tr("처리 중…") : confirm}
            </ActionButton>
          </div>
        </form>
        {confirmDiscard && <AlertDialog.Root open onOpenChange={open => { if (!open) setConfirmDiscard(false) }}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay className="workrail-dialog-overlay device-discard-overlay" onPointerDown={event => event.preventDefault()}/>
            <AlertDialog.Content className="workrail-dialog glass-popup device-dialog device-discard-dialog" onCloseAutoFocus={event => {
              event.preventDefault()
              if (returnFocus.current?.isConnected) returnFocus.current.focus()
            }}>
              <PopupHeading onClose={() => setConfirmDiscard(false)}>
                <AlertDialog.Title>{tr("변경사항을 버릴까요?")}</AlertDialog.Title>
              </PopupHeading>
              <div className="glass-popup-body">
                <AlertDialog.Description>{discardMessage}</AlertDialog.Description>
              </div>
              <div className="glass-popup-footer">
                <AlertDialog.Cancel className="workrail-control" data-wr-variant="flat">{tr("편집 계속")}</AlertDialog.Cancel>
                <AlertDialog.Action className="workrail-control workrail-primary" data-wr-tone="danger" onClick={onClose}>{tr("변경사항 버리기")}</AlertDialog.Action>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
