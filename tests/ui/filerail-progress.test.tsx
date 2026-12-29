import {act, fireEvent, render, renderHook, screen} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {FileTransferProgress, useFileTransferProgress, useTransferNotice} from '../../src/renderer/filerail/FileTransferProgress'
import type {FileRailTransferProgress} from '../../src/shared/filerail'

const upload: FileRailTransferProgress = {
  transferId:'job-a', source: {side:'local'}, destination: {side:'remote',tabId:'home'},
  phase:'transferring', name:'bundle.zip', transferredBytes:25, totalBytes:100
}

it('shows the current file percentage and distinguishes a blocked conflict from a completed transfer', () => {
  const view = render(<FileTransferProgress progress={upload}/>)
  const bar = screen.getByRole('progressbar', {name:'파일 전송 진행률'})
  expect(bar).toHaveAttribute('aria-valuenow','25')
  expect(bar).toHaveAttribute('aria-valuetext','업로드 · bundle.zip · 25%')
  view.rerender(<FileTransferProgress progress={{...upload,phase:'waiting'}}/>)
  expect(bar).not.toHaveAttribute('aria-valuenow')
  expect(screen.getByText('이름 충돌 · 선택 대기')).toBeVisible()
  view.rerender(<FileTransferProgress progress={{...upload,totalBytes:0,phase:'completed'}}/>)
  expect(bar).toHaveAttribute('aria-valuenow','100')
})

it('isolates progress by session, clears finished jobs and unsubscribes on unmount', () => {
  let notify: (p:FileRailTransferProgress[]) => void = () => {}
  const unsubscribe = vi.fn()
  const api = {onTransferProgress: (listener:typeof notify) => {notify = listener; return unsubscribe}}
  const {result,rerender,unmount} = renderHook(({tabId}) => useFileTransferProgress(api,tabId), {initialProps:{tabId:'home'}})
  act(() => notify([upload]))
  expect(result.current).toEqual(upload)
  act(() => notify([upload,{...upload, transferId:'job-b', workspaceId:'other'}]))
  expect(result.current).toEqual(upload)
  act(() => notify([{...upload, source:{side:'local'}, destination:{side:'local'}, workspaceId:'home'}]))
  expect(result.current?.workspaceId).toBe('home')
  rerender({tabId:'other'})
  expect(result.current).toBeNull()
  act(() => notify([upload]))
  expect(result.current).toBeNull()
  const download: FileRailTransferProgress = {...upload,source:{side:'remote',tabId:'other'},destination:{side:'local'}}
  act(() => notify([download]))
  expect(result.current).toEqual(download)
  act(() => notify([]))
  expect(result.current).toBeNull()
  unmount()
  expect(unsubscribe).toHaveBeenCalledTimes(2)
})

it('sends the selected job ID on cancel and reserves 100% for a published file', async () => {
  const cancel = vi.fn(async (_id:string) => {})
  const view = render(<FileTransferProgress progress={{...upload, transferId:'job-a'}} cancel={cancel}/>)
  fireEvent.click(screen.getByRole('button',{name:'전송 취소'}))
  expect(cancel).toHaveBeenCalledExactlyOnceWith('job-a')
  view.rerender(<FileTransferProgress progress={{...upload,phase:'transferring',transferredBytes:100}}/>)
  expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow','100')
})

it('clears an outdated busy notice on completion without erasing the next result', () => {
  let notify!: (items:FileRailTransferProgress[]) => void
  const api = {onTransferProgress(listener: typeof notify) {
    notify = listener
    return () => {}
  }}
  const {result} = renderHook(() => useTransferNotice(api))
  act(() => result.current[1]('이 위치에서 이미 전송 중입니다. 진행 중인 전송을 확인하세요.'))
  act(() => notify([upload]))
  expect(result.current[0]).toContain('이미 전송 중')
  act(() => notify([]))
  expect(result.current[0]).toBe('')
  act(() => result.current[1]('완료'))
  expect(result.current[0]).toBe('완료')
})
