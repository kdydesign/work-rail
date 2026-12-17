export interface BackupFile {token:string; locked:boolean; fileName:string}
export interface ImportCounts {added:number; updated:number}

export function validBackupPassword(input:unknown):input is string {
  // Unpaired surrogates would silently become the same replacement character in UTF-8.
  return typeof input === 'string' && input.length >= 8 && input.length <= 1024 &&
    !!input.trim() && !/[\ud800-\udfff]/u.test(input)
}
