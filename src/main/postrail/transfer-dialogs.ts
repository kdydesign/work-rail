import type {BrowserWindow} from 'electron'
import {postRailBusy, type PrRunState} from '../../shared/postrail-run'
import {backupTransfer} from '../backup-transfer'
import {PostRailStoreError, type PostRailStore} from './store'
import {decodeLibrary, encodeLibrary, type PortableLibrary} from './transfer'

const kinds = ['groups','requests','environments'] as const

function libraryTargets(library:PortableLibrary) {
  const targets = new Map<string,unknown>()
  for (const kind of kinds) {
    for (const item of library[kind]) targets.set(kind+':'+item.id,item)
  }
  return targets
}

export function postRailTransferDialogs(window:BrowserWindow) {
  const transfer = backupTransfer(window,'PostRail',PostRailStoreError,decodeLibrary,libraryTargets)
  return {
    export(store:PostRailStore,password:unknown,check:()=>void) {
      return transfer.save(check,password,()=>encodeLibrary(store.readTransfer()))
    },
    open(store:PostRailStore,check:()=>void) {
      return transfer.open(check,()=>store.readTransfer())
    },
    cancel:transfer.cancel,
    reset:transfer.reset,
    apply(store:PostRailStore,token:unknown,password:unknown,check:()=>void,getRun:()=>PrRunState|undefined) {
      return transfer.apply(token,password,check,(incoming,checkRevision)=>{
        // Re-read after key derivation. A request may have started while the file was locked.
        const run = getRun()
        if (run && postRailBusy(run.phase) && (incoming.requests.some(item=>item.id===run.requestId) ||
            incoming.environments.some(item=>item.id===run.environmentId))) {
          throw new PostRailStoreError('전송 중인 요청과 환경은 실행이 끝난 뒤 갱신하세요.')
        }
        let added = 0
        let updated = 0
        store.importLibrary(current=>{
          checkRevision(current)
          for (const kind of kinds) {
            const ids = new Set(current[kind].map(item=>item.id))
            for (const item of incoming[kind]) {
              if (ids.has(item.id)) updated++
              else added++
            }
          }
          return incoming
        })
        return {counts:{added,updated},environmentIds:incoming.environments.map(item=>item.id)}
      })
    },
  }
}
