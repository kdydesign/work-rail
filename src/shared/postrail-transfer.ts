import type {BackupFile, ImportCounts} from './backup-password'

export interface PostRailTransferApi {
  exportLibrary(password:string):Promise<void>
  openImport():Promise<BackupFile|null>
  applyImport(token:string,password?:string):Promise<ImportCounts>
  cancelImport(token:string):Promise<void>
}
