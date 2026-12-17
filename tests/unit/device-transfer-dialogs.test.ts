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
const password=' 비밀 백업 암호 '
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

it('accepts legacy files only after confirmation and keeps imported commands inert',async()=>{
  const original=service.save(input).device
  const {encodeDevices}=await import('../../src/main/devicerail/transfer')
  const data=JSON.parse(encodeDevices([original]))
  data.devices[0].macros=[{name:'디버그',commands:'',requiresStartup:true}]
  writeFileSync(file,JSON.stringify(data))
  const first=(await transfer.open(service,allow))!
  expect(first).toEqual({locked:false,token:expect.any(String),fileName:'chosen.json'})
  transfer.cancel(first.token)
  await expect(transfer.apply(service,first.token,undefined,allow)).rejects.toThrow()
  expect(service.snapshot().devices[0]).toEqual(original)

  const next=(await transfer.open(service,allow))!
  await expect(transfer.apply(service,next.token,undefined,allow)).resolves.toEqual({added:0,updated:1})
  const updated=service.snapshot().devices[0]
  expect(updated.id).toBe(original.id)
  expect(updated.macros[0]).toMatchObject({requiresStartup:true,commands:''})
  expect(service.snapshot().macroState[original.id].runs).toEqual([])
  expect(()=>service.runMacro(original.id,updated.macros[0].id)).toThrow(/시작 파일/)
  await expect(transfer.apply(service,next.token,undefined,allow)).rejects.toThrow()
  const stale=(await transfer.open(service,allow))!
  service.save({...updated,name:'changed'})
  await expect(transfer.apply(service,stale.token,undefined,allow)).rejects.toThrow(/변경/)
})

it('rejects the whole import while a matching device is running a macro',async()=>{
  const device=service.save(input).device
  const {encodeDevices}=await import('../../src/main/devicerail/transfer')
  writeFileSync(file,encodeDevices([{...device,name:'updated'},{...device,port:12001}]))
  const pending=(await transfer.open(service,allow))!
  service.runMacro(device.id,device.macros[0].id)
  try {
    await expect(transfer.apply(service,pending.token,undefined,allow)).rejects.toThrow(/실행 중/)
    expect(service.snapshot().devices).toEqual([device])
  } finally {service.disconnect(device.id)}
})

it('rejects invalid UTF-8 and rechecks permissions when native dialogs return', async () => {
  writeFileSync(file,Buffer.from([0xc0,0x80]))
  await expect(transfer.open(service,allow)).rejects.toThrow(/UTF-8/)
  service.save(input)
  await expect(transfer.export(service,password,() => {throw Error('blocked')})).rejects.toThrow('blocked')
  expect(readFileSync(file)).toEqual(Buffer.from([0xc0,0x80]))
})

it('never exports plaintext by default or on a missing or invalid password', async () => {
  service.save(input)
  writeFileSync(file,'existing')
  for (const options of [undefined, null, {mode:'plain'}, {mode:'encrypted'}, {mode:'legacy'},
    ...['1234567','        ','x'.repeat(1025),42]]) {
    await expect(transfer.export(service,options,allow)).rejects.toThrow()
  }
  expect(picker.showSaveDialog).not.toHaveBeenCalled()
  expect(readFileSync(file,'utf8')).toBe('existing')
})

it('backs up all registrations and decrypts the original bytes once before saving all matches', {timeout:15_000}, async()=>{
  const {device}=service.save({...input,macros:[{id:'',name:'확인',commands:'echo private-command'}]})
  const other=service.save({...input,name:'두 번째',port:12001}).device
  await transfer.export(service,password,allow)
  expect(readFileSync(file,'utf8')).not.toMatch(/private-command|127\.0\.0\.1|비밀 백업 암호|두 번째/)
  service.remove(device.id)
  service.save({...other,name:'renamed'})
  const local=service.save({...input,name:'local',port:12002}).device
  const locked=(await transfer.open(service,allow))!
  expect(locked).toEqual({locked:true,token:expect.any(String),fileName:'chosen.json'})
  await expect(transfer.apply(service,locked.token,undefined,allow)).rejects.toThrow()
  await expect(transfer.apply(service,locked.token,password.trim(),allow)).rejects.toThrow(/암호/)
  expect(service.snapshot().devices.map(d=>d.name)).toEqual(['renamed','local'])
  const changed = service.save({...local,name:'new local name'}).device
  writeFileSync(file,'{}')
  await expect(transfer.apply(service,locked.token,password,allow)).resolves.toEqual({added:1,updated:1})
  expect(service.snapshot().devices).toMatchObject([{id:other.id,name:other.name},changed,{name:'장비',macros:[{commands:'echo private-command'}]}])
  await expect(transfer.apply(service,locked.token,password,allow)).rejects.toThrow()
})

it('does not revive a canceled import during key derivation or permit a concurrent operation', {timeout:15_000}, async () => {
  const {device}=service.save(input)
  const writing = transfer.export(service,password,allow)
  await expect(transfer.export(service,password,allow)).rejects.toThrow()
  await writing
  const locked = (await transfer.open(service,allow))!
  const unlocking = transfer.apply(service,locked.token,password,allow)
  await expect(transfer.apply(service,locked.token,password,allow)).rejects.toThrow()
  await expect(transfer.open(service,allow)).rejects.toThrow()
  transfer.cancel(locked.token)
  await expect(unlocking).rejects.toThrow()
  await expect(transfer.apply(service,locked.token,password,allow)).rejects.toThrow()
  expect(service.snapshot().devices).toEqual([device])
})

it('writes only ciphertext before the atomic rename and cleans up on revocation', async () => {
  service.save(input)
  writeFileSync(file,'existing')
  let staged:string|undefined
  await expect(transfer.export(service,password,() => {
    const temp = readdirSync(profile).find(name => name.endsWith('.tmp'))
    if (temp) {
      staged = readFileSync(join(profile,temp),'utf8')
      throw Error('blocked')
    }
  })).rejects.toThrow('blocked')
  expect(staged).toBeTruthy()
  expect(staged).not.toMatch(/127\.0\.0\.1|장비|비밀 백업 암호/)
  expect(readdirSync(profile).some(name => name.endsWith('.tmp'))).toBe(false)
  expect(readFileSync(file,'utf8')).toBe('existing')
})
