import type {BrowserWindow} from 'electron'
import {tr} from '../../shared/locale'
import {backupTransfer} from '../backup-transfer'
import type {DeviceService} from './service'
import {DeviceInputError} from './store'
import {encodeDevices, previewImport, selectImport} from './transfer'

function checkIds(input:unknown):string[] {
  if (!Array.isArray(input) || !input.every(id => typeof id === 'string' && id.length > 0 && id.length <= 128) ||
      new Set(input).size !== input.length) throw new DeviceInputError(tr("선택한 장비 목록을 확인하세요."))
  return input
}

function exportOptions(input:unknown) {
  if (input && typeof input === 'object' && 'mode' in input && !Array.isArray(input)) {
    if (input.mode === 'legacy' && Object.keys(input).length === 1) return {mode:'legacy'} as const
    if (input.mode === 'encrypted' && 'password' in input && Object.keys(input).length === 2) {
      return {mode:'encrypted',password:input.password} as const
    }
  }
  throw new DeviceInputError(tr('내보내기 옵션을 확인하세요.'))
}

export function deviceTransferDialogs(window:BrowserWindow) {
  const transfer = backupTransfer(window,'DeviceRail',DeviceInputError,
    (service:DeviceService,json) => previewImport(json,service.snapshot().devices))
  return {
    async export(service:DeviceService, ids:unknown, checkOpen:()=>void, options:unknown) {
      const protection = exportOptions(options)
      const selected = checkIds(ids)
      if (!selected.length) throw new DeviceInputError(tr("내보낼 장비를 선택하세요."))
      const devices = new Map(service.snapshot().devices.map(device => [device.id,device]))
      const json = encodeDevices(selected.map(id => {
        const device = devices.get(id)
        if (!device) throw new DeviceInputError(tr("등록된 장비를 찾을 수 없습니다."))
        return device
      }))
      return transfer.save(checkOpen,protection,()=>json)
    },
    preview:transfer.preview,
    unlock:transfer.unlock,
    cancel:transfer.cancel,
    apply(service:DeviceService, token:unknown, replacements:unknown) {
      transfer.apply(token,plan => {
        const values = selectImport(plan,replacements,service.snapshot().devices)
        service.importDevices(values)
      })
    },
  }
}
