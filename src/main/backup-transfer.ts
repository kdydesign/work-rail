import {randomUUID} from 'node:crypto'
import {open, rename, unlink} from 'node:fs/promises'
import {dialog, type BrowserWindow} from 'electron'
import type {LockedImport} from '../shared/backup-password'
import {tr} from '../shared/locale'
import {readBounded} from './bounded-file'
import {
  BackupError, type BackupKind, type EncryptedBackup, checkPassword, decodeTransfer, decryptBackup, encryptBackup, fileLimitError, maxBackupBytes,
} from './backup-crypto'

type Protection = {mode:'legacy'|'team'} | {mode:'encrypted';password:unknown}
type Check = () => void

async function replaceFile(path:string,contents:string,check:Check) {
  const temp = path+'.'+randomUUID()+'.tmp'
  const handle = await open(temp,'wx',0o600)
  try {
    try { await handle.writeFile(contents) } finally { await handle.close() }
    check()
    await rename(temp,path)
  } catch (error) {
    await unlink(temp).catch(()=>{})
    throw error
  }
}

export function backupTransfer<Source, Plan extends {preview:{token:string}}>(
  window:BrowserWindow,kind:BackupKind,InputError:new (message:string)=>Error,prepare:(source:Source,json:string)=>Plan,
) {
  const filters = [{name:kind+' JSON',extensions:['json']}]
  let pending:{token:string;backup:EncryptedBackup} | {token:string;plan:Plan} | undefined
  let busy = false

  // One dialog or derivation at a time per tool. Cancellation can still invalidate a token while decrypting.
  async function exclusive<T>(work:()=>Promise<T>) {
    if (busy) throw new InputError(tr('다른 파일 작업이 끝난 뒤 다시 시도하세요.'))
    busy = true
    try { return await work() }
    catch (error) {
      if (error instanceof BackupError) throw new InputError(error.message)
      throw error
    } finally { busy = false }
  }

  function stage(source:Source,json:string):Plan['preview'] {
    const plan = prepare(source,json)
    pending = {token:plan.preview.token,plan}
    return plan.preview
  }

  return {
    save(check:Check,protection:Protection,encode:()=>string) {
      return exclusive(async () => {
        if (protection.mode === 'encrypted') checkPassword(protection.password)
        const title = kind === 'PostRail' ? tr('PostRail JSON 내보내기') : tr('장비 JSON 내보내기')
        const picked = await dialog.showSaveDialog(window,{title,defaultPath:kind.toLowerCase()+'.json',filters})
        if (picked.canceled || !picked.filePath) return
        check()
        const contents = protection.mode === 'encrypted' ? await encryptBackup(kind,encode(),protection.password) : encode()
        check()
        await replaceFile(picked.filePath,contents,check)
      })
    },
    preview(source:Source,check:Check) {
      return exclusive(async ():Promise<Plan['preview']|LockedImport|null> => {
        pending = undefined
        const title = kind === 'PostRail' ? tr('PostRail JSON 가져오기') : tr('장비 JSON 가져오기')
        const picked = await dialog.showOpenDialog(window,{title,filters,properties:['openFile']})
        if (picked.canceled || !picked.filePaths[0]) return null
        check()
        const bytes = await readBounded(picked.filePaths[0],maxBackupBytes).catch(() => {
          throw new InputError(tr(fileLimitError))
        })
        check()
        const contents = decodeTransfer(kind,bytes)
        if (typeof contents === 'string') return stage(source,contents)
        const token = randomUUID()
        pending = {token,backup:contents}
        return {locked:true,token}
      })
    },
    unlock(source:Source,token:unknown,password:unknown,check:Check) {
      return exclusive(async () => {
        const current = pending
        if (!current || current.token !== token || !('backup' in current)) {
          throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
        }
        const json = await decryptBackup(current.backup,password)
        check()
        if (pending !== current) throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
        return stage(source,json)
      })
    },
    apply<T>(token:unknown,commit:(plan:Plan)=>T):T {
      if (busy || !pending || pending.token !== token || !('plan' in pending)) {
        throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
      }
      const result = commit(pending.plan)
      pending = undefined
      return result
    },
    cancel(token:unknown) {
      if (pending?.token === token) pending = undefined
    },
  }
}
