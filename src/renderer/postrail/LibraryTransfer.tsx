import {postRailDiagnostic} from '../../shared/postrail-display'
import {lockedSecretsMessage, secretNames} from '../../shared/postrail-secrets'
import {useBackupPassword} from '../components/BackupPassword'
import {useBackupImport} from '../components/useBackupImport'
import {PlanWarning} from '../components/StatusNotice'
import { tr } from '../../shared/locale'
import {useState} from 'react'
import type {PrLibrary} from '../../shared/postrail'
import type {PrExportOptions, PrExportVariable, PrImportPreview, PrImportRow} from '../../shared/postrail-transfer'
import {DeviceDialog} from '../devicerail/DeviceDialog'
import '../devicerail/devicerail.css'

const labels = {get group() { return tr("그룹") }, get environment() { return tr("환경") }, get request() { return tr("요청") }} as const

function Counters({row}:{row:PrImportRow}) {
  if (!row.localNext || !row.fileNext) return null
  const summarize=(values:NonNullable<PrImportRow['localNext']>)=>
    new Map(values.map(v=>[v.name,v.valueCount ? tr("값 목록")+' ('+v.valueCount+')' : v.next]))
  const local = summarize(row.localNext)
  const file = summarize(row.fileNext)
  return <table className="pr-transfer-counters"><caption>{tr("반복 키 설정")}</caption>
    <thead><tr><th>{tr("반복 키")}</th><th>{tr("현재 PC")}</th><th>{tr("파일")}</th></tr></thead>
    <tbody>{Array.from(new Set([...local.keys(),...file.keys()]),name=>
      <tr key={name}><th scope="row">{name}</th><td>{local.get(name) ?? '—'}</td><td>{file.get(name) ?? '—'}</td></tr>)}</tbody>
  </table>
}

function ExportDialog({library,onClose}:{library:PrLibrary;onClose:()=>void}) {
  const [mode,setMode] = useState<PrExportOptions['mode']>('team')
  const [selected,setSelected] = useState<PrExportVariable[]>([])
  const password = useBackupPassword('create')
  const locked = library.environments.some(env=>env.secretsLocked || env.passwordMigrationPending)
  const available = library.environments.map(env=>{
    const secrets = new Set(secretNames(env))
    return {id:env.id, name:env.name, names:Object.keys(env.variables).filter(name=>!secrets.has(name))}
  }).filter(env=>env.names.length)
  const included = selected.filter(item=>available.some(env=>env.id===item.environmentId && env.names.includes(item.name)))
  return <DeviceDialog showCloseButton title={tr("PostRail JSON 내보내기")} confirm={tr("내보내기")} onClose={onClose}
    disabled={mode==='backup' && (locked || !password.valid)}
    onSubmit={()=>mode==='backup' ? window.postRail!.exportLibrary({mode},password.take())
      : window.postRail!.exportLibrary({mode,includeVariables:included})}>
    <p>{tr("저장된 그룹")} {library.groups.length}{tr("개, 요청")} {library.requests.length}{tr("개, 환경")} {library.environments.length}{tr("개를 내보냅니다.")}</p>
    <div className="reminder-options backup-modes">
      <label><input type="radio" name="export-mode" checked={mode==='team'} onChange={()=>{password.clear();setMode('team')}}/>{tr("팀 공유용")}</label>
      <label><input type="radio" name="export-mode" checked={mode==='backup'} onChange={()=>setMode('backup')}/>{tr("전체 백업")}</label>
    </div>
    {mode==='backup' ? <>
      <p>{tr("비밀값, 직접 입력한 인증 정보와 첨부 경로를 포함해 전체 파일을 암호화합니다.")}</p>
      {locked ? <PlanWarning>{tr(lockedSecretsMessage)}</PlanWarning> : password.fields}
    </> : <>
      <p>{tr("선택한 변수 값만 포함합니다. 첨부 경로와 직접 입력한 로그인 정보는 제외됩니다. 공유 전에 요청 URL, 헤더와 본문을 확인하세요.")}</p>
      <PlanWarning>
        <p>{tr("비밀값은 변수 이름만 공유합니다.")}</p>
        {!!included.length && <strong>{tr("선택한 환경 변수 값 {0}개가 평문으로 저장됩니다.", included.length)}</strong>}
        <p>{tr("요청 본문과 반복 키의 값 목록에 비밀번호나 API 키를 직접 입력했는지 확인하세요.")}</p>
      </PlanWarning>
      {!!available.length && <div className="device-transfer-list">
        <strong>{tr("값을 포함할 환경 변수")}</strong>
        {available.map(env=><fieldset key={env.id}><legend>{env.name}</legend>
          {env.names.map(name=>{
            const matches = (item:PrExportVariable)=>item.environmentId===env.id && item.name===name
            return <label key={name}><input type="checkbox" checked={included.some(matches)} onChange={event=>{
              const checked = event.currentTarget.checked
              setSelected(previous=>checked ? [...previous,{environmentId:env.id,name}] : previous.filter(item=>!matches(item)))
            }}/>{name}</label>
          })}
        </fieldset>)}
      </div>}
    </>}
  </DeviceDialog>
}

