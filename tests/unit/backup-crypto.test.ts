import {expect, it} from 'vitest'
import {decodeTransfer, decryptBackup, encryptBackup} from '../../src/main/backup-crypto'
import {validBackupPassword} from '../../src/shared/backup-password'

const password = '  復元용 🔑  '
const text = '{"value":"private header and body"}'
const limit = 8 * 1024 * 1024
// Generated independently with Python hashlib.scrypt and cryptography AESGCM.
// Keep v1 readable across changes to the writer or the derivation profile.
const file = {
  format:'WorkRailBackup',version:1,kind:'PostRail',kdf:'scrypt',cipher:'aes-256-gcm',
  salt:'AAECAwQFBgcICQoLDA0ODw==',nonce:'EBESExQVFhcYGRob',
  ciphertext:'YCaG3/+qpJAln2BXHwox5kPx5F598xulQvwdfZh9ZOf39s0=',tag:'3iT/faxaANv+C1Y69QlpSQ==',
}

function parse(document:unknown,kind:'DeviceRail'|'PostRail'='PostRail') {
  const result = decodeTransfer(kind,Buffer.from(JSON.stringify(document)))
  if (typeof result === 'string') throw Error('Unexpected plaintext')
  return result
}

it('keeps valid password bytes intact and confines accepted strings to 8–1024 characters', () => {
  for (const value of [' xxxxxxx','x'.repeat(1024),password]) expect(validBackupPassword(value)).toBe(true)
  for (const value of ['       ','        ','1234567','\ud8001234567','x'.repeat(1025),null,{}]) {
    expect(validBackupPassword(value)).toBe(false)
  }
})

it('randomizes the salt and nonce on each export', {timeout:15_000}, async () => {
  const encrypted = await encryptBackup('PostRail',text,password)
  const first = JSON.parse(encrypted)
  const second = JSON.parse(await encryptBackup('PostRail',text,password))
  expect(encrypted).not.toContain('private header')
  expect(encrypted).not.toContain(password)
  for (const key of ['salt','nonce','ciphertext']) expect(first[key]).not.toBe(second[key])
})

it('recovers a version 1 backup created by an independent implementation', async () => {
  expect(await decryptBackup(parse(file),password)).toBe(text)
})

it('rejects unexpected kinds, algorithms, file-supplied resource costs, invalid encodings and short authentication tags', () => {
  expect(() => parse(file,'DeviceRail')).toThrow(/백업/)
  for (const change of [{format:'PostRail'},{version:2},{kdf:'unknown'},{cipher:'unknown'},{N:2**31},
    {nonce:3},{salt:''},{tag:file.tag.slice(0,16)},{ciphertext:file.ciphertext+'!'}]) {
    expect(() => parse({...file,...change})).toThrow(/백업/)
  }
})

it('authenticates the kind even when the altered header matches the receiving app', async () => {
  await expect(decryptBackup(parse({...file,kind:'DeviceRail'},'DeviceRail'),password)).rejects.toThrow(/암호/)
})

it.each(['ciphertext','tag','nonce','salt'] as const)('rejects an altered %s without exposing decrypted bytes', async key => {
  const bytes = Buffer.from(file[key],'base64')
  bytes[0] ^= 1
  await expect(decryptBackup(parse({...file,[key]:bytes.toString('base64')}),password)).rejects.toThrow(/암호/)
})

it('bounds decoded data by UTF-8 bytes and allows base64 overhead only for encrypted backups', {timeout:15_000}, async () => {
  const largest = 'é'.repeat(limit/2)
  const encoded = await encryptBackup('DeviceRail',largest,password)
  const backup = decodeTransfer('DeviceRail',Buffer.from(encoded))
  if (typeof backup === 'string') throw Error('Unexpected plaintext')
  expect(await decryptBackup(backup,password)).toBe(largest)
  await expect(encryptBackup('DeviceRail',largest+'a',password)).rejects.toThrow(/8 MiB/)
  expect(() => decodeTransfer('DeviceRail',Buffer.from(largest+'a'))).toThrow(/8 MiB/)
  expect(() => parse({...file,ciphertext:Buffer.alloc(limit+1).toString('base64')})).toThrow()
  const oversized = JSON.stringify(file).padEnd(11*1024*1024+1)
  expect(() => decodeTransfer('PostRail',Buffer.from(oversized))).toThrow(/11 MiB/)
})
