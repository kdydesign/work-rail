import { ActionButton } from './ActionButton'
import {Switch} from './ui/switch'
import {focusPopupChoice, PopupHeading} from './PopupHeading'
import { tr } from '../../shared/locale'
import {useId,useMemo,useRef,useState} from 'react'
import {Dialog} from 'radix-ui'
import {Upload,Download} from 'lucide-react'
import type {TimelineSnapshot,Result} from '../../shared/types'
import type {PlanImportPreview} from '../../shared/planrail-transfer'
import './plan-transfer.css'

interface Props {
  snapshot:TimelineSnapshot|null
  disabled:boolean
  apply:(token:string,ids:string[])=>Promise<Result<number>>
  notice:(message:string)=>void
  report:(message:string)=>void
}
export function PlanTransfer({snapshot,disabled,apply,notice,report}:Props) {
  const api=window.planTransfer
  const rowId=useId()
  const [preview,setPreview]=useState<PlanImportPreview|null>(null)
  const [exporting,setExporting]=useState(false)
  const [selected,setSelected]=useState<string[]>([])
  const [busy,setBusy]=useState(false)
  const lock=useRef(false)
  const trigger=useRef<HTMLElement|null>(null)
  const [error,setError]=useState('')
  const eligible=useMemo(()=>snapshot?.projects.filter(project=>project.sharing!=='member')??[],[snapshot])
  if (!api) return null
  const checked = new Set(selected)
  const counts=new Map<string,number>()
  if (exporting) for (const schedule of snapshot?.schedules??[])
    counts.set(schedule.projectId,(counts.get(schedule.projectId)??0)+1)
  const rows=preview?.rows??(exporting?eligible:[]).map(project=>({id:project.id,name:project.name,color:project.color,schedules:counts.get(project.id)??0,status:'export' as const}))
  async function pick(){
    if (!api || lock.current) return
    trigger.current=document.activeElement as HTMLElement
    lock.current=true
    setBusy(true)
    setError('')
    try {
      const result=await api.pickImport()
      if (!result.ok) {report(result.error.message);return}
      setPreview(result.data)
      setSelected(result.data?.rows.filter(row=>row.status==='new').map(row=>row.id)??[])
    } finally {lock.current=false;setBusy(false)}
  }
  function close(){
    if (preview) void api?.cancelImport(preview.token)
    setPreview(null)
    setExporting(false)
    setError('')
  }
  async function submit(){
    if (!api || lock.current || !selected.length) return
    lock.current=true
    setBusy(true)
    setError('')
    try {
      if (preview) {
        const result=await apply(preview.token,selected)
        if (!result.ok) {setError(result.error.message);return}
        notice(tr("프로젝트 {0}개를 가져왔습니다.", result.data))
      } else {
        const result=await api.exportProjects(selected)
        if (!result.ok) {setError(result.error.message);return}
        if (!result.data) return
        notice(tr("프로젝트 {0}개를 내보냈습니다.", selected.length))
      }
      close()
    } finally {lock.current=false;setBusy(false)}
  }
  const title=preview?tr("프로젝트 JSON 가져오기"):tr("프로젝트 JSON 내보내기")
  return <><div className="plan-transfer-tools">
    <ActionButton size="compact" className="workrail-control" aria-label={tr("JSON 가져오기")} disabled={disabled||busy} onClick={()=>void pick()}><Upload size={14}/><span>{tr("JSON 가져오기")}</span></ActionButton>
    <ActionButton size="compact" className="workrail-control" aria-label={tr("JSON 내보내기")} disabled={disabled||busy||!eligible.length}
      onClick={e=>{trigger.current=e.currentTarget;setSelected([]);setError('');setExporting(true)}}><Download size={14}/><span>{tr("JSON 내보내기")}</span></ActionButton>
  </div>
  <Dialog.Root open={!!preview||exporting} onOpenChange={open=>{if(!open && !lock.current)close()}}>
    <Dialog.Portal><Dialog.Overlay className="workrail-dialog-overlay"/><Dialog.Content className="workrail-dialog glass-popup plan-transfer-dialog"
      onOpenAutoFocus={focusPopupChoice}
      onCloseAutoFocus={event=>{event.preventDefault();trigger.current?.focus()}}>
      <PopupHeading closeLabel={tr("{0} 닫기", title)} onClose={close} disabled={busy}>
        <Dialog.Title>{title}</Dialog.Title>
      </PopupHeading>
      <div className="glass-popup-body planrail-scroll">
        <Dialog.Description>{preview?tr("가져올 프로젝트를 선택하세요. 기존 프로젝트는 선택한 경우에만 갱신합니다."):tr("내보낼 프로젝트를 선택하세요. 프로젝트와 소속 일정, 일정 알림 설정이 포함됩니다.")}</Dialog.Description>
        {rows.map((row,index)=><label className="plan-transfer-row" key={row.id}>
          {row.status==='export'&&<span className="color-dot" style={{backgroundColor:row.color}}/>}
          <span>{row.name}</span><small id={rowId+index}>{tr("일정 {0}개", row.schedules)}{preview&&' · '+(row.status==='existing'?(checked.has(row.id)?tr("갱신"):tr("건너뛰기")):row.status==='unavailable'?tr("편집 권한 없음"):tr("신규"))}</small>
          <Switch compact aria-label={row.name} aria-describedby={rowId+index}
            checked={checked.has(row.id)} disabled={disabled||busy||row.status==='unavailable'}
            onCheckedChange={include=>setSelected(include?[...selected,row.id]:selected.filter(id=>id!==row.id))}/>
        </label>)}
        {error&&<p role="alert">{error}</p>}
      </div>
      <div className="glass-popup-footer"><small>{tr("{0}개 선택", selected.length)}</small>
        <ActionButton className="workrail-control" disabled={busy} onClick={close}>{tr("닫기")}</ActionButton>
        <ActionButton variant="solid" className="workrail-control" disabled={busy||disabled||!selected.length} onClick={()=>void submit()}>{busy?tr("처리 중…"):preview?tr("가져오기"):tr("내보내기")}</ActionButton>
      </div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root></>
}
