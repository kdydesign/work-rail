import {tr} from '../../shared/locale'
import {deviceServices, type NamedDeviceService, type RailDevice} from '../../shared/device-rail'
import {definition, DeviceInputError} from './store'

export const maxTransferBytes = 8 * 1024 * 1024
const maxDevices = 4096
const byteLimitError = '장비 JSON 파일은 8 MiB까지 지원합니다.'

function portableCheck(check:NamedDeviceService['check']):NamedDeviceService['check'] {
  return check.kind === 'http' ? {kind:'http',url:check.url} : {kind:'tcp',port:check.port}
}

function endpoint(device:RailDevice) {
  let host = device.host.toLowerCase().replace(/\.$/, '')
  if (host.includes(':')) {
    const [address, zone] = device.host.split('%')
    host = new URL('http://[' + address + ']/').hostname + (zone ? '%' + zone : '')
  }
  return host + ':' + device.port
}

export function encodeDevices(devices:RailDevice[]):string {
  checkCount(devices)
  const portable = devices.map(device => ({
    name:device.name, host:device.host, port:device.port,
    services:deviceServices(device).map(({name,check,alertsEnabled}) => ({name,check:portableCheck(check),alertsEnabled})),
    description:device.description, location:device.location, favorite:device.favorite, alertsEnabled:!!device.alertsEnabled,
    macros:device.macros.map(macro => ({name:macro.name, commands:macro.commands, requiresStartup:!!(macro.startup || macro.requiresStartup)})),
  }))
  const json = JSON.stringify({version:2, devices:portable}, null, 2) + '\n'
  if (Buffer.byteLength(json) > maxTransferBytes) throw new DeviceInputError(tr(byteLimitError))
  return json
}

function fields(input:unknown, keys:string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || keys.length !== Object.keys(input).length ||
      !keys.every(key => Object.hasOwn(input, key))) throw new DeviceInputError(tr("필수 항목 또는 필드 형식이 올바르지 않습니다."))
  return input as Record<string,unknown>
}

function readCheck(input:unknown) {
  const kind = (input as {kind?:unknown} | null)?.kind
  return fields(input, kind === 'http' ? ['kind','url'] : kind === 'tcp' ? ['kind','port'] : ['kind'])
}

function readServices(item:Record<string,unknown>, version:1|2) {
  if (version === 1) {
    const check = readCheck(item.service)
    if (check.kind === 'none') return []
    return [{id:'',name:'제품 서비스',check,alertsEnabled:item.alertsEnabled}]
  }
  if (!Array.isArray(item.services)) throw new DeviceInputError(tr("제품 서비스 목록을 확인하세요."))
  return item.services.map(input => {
    const {name,check,alertsEnabled} = fields(input, ['name','check','alertsEnabled'])
    if (typeof alertsEnabled !== 'boolean') throw new DeviceInputError(tr("서비스 알림 설정을 확인하세요."))
    return {id:'',name,check:readCheck(check),alertsEnabled}
  })
}

function portableDevice(input:unknown, version:1|2):RailDevice {
  const item = fields(input, ['name','host','port',version === 1 ? 'service' : 'services',
    'description','location','favorite','alertsEnabled','macros'])
  if (typeof item.alertsEnabled !== 'boolean') throw new DeviceInputError(tr("장비 알림 설정을 확인하세요."))
  if (!Array.isArray(item.macros)) throw new DeviceInputError(tr("매크로 목록을 확인하세요."))
  const macros = item.macros.map(input => {
    const {name,commands,requiresStartup} = fields(input, ['name','commands','requiresStartup'])
    if (typeof requiresStartup !== 'boolean') throw new DeviceInputError(tr("시작 파일 필요 여부를 확인하세요."))
    return {id:'',name,commands,...(requiresStartup ? {requiresStartup} : {})}
  })
  return definition({...item,id:'',macros,services:readServices(item,version)},true)
}

function checkCount(devices:unknown):asserts devices is unknown[] {
  if (!Array.isArray(devices) || !devices.length) throw new DeviceInputError(tr("가져올 장비 목록을 확인하세요."))
  if (devices.length > maxDevices) throw new DeviceInputError(tr("한 번에 가져올 수 있는 항목은 4096개입니다."))
}

export function decodeDevices(json:string):RailDevice[] {
  if (Buffer.byteLength(json) > maxTransferBytes) throw new DeviceInputError(tr(byteLimitError))
  let parsed:unknown
  try { parsed = JSON.parse(json.replace(/^\uFEFF/,'')) }
  catch { throw new DeviceInputError(tr("올바른 JSON 파일을 선택하세요.")) }
  const {version,devices} = fields(parsed,['version','devices'])
  if (version !== 1 && version !== 2) throw new DeviceInputError(tr("지원하지 않는 장비 JSON 버전입니다."))
  checkCount(devices)
  return devices.map((input,i)=>{
    try { return portableDevice(input,version) }
    catch (error) {
      const reason = error instanceof DeviceInputError ? error.message : tr("장비 형식을 확인하세요.")
      throw new DeviceInputError(tr("장비 {0} · ", i+1) + reason)
    }
  })
}

function groupBy(devices:RailDevice[],key:(device:RailDevice)=>string) {
  const groups = new Map<string,RailDevice[]>()
  for (const device of devices) {
    const value = key(device)
    const group = groups.get(value)
    if (group) group.push(device)
    else groups.set(value,[device])
  }
  return groups
}

export function deviceTargets(devices:RailDevice[]) {
  return groupBy(devices,endpoint)
}

// Portable files have no local IDs. Match all registrations before writing any,
// without comparing every pair of macros at a shared SSH endpoint.
export function mergeDevices(incoming:RailDevice[],current:RailDevice[]):RailDevice[] {
  const registered = deviceTargets(current)
  const matches = new Map<RailDevice,string>()
  for (const [address,rows] of deviceTargets(incoming)) {
    const local = registered.get(address)
    if (!local) continue
    if (rows.length === 1 && local.length === 1) {
      matches.set(rows[0],local[0].id)
      continue
    }
    const available = groupBy(local,device=>device.name)
    const ambiguous = (name:string) => new DeviceInputError(tr(
      "‘{0}’ 장비를 구분할 수 없습니다. 같은 주소와 포트를 사용하는 장비의 이름을 확인하세요.",name))
    let unmatched:RailDevice|undefined
    for (const [name,group] of groupBy(rows,device=>device.name)) {
      const same = available.get(name)
      if (!same) { unmatched = group[0]; continue }
      if (same.length !== 1 || group.length !== 1) throw ambiguous(name)
      matches.set(group[0],same[0].id)
      available.delete(name)
    }
    if (unmatched && available.size) throw ambiguous(unmatched.name)
  }
  return incoming.map(row=>({...row,id:matches.get(row) ?? ''}))
}
