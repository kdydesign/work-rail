import { ActionButton } from '../components/ActionButton'
import { tr } from '../../shared/locale'
import {useLayoutEffect, useRef, useState} from 'react'
import type {Library} from './layout'
import { PopupHeading } from '../components/PopupHeading'

export type WorkTabAction =
  | {kind: 'rename'; id: string; name: string; anchor: HTMLElement}
  | {kind: 'close'; ids: string[]; count: number; anchor: HTMLElement}
  | {kind: 'openLayout' | 'deleteLayout'; saved: Library['layouts'][number]; anchor: HTMLElement}

export function WorkTabDialog({action, dismiss, apply, counts}: {
  counts: {tabs: number; windows: number; sessions: number}
  action: WorkTabAction; dismiss(): void; apply(name: string): void
}) {
  const [name, setName] = useState(action.kind === 'rename' ? action.name : '')
  const dialog = useRef<HTMLDialogElement>(null)
  const rename = action.kind === 'rename'
  const heading = rename ? tr("작업 이름 변경") : action.kind === 'close' ? tr("작업 탭 닫기")
    : action.kind === 'openLayout' ? tr("레이아웃 열기") : tr("레이아웃 삭제")
  const submitLabel = rename ? tr("저장") : action.kind === 'close' ? tr("닫기")
    : action.kind === 'openLayout' ? tr("열기") : tr("삭제")
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    const input = el.querySelector('input')
    if (input) {
      input.focus()
      input.select()
    } else el.querySelector<HTMLButtonElement>('.glass-popup-footer button')?.focus()
    return () => el.close()
  }, [rename])
  function cancel() {
    dialog.current?.close()
    dismiss()
    action.anchor.focus()
  }
  return <dialog ref={dialog} className="glass-popup termrail-dialog termrail-workspace-dialog" data-standard-dialog aria-label={heading}
    onCancel={event => {event.preventDefault(); cancel()}}>
    <PopupHeading closeLabel={tr("대화 상자 닫기")} onClose={cancel}><h2>{heading}</h2></PopupHeading>
    <form className="glass-popup-form" onSubmit={event => {
      event.preventDefault()
      if (rename && !name.trim()) return
      dialog.current?.close()
      apply(name.trim())
    }}>
      <div className="glass-popup-body">
        {rename ? <label>{tr("작업 이름")}<input autoFocus maxLength={60} value={name} onChange={event => setName(event.target.value)}/></label>
          : <p>{action.kind === 'close' ? tr("작업 탭 {0}개와 연결 중이거나 연결된 터미널 {1}개를 닫을까요?", action.ids.length, action.count)
            : action.kind === 'openLayout' ? tr("작업 탭 {0}개와 별도 창 {1}개를 닫고 ‘{2}’ 레이아웃을 열까요? 연결 중이거나 연결된 터미널 {3}개가 종료됩니다.",
              counts.tabs, counts.windows, action.saved.name, counts.sessions)
            : tr("‘{0}’ 레이아웃을 목록에서 삭제할까요?", action.saved.name)}</p>}
      </div>
      <div className="glass-popup-footer">
        <ActionButton className="workrail-control" onClick={cancel}>{tr("취소")}</ActionButton>
        <ActionButton variant="solid" className="workrail-control" tone={action.kind === 'deleteLayout' ? 'danger' : undefined} type="submit" disabled={rename && !name.trim()}>{submitLabel}</ActionButton>
      </div>
    </form>
  </dialog>
}
