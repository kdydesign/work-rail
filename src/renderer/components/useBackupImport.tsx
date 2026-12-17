import {FileJson} from 'lucide-react'
import {useEffect, useRef, useState} from 'react'
import type {BackupFile, ImportCounts} from '../../shared/backup-password'
import {tr} from '../../shared/locale'
import {DeviceDialog} from '../devicerail/DeviceDialog'
import {BackupNote, useBackupPassword} from './BackupPassword'

interface ImportReader {
  open:()=>Promise<BackupFile|null>
  apply:(token:string,password?:string)=>Promise<ImportCounts>
  cancel:(token:string)=>Promise<void>
}

interface ImportNotice {
  legacyTitle:string
  overwrite:string
  legacyWarning?:string
}

function ImportDialog({file,notice,apply,close}:{
  file:BackupFile
  notice:ImportNotice
  apply:(password?:string)=>Promise<void>
  close:()=>void
}) {
  const password = useBackupPassword('unlock')
  return <DeviceDialog showCloseButton className="backup-dialog" title={file.locked ? tr("백업 잠금 해제") : notice.legacyTitle}
    confirm={tr("전체 가져오기")} disabled={file.locked && !password.valid} onClose={close}
    onSubmit={()=>file.locked ? apply(password.take()) : apply()}
    onSubmitError={file.locked ? password.reportError : undefined}>
    <p className="backup-file"><FileJson size={16} aria-hidden="true"/><bdi>{file.fileName}</bdi></p>
    {file.locked && password.fields}
    <BackupNote>
      {notice.overwrite}<br/>{tr("이 PC에만 있는 항목은 유지합니다.")}
      {!file.locked && notice.legacyWarning && <><br/>{notice.legacyWarning}</>}
    </BackupNote>
  </DeviceDialog>
}

export function useBackupImport(reader:ImportReader|undefined, notice:ImportNotice, reportError:(cause:unknown)=>void, onImported?:()=>void) {
  const [file,setFile] = useState<BackupFile|null>(null)
  const [picking,setPicking] = useState(false)
  const [counts,setCounts] = useState<ImportCounts|null>(null)
  const mounted = useRef(false)
  const pending = useRef<string|null>(null)
  const cancel = reader?.cancel
  useEffect(()=>{
    mounted.current = true
    return ()=>{
      mounted.current = false
      if (pending.current && cancel) void cancel(pending.current).catch(()=>{})
    }
  },[cancel])

  useEffect(()=>{
    if (!counts) return
    const timeout = window.setTimeout(()=>setCounts(null),5000)
    return ()=>window.clearTimeout(timeout)
  },[counts])

  async function pick() {
    if (!reader || picking || pending.current) return
    setCounts(null)
    setPicking(true)
    try {
      const next = await reader.open()
      if (!next) return
      if (!mounted.current) {
        await reader.cancel(next.token)
        return
      }
      pending.current = next.token
      setFile(next)
    } catch (cause) {if (mounted.current) reportError(cause)}
    finally {if (mounted.current) setPicking(false)}
  }
  function close() {
    if (pending.current && cancel) void cancel(pending.current).catch(cause=>{
      if (mounted.current) reportError(cause)
    })
    pending.current = null
    setFile(null)
  }
  return {
    pick, picking,
    result:counts && <span className="backup-result" role="status">{tr("추가 {0}건 · 갱신 {1}건",counts.added,counts.updated)}</span>,
    prompt:reader && file && <ImportDialog file={file} notice={notice} close={close} apply={async password=>{
      const result = await (file.locked ? reader.apply(file.token,password) : reader.apply(file.token))
      pending.current = null
      if (mounted.current) {
        setCounts(result)
        onImported?.()
      }
    }}/>,
  }
}
