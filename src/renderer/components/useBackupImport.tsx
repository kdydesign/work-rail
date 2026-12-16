import {useEffect, useRef, useState} from 'react'
import type {LockedImport} from '../../shared/backup-password'
import {tr} from '../../shared/locale'
import {DeviceDialog} from '../devicerail/DeviceDialog'
import {useBackupPassword} from './BackupPassword'

function UnlockBackup<T>({unlock,finish}:{
  unlock:(password:string)=>Promise<T>
  finish:(preview:T|null)=>void
}) {
  const password = useBackupPassword('unlock')
  const preview = useRef<T|null>(null)
  return <DeviceDialog showCloseButton title={tr("백업 잠금 해제")} confirm={tr("미리보기")}
    disabled={!password.valid} onClose={()=>finish(preview.current)}
    onSubmit={async()=>{preview.current = await unlock(password.take())}}>
    {password.fields}
  </DeviceDialog>
}

export function useBackupImport<T extends {token:string}>(reader:{
  open:()=>Promise<T|LockedImport|null>
  unlock:(token:string,password:string)=>Promise<T>
  cancel:(token:string)=>Promise<void>
}|undefined, reportError:(cause:unknown)=>void) {
  const [file,setFile] = useState<T|LockedImport|null>(null)
  const [picking,setPicking] = useState(false)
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

  function accept(next:T|LockedImport|null) {
    if (!mounted.current) {
      // A picker or unlock may finish after cleanup, possibly with a new token.
      if (next && next.token !== pending.current && cancel) void cancel(next.token).catch(()=>{})
      return
    }
    pending.current = next?.token ?? null
    setFile(next)
  }
  async function pick() {
    if (!reader || picking || pending.current) return
    setPicking(true)
    try {accept(await reader.open())}
    catch (cause) {if (mounted.current) reportError(cause)}
    finally {if (mounted.current) setPicking(false)}
  }
  function close() {
    if (pending.current && cancel) void cancel(pending.current).catch(cause=>{
      if (mounted.current) reportError(cause)
    })
    accept(null)
  }
  return {
    pick, picking, close,
    applied() {pending.current = null},
    preview: file && !('locked' in file) ? file : null,
    prompt: reader && file && 'locked' in file ? <UnlockBackup
      unlock={password=>reader.unlock(file.token,password)}
      finish={next=>next ? accept(next) : close()}/> : null,
  }
}
