import {createCipheriv, createDecipheriv, randomBytes, scrypt} from 'node:crypto'
import {validBackupPassword} from '../shared/backup-password'
import {tr} from '../shared/locale'

export type BackupKind = 'PostRail' | 'DeviceRail'
export class BackupError extends Error {}
const maxJsonBytes = 8 * 1024 * 1024
export const maxBackupBytes = 11 * 1024 * 1024 // 8 MiB as base64, plus the authenticated envelope.
export const fileLimitError = '읽을 수 있는 JSON 파일을 선택하세요. 평문은 8 MiB, 암호화된 백업은 11 MiB까지 지원합니다.'
const format = 'WorkRailBackup'
const cipher = 'aes-256-gcm'
const tagBytes = 16

export interface EncryptedBackup {
  kind:BackupKind
  salt:Buffer
  nonce:Buffer
  tag:Buffer
  ciphertext:Buffer
}

// Version 1 fixes the derivation cost. Files cannot choose the workload.
function deriveKey(password:string,salt:Buffer) {
  return new Promise<Buffer>((resolve,reject) => {
    scrypt(password,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024},
      (error,key) => error ? reject(error) : resolve(key))
  })
}

function metadata(kind:BackupKind,salt:Buffer,nonce:Buffer) {
  return {format,version:1,kind,kdf:'scrypt',cipher,salt:salt.toString('base64'),nonce:nonce.toString('base64')}
}

export function checkPassword(input:unknown):asserts input is string {
  if (!validBackupPassword(input)) throw new BackupError(tr('백업 암호는 공백만으로 설정할 수 없으며 8~1024자여야 합니다.'))
}

export async function encryptBackup(kind:BackupKind,json:string,password:unknown) {
  checkPassword(password)
  if (Buffer.byteLength(json) > maxJsonBytes) throw new BackupError(tr(fileLimitError))
  const salt = randomBytes(16)
  const nonce = randomBytes(12)
  const header = metadata(kind,salt,nonce)
  const key = await deriveKey(password,salt)
  try {
    const writer = createCipheriv(cipher,key,nonce,{authTagLength:tagBytes})
    writer.setAAD(Buffer.from(JSON.stringify(header)))
    const ciphertext = Buffer.concat([writer.update(json,'utf8'),writer.final()]).toString('base64')
    return JSON.stringify({...header,ciphertext,tag:writer.getAuthTag().toString('base64')})+'\n'
  } finally {key.fill(0)}
}

function invalid():never {throw new BackupError(tr('백업 종류나 파일 형식을 확인하세요.'))}

function base64(value:unknown,length?:number) {
  if (typeof value !== 'string' || !value || value.length > Math.ceil((length ?? maxJsonBytes)/3)*4) invalid()
  const bytes = Buffer.from(value,'base64')
  if (bytes.length > maxJsonBytes || (length && bytes.length !== length) || bytes.toString('base64') !== value) invalid()
  return bytes
}

export function decodeTransfer(kind:BackupKind,bytes:Buffer):string|EncryptedBackup {
  if (bytes.length > maxBackupBytes) throw new BackupError(tr(fileLimitError))
  let json:string
  try { json = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch { throw new BackupError(tr('UTF-8 형식의 JSON 파일을 선택하세요.')) }
  let doc:unknown
  try { doc = JSON.parse(json) } catch { /* Keep plain JSON errors in the existing import preview. */ }
  if (doc && typeof doc === 'object' && ('ciphertext' in doc || ('format' in doc && doc.format === format))) {
    const fields = doc as Record<string,unknown>
    const salt = base64(fields.salt,16)
    const nonce = base64(fields.nonce,12)
    const header = metadata(kind,salt,nonce)
    if (Object.keys(fields).length !== Object.keys(header).length + 2 ||
        Object.entries(header).some(([key,value]) => fields[key] !== value)) invalid()
    return {kind,salt,nonce,tag:base64(fields.tag,tagBytes),ciphertext:base64(fields.ciphertext)}
  }
  if (bytes.length > maxJsonBytes) throw new BackupError(tr(fileLimitError))
  return json
}

export async function decryptBackup({kind,salt,nonce,tag,ciphertext}:EncryptedBackup,password:unknown) {
  checkPassword(password)
  const key = await deriveKey(password,salt)
  let plaintext:Buffer|undefined
  try {
    const reader = createDecipheriv(cipher,key,nonce,{authTagLength:tagBytes})
    reader.setAAD(Buffer.from(JSON.stringify(metadata(kind,salt,nonce))))
    reader.setAuthTag(tag)
    plaintext = reader.update(ciphertext)
    reader.final() // GCM emits all bytes in update. Authenticate before decoding any of them.
    return new TextDecoder('utf-8',{fatal:true}).decode(plaintext)
  } catch {
    throw new BackupError(tr('백업 암호가 틀렸거나 파일이 손상되었습니다.'))
  } finally {
    key.fill(0)
    plaintext?.fill(0)
  }
}
