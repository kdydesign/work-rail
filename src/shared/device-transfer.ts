import type {BackupFile, ImportCounts} from './backup-password'

export interface DeviceTransferApi {
  exportDevices(password:string):Promise<void>
  openDeviceImport():Promise<BackupFile|null>
  applyDeviceImport(token:string,password?:string):Promise<ImportCounts>
  cancelDeviceImport(token:string):Promise<void>
}