export function LibraryTransfer({library}:{library:PrLibrary}) {
  const api = window.postRail
  const [exporting,setExporting] = useState(false)
  const [selected,setSelected] = useState(new Set<number>())
  const [error,setError] = useState('')
  const {pick,picking,prompt,preview,close,applied} = useBackupImport<PrImportPreview>(api && {
    open:api.previewImport, unlock:api.unlockImport, cancel:api.cancelImport,
  },cause=>setError(cause instanceof Error ? cause.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') : tr("JSON 파일을 열 수 없습니다.")))
  function openImport() {
    setError('')
    setSelected(new Set())
    void pick()
  }
  const count = library.groups.length+library.requests.length+library.environments.length
  const additions = preview?.rows.filter(row=>!row.existing).length ?? 0
  return <>
    <div className="pr-transfer-buttons">
      <button type="button" className="pr-setting-action" disabled={!api || picking} onClick={openImport}>{tr("JSON 가져오기")}</button>
      <button type="button" className="pr-setting-action" disabled={!api || !count || picking} onClick={()=>{setError('');setExporting(true)}}>{tr("JSON 내보내기")}</button>
    </div>
    {error && <p role="alert">{postRailDiagnostic(error)}</p>}
    {exporting && api && <ExportDialog library={library} onClose={()=>setExporting(false)}/>}
    {prompt}
    {preview && api && <DeviceDialog showCloseButton title={tr("PostRail JSON 가져오기")} confirm={tr("가져오기")} onClose={close}
      disabled={!!preview.errors.length || !(selected.size || additions)} onSubmit={async ()=>{
        await api.applyImport(preview.token,Array.from(selected,i=>({kind:preview.rows[i].kind,id:preview.rows[i].id})))
        applied()
      }}>
      <p>{tr("추가")} {additions}{tr("개 · 중복")} {preview.rows.length-additions}{tr("개 · 갱신")} {selected.size}{tr("개")}</p>
      {!!preview.errors.length && <div role="alert" className="device-error">{preview.errors.map(value=>postRailDiagnostic(value)).join(' ')}</div>}
      <div className="device-transfer-list">{preview.rows.map((row,i)=><section key={row.kind+'-'+row.id}>
        <strong>{labels[row.kind]} · {row.name}</strong>
        {row.existing ? <label><input type="checkbox" checked={selected.has(i)} onChange={event=>{
          const checked = event.currentTarget.checked
          setSelected(previous=>{
            const next = new Set(previous)
            if (checked) next.add(i)
            else next.delete(i)
            return next
          })
        }}/>{row.name} {tr("갱신")}{!selected.has(i) && tr(" · 건너뛰기")}</label> : <p>{tr("새 항목으로 추가")}</p>}
        {!!row.omittedVariables?.length && <p>{tr("빈 값으로 가져올 환경 변수")} · {row.omittedVariables.join(', ')}</p>}
        <Counters row={row}/>
        {row.paths?.map((path,i)=><p key={i}>{tr("첨부 경로 ·")} {path}</p>)}
      </section>)}</div>
    </DeviceDialog>}
  </>
}
