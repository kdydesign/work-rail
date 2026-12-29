import {useEffect, useState} from 'react'
import {ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Files, X} from 'lucide-react'
import type {FileRailApi, FileRailTransferProgress} from '../../shared/filerail'
import {tr} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'
import {errorMessage, FileDialog} from './Dialogs'
import './transfer-progress.css'

function belongsToTab(event: FileRailTransferProgress, tabId: string) {
  if (event.workspaceId !== undefined) return event.workspaceId === tabId
  return (event.source.side === 'remote' && event.source.tabId === tabId) ||
    (event.destination.side === 'remote' && event.destination.tabId === tabId)
}

type ProgressApi = Pick<FileRailApi, 'onTransferProgress'>

// The owner keeps listening even while its tab or Home widget is hidden.
export function useFileTransferProgress(api: ProgressApi, tabId?: string) {
  const [progress, setProgress] = useState<FileRailTransferProgress | null>(null)
  useEffect(() => {
    setProgress(null)
    if (!tabId) return
    return api.onTransferProgress(jobs => setProgress(jobs.find(job => belongsToTab(job, tabId)) ?? null))
  }, [api, tabId])
  return tabId && progress && belongsToTab(progress, tabId) ? progress : null
}

// A rejected second attempt must not leave a busy notice after the first job finishes.
export function useTransferNotice(api: ProgressApi) {
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (notice !== tr('이 위치에서 이미 전송 중입니다. 진행 중인 전송을 확인하세요.')) return
    let previous: string[] | undefined
    return api.onTransferProgress(jobs => {
      if (!jobs.length || previous?.some(id => !jobs.some(job => job.transferId === id))) setNotice('')
      previous = jobs.map(job => job.transferId)
    })
  }, [notice, api])
  return [notice, setNotice] as const
}

export function FileTransferProgress({progress, compact = false, cancel}: {
  progress: FileRailTransferProgress; compact?: boolean; cancel?: FileRailApi['cancelTransfer']
}) {
  const {source, destination, phase, name, totalBytes, transferredBytes} = progress
  const [failure, setFailure] = useState('')
  const upload = source.side === 'local' && destination.side === 'remote'
  const download = source.side === 'remote' && destination.side === 'local'
  const Icon = upload ? ArrowUpFromLine : download ? ArrowDownToLine : Files
  const direction = upload ? tr("업로드") : download ? tr("다운로드") : tr("파일 복사")
  // Acknowledging the final bytes still leaves CLOSE and publication to finish.
  const percent = phase === 'completed' ? 100 :
    phase === 'transferring' && totalBytes !== null && totalBytes > 0
      ? Math.min(99, Math.floor(100 * transferredBytes / totalBytes)) : undefined
  const detail = phase === 'waiting' ? tr("이름 충돌 · 선택 대기") : phase === 'cancelling' ? tr('전송 취소 중') :
    phase === 'preparing' ? tr("전송 준비 중") : percent === undefined ? tr("전송 중") : percent + '%'
  return <div className={'fr-progress' + (compact ? ' fr-progress-compact' : '')} data-phase={phase}>
    <div className="fr-progress-track" role="progressbar" aria-label={tr("파일 전송 진행률")}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      aria-valuetext={[direction, name, detail].filter(Boolean).join(' · ')}>
      {percent !== undefined && <span style={{width: percent + '%'}}/>}
    </div>
    <span className="fr-progress-direction"><Icon aria-hidden="true"/>{direction}</span>
    <span className="fr-progress-name" title={name}>{name}</span>
    <span className="fr-progress-detail">{failure || detail}</span>
    {cancel && <ActionButton size="compact" iconOnly tone="danger" disabled={phase === 'cancelling'}
      title={tr('전송 취소')} aria-label={tr('전송 취소')}
      onClick={() => void cancel(progress.transferId).catch(reason => setFailure(errorMessage(reason)))}>
      <X aria-hidden="true"/>
    </ActionButton>}
  </div>
}

function description(job: FileRailTransferProgress) {
  const owner = job.workspaceId?.startsWith('home-') ? 'Home' : 'FileRail'
  const local = tr('내 컴퓨터')
  return owner + ' · ' + (job.sourceName ?? local) + ' → ' + (job.destinationName ?? local)
}

export function FileTransferList({api, active}: {api:FileRailApi; active:boolean}) {
  const [jobs, setJobs] = useState<FileRailTransferProgress[]>([])
  const [open, setOpen] = useState(false)
  useEffect(() => api.onTransferProgress(items => {
    setJobs(items)
    if (!items.length) setOpen(false)
  }), [api])
  if (!jobs.length) return null
  const close = () => setOpen(false)
  return <>
    <ActionButton variant="soft" size="compact" className="fr-jobs-button" onClick={() => setOpen(true)}
      aria-label={tr('진행 중인 전송 {0}건', jobs.length)} title={tr('진행 중인 전송')}>
      <ArrowLeftRight aria-hidden="true"/>{jobs.length}
    </ActionButton>
    {open && active && <FileDialog title={tr('진행 중인 전송')} close={close}>
      <div className="glass-popup-body fr-job-list">
        {jobs.map(job => <section key={job.transferId} aria-label={description(job)}>
          <strong>{description(job)}</strong>
          <FileTransferProgress progress={job} compact cancel={api.cancelTransfer}/>
        </section>)}
      </div>
      <footer className="glass-popup-footer"><ActionButton onClick={close}>{tr('닫기')}</ActionButton></footer>
    </FileDialog>}
  </>
}
