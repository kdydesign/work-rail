import { ActionButton } from '../components/ActionButton'
import {useId,useState} from 'react'
import {Pencil, Plus, X} from 'lucide-react'
import {tr} from '../../shared/locale'
import type {PrRepeatVariable} from '../../shared/postrail'
import {postRailDiagnostic} from '../../shared/postrail-display'
import {Select} from '../components/Select'
import {RepeatValuesDialog} from './RepeatValuesDialog'

type Props={
  indexName?:string
  rows:PrRepeatVariable[]
  disabled:boolean
  issue:string
  onChange:(rows:PrRepeatVariable[])=>void
  onReload?:()=>void
}

export function RepeatFields({indexName='env_index',rows,disabled,issue,onChange,onReload}:Props) {
  const id=useId()
  const [editor,setEditor]=useState<{index:number,anchor:HTMLButtonElement}|null>(null)
  const modes=[{value:'increment',label:tr("자동 증가")},{value:'list',label:tr("값 목록")}]
  const index=rows.findIndex(row=>row.name==='index')
  const hasLists=rows.some(row=>row.values)
  return <div className="pr-counter-settings" role="group" aria-label={tr("반복 키 설정")}>
    <div className="pr-counter-heading">
      <div className="pr-counter-row pr-counter-head">
        <span>{tr("반복 키")}
          <ActionButton size="compact" aria-label={tr("반복 키 추가")} disabled={disabled}
            onClick={()=>onChange([...rows,{name:'',next:'1'}])}><Plus size={13} aria-hidden="true"/><span>{tr("추가")}</span></ActionButton>
        </span>
        <span>{tr("방식")}</span>
        <span>{tr("다음 번호")}{hasLists && ' / '+tr("값 목록")}</span>
      </div>
    </div>
    <div className="pr-counter-rows pr-scroll">
      {rows.map((row,i)=>{
        const fixed=i===index
        const countId=id+'-value-count-'+i
        const update=(next:PrRepeatVariable)=>onChange(rows.map((item,j)=>j===i ? next : item))
        return <div className="pr-counter-row" key={i}>
          <label className="pr-counter-key">
            <span aria-hidden="true">{'${'}</span>
            <input aria-label={tr("{0}행 반복 키",i+1)} value={fixed ? indexName : row.name} readOnly={fixed} disabled={disabled}
              autoFocus={!row.name} spellCheck={false} onChange={e=>update({...row,name:e.target.value})}/>
            <span aria-hidden="true">{'}'}</span>
          </label>
          {fixed ? <span className="pr-counter-fixed">{tr("자동 증가")}</span> :
            <Select size="compact" escapeClipping id={'pr-repeat-mode-'+id+i} label={tr("{0}행 방식",i+1)}
              disabled={disabled} value={row.values ? 'list' : 'increment'} options={modes}
              onChange={mode=>update({name:row.name,next:'1',...(mode==='list' ? {values:[]} : {})})}/>}
          {row.values ?
            <ActionButton variant="soft" size="compact" className="pr-values-edit" disabled={disabled} aria-haspopup="dialog"
              aria-label={tr("{0}행 값 목록 편집",i+1)} aria-describedby={row.values.length ? countId : undefined}
              onClick={event=>setEditor({index:i,anchor:event.currentTarget})}>
              <Pencil size={13} aria-hidden="true"/><span>{tr("값 목록 편집")}</span>
              {row.values.length>0 && <strong id={countId}>{tr("{0}개",row.values.length)}</strong>}
            </ActionButton> :
            <input aria-label={tr("{0}행 다음 번호",i+1)} value={row.next} inputMode="numeric" disabled={disabled}
              onChange={e=>update({...row,next:e.target.value})}/>}
          {!fixed && <ActionButton size="compact" iconOnly className="pr-counter-delete" aria-label={tr("{0}행 반복 키 삭제",i+1)} disabled={disabled}
            onClick={()=>onChange(rows.filter((_,j)=>j!==i))}><X size={14} aria-hidden="true"/></ActionButton>}
        </div>
      })}
    </div>
    {editor && rows[editor.index]?.values && <RepeatValuesDialog {...editor} rows={rows} disabled={disabled}
      onClose={()=>setEditor(null)} onApply={next=>{onChange(next);setEditor(null)}}/>}
    {onReload && <ActionButton size="compact" disabled={disabled} onClick={onReload}>{tr("저장된 다음 번호 불러오기")}</ActionButton>}
    {issue && <span className="pr-error" role="alert">{postRailDiagnostic(issue)}</span>}
  </div>
}
