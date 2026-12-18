import { ActionButton } from '../components/ActionButton'
import {Download, Upload} from 'lucide-react'
import {useState} from 'react'
import {tr} from '../../shared/locale'
import {BackupExport} from '../components/BackupPassword'
import {useBackupImport} from '../components/useBackupImport'
import {deviceError, type DeviceRailController} from './useDeviceRail'

export function DeviceTransfer({rail, reportError}:{rail:DeviceRailController; reportError:(error:string)=>void}) {
  const api = window.deviceRail
  const devices = rail.snapshot.devices
  const [exporting,setExporting] = useState(false)
  const {pick,picking,prompt,result} = useBackupImport(api && {
    open:api.openDeviceImport, apply:api.applyDeviceImport, cancel:api.cancelDeviceImport,
  },{
    legacyTitle:tr("장비 JSON 가져오기"),
    overwrite:tr("SSH 주소와 포트가 같은 장비의 설정과 매크로를 덮어씁니다."),
  },cause=>reportError(deviceError(cause)),rail.reload)
  return <>
    {result}
    <ActionButton size="compact" className="workrail-control" disabled={!api || !rail.ready || picking}
      onClick={()=>{reportError(''); void pick()}}>
      <Upload size={14} aria-hidden="true"/>{tr("JSON 가져오기")}</ActionButton>
    <ActionButton size="compact" className="workrail-control" disabled={!api || !devices.length || picking}
      onClick={()=>{reportError(''); setExporting(true)}}>
      <Download size={14} aria-hidden="true"/>{tr("JSON 내보내기")}</ActionButton>
    {exporting && api && <BackupExport title={tr("DeviceRail 전체 백업")}
      summary={tr("장비 {0}대와 매크로 {1}개를 암호화합니다.",devices.length,devices.reduce((sum,device)=>sum+device.macros.length,0))}
      details={tr("SSH 인증 정보와 시작 파일은 제외됩니다.")}
      onExport={api.exportDevices} onClose={()=>setExporting(false)}/>}
    {prompt}
  </>
}
