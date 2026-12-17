import {basename} from 'node:path'
import {createHash, randomUUID} from 'node:crypto'
import {open, rename, unlink} from 'node:fs/promises'
import {dialog, type BrowserWindow} from 'electron'
import type {BackupFile} from '../shared/backup-password'
import {tr} from '../shared/locale'
import {readBounded} from './bounded-file'
import {
  BackupError, type BackupKind, type EncryptedBackup, checkPassword, decodeTransfer, decryptBackup, encryptBackup, fileLimitError, maxBackupBytes,
} from './backup-crypto'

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

// While a backup is locked we don't know its targets. Keep only per-target digests
// and ignore unrelated local edits (e.g. a counter advancing in another request).
function revision(value:unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function backupTransfer<Data>(
  window:BrowserWindow,kind:BackupKind,InputError:new (message:string)=>Error,decode:(json:string)=>Data,
  targets:(data:Data)=>Map<string,unknown>,
) {
  const filters = [{name:kind+' JSON',extensions:['json']}]
  type Contents = {backup:EncryptedBackup} | {legacy:Data}
  let pending:{token:string; revisions:Map<string,string>; contents:Contents} | undefined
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

  return {
    save(check:Check,password:unknown,encode:()=>string) {
      return exclusive(async () => {
        checkPassword(password)
        const title = kind === 'PostRail' ? tr('PostRail JSON 내보내기') : tr('장비 JSON 내보내기')
        const picked = await dialog.showSaveDialog(window,{title,defaultPath:kind.toLowerCase()+'.json',filters})
        if (picked.canceled || !picked.filePath) return
        check()
        const contents = await encryptBackup(kind,encode(),password)
        check()
        await replaceFile(picked.filePath,contents,check)
      })
    },
    open(check:Check,snapshot:()=>Data) {
      return exclusive(async ():Promise<BackupFile|null> => {
        pending = undefined
        const title = kind === 'PostRail' ? tr('PostRail JSON 가져오기') : tr('장비 JSON 가져오기')
        const picked = await dialog.showOpenDialog(window,{title,filters,properties:['openFile']})
        if (picked.canceled || !picked.filePaths[0]) return null
        check()
        const path = picked.filePaths[0]
        const bytes = await readBounded(path,maxBackupBytes).catch(() => {
          throw new InputError(tr(fileLimitError))
        })
        check()
        const file = decodeTransfer(kind,bytes)
        const contents = typeof file === 'string' ? {legacy:decode(file)} : {backup:file}
        const token = randomUUID()
        const revisions = new Map<string,string>()
        for (const [key,item] of targets(snapshot())) revisions.set(key,revision(item))
        pending = {token,contents,revisions}
        return {token,locked:'backup' in contents,fileName:basename(path)}
      })
    },
    apply<T>(token:unknown,password:unknown,check:Check,commit:(data:Data,checkRevision:(snapshot:Data)=>void)=>T) {
      return exclusive(async () => {
        const current = pending
        if (!current || current.token !== token) throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
        const {contents} = current
        let data:Data
        if ('backup' in contents) {
          const json = await decryptBackup(contents.backup,password)
          check()
          if (current !== pending) throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
          data = decode(json)
        } else {
          if (password !== undefined) throw new InputError(tr('가져올 파일을 다시 선택하세요.'))
          data = contents.legacy
        }
        check()
        const result = commit(data,snapshot=>{
          const local = targets(snapshot)
          for (const key of targets(data).keys()) {
            const latest = local.has(key) ? revision(local.get(key)) : undefined
            if (latest !== current.revisions.get(key)) throw new InputError(tr('저장된 항목이 변경되었습니다. 파일을 다시 선택하세요.'))
          }
        })
        pending = undefined
        return result
      })
    },
    cancel(token:unknown) {
      if (pending?.token === token) pending = undefined
    },
    reset() { pending = undefined },
  }
}
