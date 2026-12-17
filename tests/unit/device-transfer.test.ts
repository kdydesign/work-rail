import {mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {afterEach, beforeEach, expect, it} from 'vitest'
import {DeviceStore} from '../../src/main/devicerail/store'
import * as transfer from '../../src/main/devicerail/transfer'
import type {RailDevice} from '../../src/shared/device-rail'

const device: RailDevice = {id:'local-id', name:'검증', host:'test.example', port:22,
  favorite:true, alertsEnabled:true, service:{kind:'tcp',port:443}, location:'복도', description:'장비',
  macros:[{id:'local-macro', name:'상태', commands:' pwd\nls  '}]}
let profile: string
let store: DeviceStore
beforeEach(() => {
  profile = mkdtempSync(join(tmpdir(), 'device-transfer-'))
  store = new DeviceStore(profile)
})
afterEach(() => { store.close(); rmSync(profile, {recursive:true, force:true}) })

it('exports an explicit portable schema and preserves body whitespace while excluding private data', () => {
  const privateDevice = {...device, services:[
    {id:'local-service',name:'API',check:{kind:'tcp' as const,port:443,private:'SENSITIVE'},alertsEnabled:false},
    {id:'local-queue',name:'작업 큐',check:{kind:'http' as const,url:'https://test.example/health'},alertsEnabled:true},
  ], password:'SENSITIVE', knownHost:'SENSITIVE',
    service:{kind:'tcp' as const, port:443, private:'SENSITIVE'},
    macros:[{...device.macros[0], startup:{id:'SENSITIVE',name:'SENSITIVE'}, output:'SENSITIVE'}]}
  const json = transfer.encodeDevices([privateDevice])
  expect(json).not.toMatch(/local-id|local-macro|local-service|local-queue|SENSITIVE/)
  expect(JSON.parse(json)).toEqual({version:2,devices:[{name:'검증',host:device.host,port:22,services:[
    {name:'API',check:{kind:'tcp',port:443},alertsEnabled:false},
    {name:'작업 큐',check:{kind:'http',url:'https://test.example/health'},alertsEnabled:true},
  ],
    favorite:true,alertsEnabled:true,location:'복도',description:'장비',
    macros:[{name:'상태',commands:' pwd\nls  ',requiresStartup:true}]}]})
  const [imported] = transfer.decodeDevices(json)
  expect(imported.services).toEqual([
    {id:expect.any(String),name:'API',check:{kind:'tcp',port:443},alertsEnabled:false},
    {id:expect.any(String),name:'작업 큐',check:{kind:'http',url:'https://test.example/health'},alertsEnabled:true},
  ])
  expect(imported.services?.[0].id).not.toBe('local-service')
  expect(imported.macros[0]).toMatchObject({requiresStartup:true,commands:' pwd\nls  '})
  expect(imported.macros[0].id).not.toBe('local-macro')
  expect(imported.macros[0]).not.toHaveProperty('startup')
})

it('overwrites by normalized SSH endpoint even if renamed, adds new and keeps local-only registrations',()=>{
  const keep = store.save({...device,id:'',port:24})
  const existing = store.save({...device,id:'',name:'Old',host:'TEST.Example.',macros:[]})
  const json = transfer.encodeDevices([device,{...device,name:'다른 장비',port:23}])
  const changes = transfer.mergeDevices(transfer.decodeDevices(json),store.read())
  expect(changes.map(row=>row.id)).toEqual([existing.id,''])
  store.saveBatch(changes)
  expect(store.read()).toMatchObject([keep,{id:existing.id,name:device.name,macros:[{commands:device.macros[0].commands}]},{port:23}])
  const ids=store.read().map(row=>row.id)
  store.saveBatch(transfer.mergeDevices(transfer.decodeDevices(json),store.read()))
  expect(store.read().map(row=>row.id)).toEqual(ids)
})

it('rejects the entire file on invalid rows, unknown fields, oversized data or invalid JSON', () => {
  const data = JSON.parse(transfer.encodeDevices([device]))
  const invalid = {...data.devices[0],port:100000}
  expect(()=>transfer.decodeDevices(JSON.stringify({...data,devices:[data.devices[0],invalid]}))).toThrow()
  for (const bad of [JSON.stringify({...data,version:3}), JSON.stringify({...data,devices:[{...data.devices[0], password:'secret'}]}),
    JSON.stringify({...data,devices:[{...data.devices[0], macros:[{name:'a',commands:'pwd',requiresStartup:'false'}]}]}),
    'invalid', ' '.repeat(transfer.maxTransferBytes + 1)]) {
    expect(()=>transfer.decodeDevices(bad)).toThrow()
  }
})

it('rolls back every write when a later registration fails during import', () => {
  const existing = store.save({...device,id:''})
  const db = new DatabaseSync(join(profile,'devicerail.sqlite'))
  db.exec("CREATE TRIGGER fail_insert BEFORE INSERT ON devices BEGIN SELECT RAISE(ABORT,'failed'); END")
  db.close()
  expect(() => store.saveBatch([{...existing,name:'교체'}, {...device,id:'',port:23}])).toThrow(/failed/)
  expect(store.read()).toEqual([existing])
})

it('pairs duplicate endpoints by unique names, independent of their order, and appends unambiguous additions',()=>{
  const other={...device,name:'같은 SSH의 다른 장비',macros:[{id:'another',name:'시간 확인',commands:'date'}]}
  const devices=transfer.decodeDevices(transfer.encodeDevices([device,other]))
  const saved=store.saveBatch(transfer.mergeDevices(devices,[]))
  const third={...devices[0],name:'new'}
  const changes=transfer.mergeDevices([devices[1],third,devices[0]],saved)
  expect(changes.map(row=>row.id)).toEqual([saved[1].id,'',saved[0].id])
  expect(changes[0].macros[0].commands).toBe('date')
  expect(transfer.mergeDevices([devices[0]],saved)[0].id).toBe(saved[0].id)
  expect(()=>transfer.mergeDevices([third],saved)).toThrow(/구분/)
  expect(()=>transfer.mergeDevices([devices[0],devices[0]],saved)).toThrow(/구분/)
  expect(()=>transfer.mergeDevices([devices[0]],[saved[0],{...saved[0],id:'other'}])).toThrow(/구분/)
})

it('bounds file size and avoids cartesian comparisons of large macros at a shared endpoint',()=>{
  const many=Array.from({length:64},(_,i)=>({...device,id:String(i),name:String(i),
    macros:[{...device.macros[0],commands:'x'.repeat(64*1024)}]}))
  const parsed=transfer.decodeDevices(transfer.encodeDevices(many))
  expect(transfer.mergeDevices(parsed,many).map(row=>row.id)).toEqual(many.map(row=>row.id))
  expect(()=>transfer.decodeDevices(JSON.stringify({version:1,devices:Array(5000).fill(null)}))).toThrow(/4096/)
})

it('imports v1 single-service devices and preserves the legacy alert preference', () => {
  const {id:_id,macros:_macros,...legacy} = device
  const empty = {...legacy,name:'서비스 없음',port:23,alertsEnabled:false,service:{kind:'none'}}
  const [migrated, unconfigured] = transfer.decodeDevices(JSON.stringify({version:1,devices:[
    {...legacy,macros:[]},{...empty,macros:[]},
  ]}))
  expect(migrated).toMatchObject({alertsEnabled:true,services:[
    {id:expect.any(String),name:'제품 서비스',check:{kind:'tcp',port:443},alertsEnabled:true},
  ]})
  expect(unconfigured).toMatchObject({alertsEnabled:false,services:[]})
})

it('replaces SSH alerts, service counts and alert settings with backup values', () => {
  const local = {...device,services:[
    {id:'local-alert',name:'기존 알림',check:{kind:'tcp' as const,port:443},alertsEnabled:true},
    {id:'local-api',name:'API',check:{kind:'tcp' as const,port:444},alertsEnabled:false},
  ]}
  const incoming = {...device,alertsEnabled:false,services:[
    {id:'incoming-api',name:'API',check:{kind:'tcp' as const,port:443},alertsEnabled:true},
  ]}
  const [updated]=transfer.mergeDevices(transfer.decodeDevices(transfer.encodeDevices([incoming])),[local])
  expect(updated).toMatchObject({id:local.id,alertsEnabled:false,services:[{name:'API',alertsEnabled:true}]})
})

it('rejects v2 services with duplicate names or local fields', () => {
  const portable = JSON.parse(transfer.encodeDevices([device]))
  const first = {name:'API',check:{kind:'tcp',port:5000},alertsEnabled:false}
  for (const services of [
    [first,{...first,name:' API '}],
    [{...first,id:'local'}],
    [{...first,check:{kind:'none'}}],
    [{...first,alertsEnabled:'true'}],
  ]) {
    portable.devices[0].services = services
    expect(()=>transfer.decodeDevices(JSON.stringify(portable))).toThrow()
  }
})
