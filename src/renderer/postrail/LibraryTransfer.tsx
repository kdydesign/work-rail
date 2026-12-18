import { ActionButton } from '../components/ActionButton'
import {useState} from 'react'
import {tr} from '../../shared/locale'
import type {PrLibrary} from '../../shared/postrail'
import {postRailDiagnostic} from '../../shared/postrail-display'
import {lockedSecretsMessage} from '../../shared/postrail-secrets'
import {BackupExport} from '../components/BackupPassword'
import {useBackupImport} from '../components/useBackupImport'
import '../devicerail/devicerail.css'

export function LibraryTransfer({library}:{library:PrLibrary}) {
  const api = window.postRail
  const [exporting,setExporting] = useState(false)
  const [error,setError] = useState('')
  const {pick,picking,prompt,result} = useBackupImport(api && {
    open:api.openImport, apply:api.applyImport, cancel:api.cancelImport,
  },{
    legacyTitle:tr("PostRail JSON 가져오기"),
    overwrite:tr("같은 ID의 그룹, 요청, 환경을 덮어씁니다."),
    legacyWarning:tr("구버전 팀 공유 파일에서 생략된 환경 변수의 기존 값이 비워질 수 있습니다."),
  },cause=>setError(cause instanceof Error ? cause.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : tr("JSON 파일을 열 수 없습니다.")))
  const {groups,requests,environments} = library
  const count = groups.length+requests.length+environments.length
  return <>
    <div className="pr-transfer-buttons">
      <ActionButton size="compact" className="pr-setting-action" disabled={!api || picking}
        onClick={()=>{setError(''); void pick()}}>{tr("JSON 가져오기")}</ActionButton>
      <ActionButton size="compact" className="pr-setting-action" disabled={!api || !count || picking}
        onClick={()=>{setError(''); setExporting(true)}}>{tr("JSON 내보내기")}</ActionButton>
    </div>
    {result}
    {error && <p role="alert">{postRailDiagnostic(error)}</p>}
    {exporting && api && <BackupExport title={tr("PostRail 전체 백업")}
      summary={tr("그룹 {0}개, 요청 {1}개, 환경 {2}개를 암호화합니다.",groups.length,requests.length,environments.length)}
      details={tr("비밀값과 첨부 경로가 포함됩니다. 첨부파일은 제외됩니다.")}
      blocked={environments.some(env=>env.secretsLocked || env.passwordMigrationPending) ? tr(lockedSecretsMessage) : undefined}
      onExport={api.exportLibrary} onClose={()=>setExporting(false)}/>}
    {prompt}
  </>
}
