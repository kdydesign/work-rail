import type {BrowserWindow} from 'electron'
import {postRailBusy, type PrRunState} from '../../shared/postrail-run'
import {backupTransfer} from '../backup-transfer'
import {exportOptions} from './share-export'
import {PostRailStoreError, type PostRailStore} from './store'
import {encodeLibrary, previewLibrary, selectLibrary} from './transfer'

export function postRailTransferDialogs(window:BrowserWindow) {
  const transfer = backupTransfer(window,'PostRail',PostRailStoreError,
    (store:PostRailStore,json) => previewLibrary(json,store.readTransfer()))
  return {
    async export(store:PostRailStore, check:()=>void, input:unknown, password?:unknown) {
      const options = exportOptions(input)
      if (options.mode === 'team' && password !== undefined) throw new PostRailStoreError('내보내기 옵션을 확인하세요.')
      return transfer.save(check,options.mode === 'backup' ? {mode:'encrypted',password} : options,
        () => encodeLibrary(store.readTransfer(),options))
    },
    preview:transfer.preview,
    unlock:transfer.unlock,
    cancel:transfer.cancel,
    apply(store:PostRailStore, token:unknown, updates:unknown, run:PrRunState|undefined) {
      return transfer.apply(token,plan => store.importLibrary(current=>{
        const selected = selectLibrary(plan,updates,current)
        if (run && postRailBusy(run.phase) && (selected.requests.some(item=>item.id===run.requestId) ||
            selected.environments.some(item=>item.id===run.environmentId))) {
          throw new PostRailStoreError('전송 중인 요청과 환경은 실행이 끝난 뒤 갱신하세요.')
        }
        return selected
      }))
    },
  }
}
