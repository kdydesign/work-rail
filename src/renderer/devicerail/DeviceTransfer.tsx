import {PlanWarning} from '../components/StatusNotice'
import {useBackupPassword} from '../components/BackupPassword'
import {useBackupImport} from '../components/useBackupImport'
import { tr } from '../../shared/locale'
import {Download, Upload} from 'lucide-react'
import {useState} from 'react'
import type {RailDevice} from '../../shared/device-rail'
import type {DeviceImportPreview, DeviceImportReplacement, DeviceTransferApi} from '../../shared/device-transfer'
import {DeviceDialog} from './DeviceDialog'
import {endpoint} from './DeviceMacros'
import {deviceError, type DeviceRailController} from './useDeviceRail'

function ExportDialog({devices,api,onClose}:{devices:RailDevice[];api:DeviceTransferApi;onClose:()=>void}) {
  const [checked,setChecked] = useState<string[]>([])
  const [legacy,setLegacy] = useState(false)
  const password = useBackupPassword('create')
  function toggle(id:string) {
    setChecked(current => current.includes(id) ? current.filter(item => item !== id) : [...current,id])
  }
  const macroCount = devices.reduce((total,device)=>
    total + (checked.includes(device.id) ? device.macros.length : 0), 0)
  return <DeviceDialog showCloseButton title={tr("장비 JSON 내보내기")} confirm={tr("내보내기")}
    disabled={!checked.length || (!legacy && !password.valid)} onClose={onClose}
    onSubmit={() => api.exportDevices(checked,legacy ? {mode:'legacy'} : {mode:'encrypted',password:password.take()})}>
    <div className="reminder-options backup-modes">
      <label><input type="radio" name="export-mode" checked={!legacy} onChange={()=>setLegacy(false)}/>{tr("암호화 백업")}</label>
      <label><input type="radio" name="export-mode" checked={legacy} onChange={()=>{password.clear();setLegacy(true)}}/>{tr("구버전용 평문")}</label>
    </div>
    <p>{legacy ? tr("내보낼 장비를 선택하세요. 이 파일을 가져올 PC에는 WorkRail 1.8.0 이상이 필요합니다.")
      : tr("내보낼 장비를 선택하세요. 이 파일을 가져올 PC에는 WorkRail 2.4.0 이상이 필요합니다.")}</p>
    <div className="device-transfer-list">{devices.map(device =>
      <label key={device.id}><input type="checkbox" checked={checked.includes(device.id)} onChange={() => toggle(device.id)}/>
        <span>{device.name} · {endpoint(device.host,device.port)}</span>
      </label>)}</div>
    <PlanWarning>
      <strong>{legacy ? tr("선택한 장비의 매크로 {0}개와 서버 정보가 평문으로 저장됩니다.", macroCount)
        : tr("선택한 장비의 매크로 {0}개와 서버 정보를 암호화합니다.", macroCount)}</strong>
      <p>{tr("시작 파일과 SSH 인증 자료는 제외됩니다. 매크로 본문에 비밀번호나 API 키를 직접 입력했는지 확인하세요.")}</p>
    </PlanWarning>
    {!legacy && password.fields}
  </DeviceDialog>
}

export function DeviceTransfer({rail, reportError}:{rail:DeviceRailController; reportError:(error:string)=>void}) {
  const api = window.deviceRail
  const [exporting,setExporting] = useState(false)
  const [replacements,setReplacements] = useState<DeviceImportReplacement[]>([])
  const {pick,picking,prompt,preview,close,applied} = useBackupImport<DeviceImportPreview>(api && {
    open:api.previewDeviceImport, unlock:api.unlockDeviceImport, cancel:api.cancelDeviceImport,
  },cause=>reportError(deviceError(cause)))
  function openImport() {
    setReplacements([])
    reportError('')
    void pick()
  }
  const additions = preview?.rows.filter(row => !row.matches.length).length ?? 0
  return <>
    <button type="button" className="workrail-control" disabled={!api || !rail.ready || picking} onClick={openImport}>
      <Upload size={14} aria-hidden="true"/>{tr("JSON 가져오기")}</button>
    <button type="button" className="workrail-control" disabled={!api || !rail.snapshot.devices.length || picking}
      onClick={() => {reportError(''); setExporting(true)}}>
      <Download size={14} aria-hidden="true"/>{tr("JSON 내보내기")}</button>
    {exporting && api && <ExportDialog devices={rail.snapshot.devices} api={api} onClose={()=>setExporting(false)}/>}
    {prompt}
    {preview && api && <DeviceDialog showCloseButton title={tr("장비 JSON 가져오기")} confirm={tr("가져오기")}
      disabled={!!preview.errors.length || (!additions && !replacements.length)} onClose={close}
      onSubmit={async () => {
        await api.applyDeviceImport(preview.token,replacements)
        applied()
        await rail.reload()
      }}>
      <p>{tr("추가 {0}대 · 중복 {1}대 · 오류 {2}건", additions, preview.rows.length - additions, preview.errors.length)}</p>
      {preview.rows.length > additions && <p>{tr("중복 장비는 기본으로 건너뜁니다. 교체할 장비를 선택하세요.")}</p>}
      {!!preview.errors.length && <div role="alert" className="device-error">{preview.errors.map((error,index) => <p key={index}>{error}</p>)}</div>}
      <div className="device-transfer-list">{preview.rows.map((row,index) => <section key={index}>
        <p><strong>{row.name}</strong> · {endpoint(row.host,row.port)} {tr("· 서비스 {0}개 · 매크로 {1}개", row.serviceCount, row.macroCount)}</p>
        <p>{tr("SSH 알림")} {row.sshAlertsEnabled ? tr("켜짐") : tr("꺼짐")} {tr("· 서비스 알림")} {row.enabledServices.length ? row.enabledServices.join(', ') : tr("꺼짐")}</p>
        {row.matches.length ? row.matches.map(match => {
          const selected = replacements.find(choice => choice.deviceId === match.id)
          return <div key={match.id}>
            <label><input type="checkbox" checked={selected?.row === index}
              disabled={!!selected && selected.row !== index} onChange={() => setReplacements(current =>
                selected ? current.filter(choice => choice.deviceId !== match.id) : [...current,{row:index,deviceId:match.id}])}/>
              <span>{tr("‘{0}’ 장비 설정과 매크로 교체", match.name)}</span></label>
            {!!match.removedMacros.length && <p>{tr("교체 시 제거 ·")} {match.removedMacros.join(', ')}</p>}
            <p>{tr("교체 시 서비스 {0}개 → {1}개", match.serviceCount, row.serviceCount)}{match.sshAlertsEnabled !== row.sshAlertsEnabled && (tr(" · SSH 알림 {0}", match.sshAlertsEnabled ? tr("켜짐 → 꺼짐") : tr("꺼짐 → 켜짐")))}</p>
            {!!match.serviceAlertChanges.length && <p>{tr("서비스 알림 변경 ·")} {match.serviceAlertChanges.map(change =>
              `${change.name} ${change.alertsEnabled ? tr("켜짐") : tr("꺼짐")}`).join(', ')}</p>}
          </div>
        }) : <p>{tr("새 장비로 추가")}</p>}
      </section>)}</div>
    </DeviceDialog>}
  </>
}
