import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import type {BrowserWindow} from 'electron'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {createDeviceService, type DeviceService} from '../../src/main/devicerail/service'
import {deviceTransferDialogs} from '../../src/main/devicerail/transfer-dialogs'
import type {RailDevice} from '../../src/shared/device-rail'

const picker = vi.hoisted(() => ({showSaveDialog:vi.fn(), showOpenDialog:vi.fn()}))
vi.mock('electron', () => ({dialog:picker}))
let profile:string
let service:DeviceService
let transfer:ReturnType<typeof deviceTransferDialogs>
let file:string
const allow = () => {}
const legacy = {mode:'legacy'}
const encrypted = {mode:'encrypted', password:' 비밀 백업 암호 '}
const input:RailDevice = {id:'',name:'장비',host:'127.0.0.1',port:12000,location:'', description:'',
  favorite:false,service:{kind:'none'},macros:[{id:'test',name:'확인',commands:'pwd'}]}

beforeEach(() => {
  profile = mkdtempSync(join(tmpdir(),'device-transfer-dialogs-'))
  service = createDeviceService(profile,allow)
  service.suspend()
  transfer = deviceTransferDialogs({} as BrowserWindow)
  file = join(profile, 'chosen.json')
  picker.showOpenDialog.mockReset().mockResolvedValue({canceled:false,filePaths:[file]})
  picker.showSaveDialog.mockReset().mockResolvedValue({canceled:false,filePath:file})
})
afterEach(() => {service.close(); rmSync(profile,{recursive:true,force:true})})

it('transfers only explicitly selected registered equipment and keeps imported commands inert through confirmation', async () => {
  const original = service.save(input).device
  service.save({...input, name:'다른 장비',port:12001})
  await expect(transfer.export(service,[original.id,'missing'],allow,legacy)).rejects.toThrow()
  expect(picker.showSaveDialog).not.toHaveBeenCalled()
  await transfer.export(service,[original.id],allow,legacy)
  const json = readFileSync(file,'utf8')
  expect(json).not.toContain('다른 장비')
  const data = JSON.parse(json)
  data.devices[0].macros = [{name:'디버그',commands:'',requiresStartup:true}]
  writeFileSync(file,JSON.stringify(data))
  const first = (await transfer.preview(service,allow))!
  if ('locked' in first) throw Error('Legacy JSON should not require a password')
  expect(first.rows[0].matches[0].removedMacros).toEqual(['확인'])
  expect(JSON.stringify(first)).not.toContain(profile)
  transfer.cancel(first.token)
  expect(() => transfer.apply(service,first.token,[{row:0,deviceId:original.id}])).toThrow()
  expect(service.snapshot().devices[0]).toEqual(original)

  const next = (await transfer.preview(service,allow))!
  transfer.apply(service,next.token,[{row:0,deviceId:original.id}])
  const updated = service.snapshot().devices[0]
  expect(updated.id).toBe(original.id)
  expect(updated.macros[0]).toMatchObject({requiresStartup:true,commands:''})
  expect(service.snapshot().macroState[original.id].runs).toEqual([])
  expect(() => service.runMacro(original.id,updated.macros[0].id)).toThrow(/시작 파일/)
  expect(() => transfer.apply(service,next.token,[{row:0,deviceId:original.id}])).toThrow()
})

it('rejects invalid UTF-8 and rechecks permissions when native dialogs return', async () => {
  writeFileSync(file,Buffer.from([0xc0,0x80]))
  await expect(transfer.preview(service,allow)).rejects.toThrow(/UTF-8/)
  const {device} = service.save(input)
  await expect(transfer.export(service,[device.id],() => {throw Error('blocked')},legacy)).rejects.toThrow('blocked')
  expect(readFileSync(file)).toEqual(Buffer.from([0xc0,0x80]))
})

it('never exports plaintext by default or on a missing or invalid password', async () => {
  const {device} = service.save(input)
  writeFileSync(file,'existing')
  for (const options of [undefined, null, {mode:'plain'}, {mode:'encrypted'}, {...legacy,password:'unexpected'},
    ...['1234567','        ','x'.repeat(1025),42].map(password => ({mode:'encrypted',password}))]) {
    await expect(transfer.export(service,[device.id],allow,options)).rejects.toThrow()
  }
  expect(picker.showSaveDialog).not.toHaveBeenCalled()
  expect(readFileSync(file,'utf8')).toBe('existing')
})

it('authenticates the original file and the exact password before previewing and committing the selected equipment', {timeout:15_000}, async () => {
  const {device} = service.save({...input,macros:[{id:'',name:'확인',commands:'echo private-command'}]})
  await transfer.export(service,[device.id],allow,encrypted)
  const json = readFileSync(file,'utf8')
  expect(json).not.toMatch(/private-command|127\.0\.0\.1|비밀 백업 암호/)
  service.remove(device.id)
  const locked = (await transfer.preview(service,allow))!
  expect(locked).toEqual({locked:true, token:expect.any(String)})
  expect(() => transfer.apply(service,locked.token,[])).toThrow()
  await expect(transfer.unlock(service,locked.token,encrypted.password.trim(),allow)).rejects.toThrow(/암호/)
  expect(service.snapshot().devices).toEqual([])

  writeFileSync(file,'{}')
  const preview = await transfer.unlock(service,locked.token,encrypted.password,allow)
  expect(preview.token).not.toBe(locked.token)
  expect(preview.rows).toMatchObject([{name:'장비',macroCount:1}])
  expect(JSON.stringify(preview)).not.toContain('private-command')
  expect(() => transfer.apply(service,locked.token,[])).toThrow()
  expect(service.snapshot().devices).toEqual([])
  transfer.apply(service,preview.token,[])
  expect(service.snapshot().devices).toMatchObject([{name:'장비',macros:[{commands:'echo private-command'}]}])
  expect(() => transfer.apply(service,preview.token,[])).toThrow()
})

it('does not revive a canceled import during key derivation or permit a concurrent operation', {timeout:15_000}, async () => {
  const {device} = service.save(input)
  const writing = transfer.export(service,[device.id],allow,encrypted)
  await expect(transfer.export(service,[device.id],allow,legacy)).rejects.toThrow()
  await writing
  const locked = (await transfer.preview(service,allow))!
  const unlocking = transfer.unlock(service,locked.token,encrypted.password,allow)
  await expect(transfer.unlock(service,locked.token,encrypted.password,allow)).rejects.toThrow()
  await expect(transfer.preview(service,allow)).rejects.toThrow()
  transfer.cancel(locked.token)
  await expect(unlocking).rejects.toThrow()
  await expect(transfer.unlock(service,locked.token,encrypted.password,allow)).rejects.toThrow()
  expect(() => transfer.apply(service,locked.token,[{row:0,deviceId:device.id}])).toThrow()
  expect(service.snapshot().devices).toEqual([device])
})

it('writes only ciphertext before the atomic rename and cleans up on revocation', async () => {
  const {device} = service.save(input)
  writeFileSync(file,'existing')
  let staged:string|undefined
  await expect(transfer.export(service,[device.id],() => {
    const temp = readdirSync(profile).find(name => name.endsWith('.tmp'))
    if (temp) {
      staged = readFileSync(join(profile,temp),'utf8')
      throw Error('blocked')
    }
  },encrypted)).rejects.toThrow('blocked')
  expect(staged).toBeTruthy()
  expect(staged).not.toMatch(/127\.0\.0\.1|장비|비밀 백업 암호/)
  expect(readdirSync(profile).some(name => name.endsWith('.tmp'))).toBe(false)
  expect(readFileSync(file,'utf8')).toBe('existing')
})
