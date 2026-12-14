import {useId} from 'react'
import {Plus, X} from 'lucide-react'
import {tr} from '../../shared/locale'
import type {PrRepeatVariable} from '../../shared/postrail'
import {postRailDiagnostic} from '../../shared/postrail-display'

type Props={
  rows:PrRepeatVariable[]
  disabled:boolean
  issue:string
  onChange:(rows:PrRepeatVariable[])=>void
  onReload?:()=>void
}

export function RepeatFields({rows,disabled,issue,onChange,onReload}:Props) {
  const hint=useId()
  const index=rows.findIndex(row=>row.name==='index')
  const hasLists=rows.some(row=>row.values)
  return <div className="pr-counter-settings" role="group" aria-label={tr("반복 키 설정")}>
    <div className="pr-counter-heading">
      <div className="pr-counter-row pr-counter-head">
        <span>{tr("반복 키")}
          <button type="button" aria-label={tr("반복 키 추가")} disabled={disabled}
            onClick={()=>onChange([...rows,{name:'',next:'1'}])}><Plus size={13} aria-hidden="true"/><span>{tr("추가")}</span></button>
        </span>
        <span>{tr("방식")}</span>
        <span>{tr("다음 번호")}{hasLists && ' / '+tr("값 목록")}</span>
      </div>
    </div>
    <div className="pr-counter-rows pr-scroll">
      {rows.map((row,i)=>{
        const fixed=i===index
        const update=(next:PrRepeatVariable)=>onChange(rows.map((item,j)=>j===i ? next : item))
        return <div className="pr-counter-row" key={i}>
          <label className="pr-counter-key">
            <span aria-hidden="true">{'${'}</span>
            <input aria-label={tr("{0}행 반복 키",i+1)} value={row.name} readOnly={fixed} disabled={disabled}
              autoFocus={!row.name} spellCheck={false} onChange={e=>update({...row,name:e.target.value})}/>
            <span aria-hidden="true">{'}'}</span>
          </label>
          {fixed ? <span className="pr-counter-fixed">{tr("자동 증가")}</span> :
            <select aria-label={tr("{0}행 방식",i+1)} disabled={disabled} value={row.values ? 'list' : 'increment'}
              onChange={e=>update({name:row.name,next:'1',...(e.target.value==='list' ? {values:['']} : {})})}>
              <option value="increment">{tr("자동 증가")}</option>
              <option value="list">{tr("값 목록")}</option>
            </select>}
          {row.values ?
            <textarea aria-label={tr("{0}행 값 목록",i+1)} aria-describedby={hint} disabled={disabled} rows={2}
              wrap="off" spellCheck={false} value={row.values.join('\n')} onChange={e=>update({...row,values:e.target.value.split('\n')})}/> :
            <input aria-label={tr("{0}행 다음 번호",i+1)} value={row.next} inputMode="numeric" disabled={disabled}
              onChange={e=>update({...row,next:e.target.value})}/>}
          {!fixed && <button type="button" aria-label={tr("{0}행 반복 키 삭제",i+1)} disabled={disabled}
            onClick={()=>onChange(rows.filter((_,j)=>j!==i))}><X size={14} aria-hidden="true"/></button>}
        </div>
      })}
    </div>
    {hasLists && <span id={hint}>{tr("한 줄에 하나씩 입력하세요. 실행할 때마다 첫 줄부터 보냅니다.")}</span>}
    {onReload && <button type="button" disabled={disabled} onClick={onReload}>{tr("저장된 다음 번호 불러오기")}</button>}
    {issue && <span className="pr-error" role="alert">{postRailDiagnostic(issue)}</span>}
  </div>
}
