import type {LockedImport} from './backup-password'

export type PrTransferKind = 'group' | 'request' | 'environment'
export interface PrImportChoice {kind:PrTransferKind; id:string}
export interface PrImportRow extends PrImportChoice {
  name:string
  existing:boolean
  localNext?:{name:string;next:string;valueCount?:number}[]
  fileNext?:{name:string;next:string;valueCount?:number}[]
  paths?:string[]
  omittedVariables?:string[]
}
export interface PrImportPreview {
  token:string
  rows:PrImportRow[]
  errors:string[]
}

export interface PrExportVariable {environmentId:string; name:string}
export type PrExportOptions = {mode:'team'; includeVariables:PrExportVariable[]} | {mode:'backup'}

export interface PostRailTransferApi {
  exportLibrary(options?:PrExportOptions,password?:string):Promise<void>
  previewImport():Promise<PrImportPreview|LockedImport|null>
  unlockImport(token:string,password:string):Promise<PrImportPreview>
  applyImport(token:string, updates:PrImportChoice[]):Promise<void>
  cancelImport(token:string):Promise<void>
}
