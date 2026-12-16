import type {LockedImport} from './backup-password'

interface DeviceImportChecks {
  serviceCount:number
  sshAlertsEnabled:boolean
  enabledServices:string[]
}

export interface DeviceImportMatch extends DeviceImportChecks {
  id:string
  name:string
  removedMacros:string[]
  serviceAlertChanges:{name:string; alertsEnabled:boolean}[]
}

export interface DeviceImportRow extends DeviceImportChecks {
  name:string
  host:string
  port:number
  macroCount:number
  matches:DeviceImportMatch[]
}

export interface DeviceImportPreview {
  token:string
  rows:DeviceImportRow[]
  errors:string[]
}

export interface DeviceImportReplacement {row:number; deviceId:string}
export type DeviceExportOptions = {mode:'legacy'} | {mode:'encrypted';password:string}

export interface DeviceTransferApi {
  exportDevices(ids:string[],options:DeviceExportOptions):Promise<void>
  previewDeviceImport():Promise<DeviceImportPreview | LockedImport | null>
  unlockDeviceImport(token:string,password:string):Promise<DeviceImportPreview>
  applyDeviceImport(token:string, replacements:DeviceImportReplacement[]):Promise<void>
  cancelDeviceImport(token:string):Promise<void>
}
