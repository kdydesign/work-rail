import type {BrowserWindow} from 'electron'
import {backupTransfer} from '../backup-transfer'
import type {DeviceService} from './service'
import {DeviceInputError} from './store'
import {decodeDevices, deviceTargets, encodeDevices, mergeDevices} from './transfer'

export function deviceTransferDialogs(window:BrowserWindow) {
  const transfer = backupTransfer(window,'DeviceRail',DeviceInputError,decodeDevices,deviceTargets)
  return {
    export(service:DeviceService,password:unknown,check:()=>void) {
      return transfer.save(check,password,()=>encodeDevices(service.snapshot().devices))
    },
    open(service:DeviceService,check:()=>void) {
      return transfer.open(check,()=>service.snapshot().devices)
    },
    cancel:transfer.cancel,
    reset:transfer.reset,
    apply(service:DeviceService,token:unknown,password:unknown,check:()=>void) {
      return transfer.apply(token,password,check,(incoming,checkRevision)=>{
        const current = service.snapshot().devices
        checkRevision(current)
        const values = mergeDevices(incoming,current)
        const updated = values.filter(device=>device.id).length
        service.importDevices(values)
        return {added:values.length-updated,updated}
      })
    },
  }
}
