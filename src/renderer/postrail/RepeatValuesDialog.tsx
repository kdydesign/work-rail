import {useId,useLayoutEffect,useRef,useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {tr} from '../../shared/locale'
import type {PrRepeatVariable} from '../../shared/postrail'
import {repeatListSize} from '../../shared/postrail-run'
import {PostRailPopup} from './PostRailPopup'
import './repeat-values.css'

type Props={
  rows:PrRepeatVariable[]
  index:number
  anchor:HTMLButtonElement
  disabled:boolean
  onClose:()=>void
  onApply:(rows:PrRepeatVariable[])=>void
}

export function RepeatValuesDialog({rows,index,anchor,disabled,onClose,onApply}:Props) {
  const id=useId()
  const current=rows[index]
  const [values,setValues]=useState(()=>current.values?.length ? current.values : [''])
  const [submitted,setSubmitted]=useState(false)
  const [focusRow,setFocusRow]=useState<number|null>(null)
  const field=useRef<HTMLInputElement>(null)
  const draft=rows.map((row,i)=>i===index ? {...row,values} : row)
  const size=repeatListSize(draft)

  useLayoutEffect(()=>{
    if (focusRow===null) return
    field.current?.focus()
    field.current?.scrollIntoView({block:'nearest'})
    setFocusRow(null)
  },[focusRow])

  function apply() {
    if (disabled) return
    const firstEmpty=values.findIndex(value=>!value.trim())
    if (firstEmpty<0) return onApply(draft)
    setSubmitted(true)
    setFocusRow(firstEmpty)
  }

  return <PostRailPopup layout="values" title={tr("값 목록 편집")} titleDetail={current.name} anchor={anchor} onClose={onClose}>
    <form onSubmit={event=>{event.preventDefault();apply()}}>
      <div className="pr-value-row pr-value-head">
        <span>{tr("회차")}</span><span>{tr("전송할 값")}</span>
        <button type="button" aria-label={tr("값 추가")} disabled={disabled}
          onClick={()=>{setFocusRow(values.length);setValues([...values,''])}}><Plus size={15} aria-hidden="true"/></button>
      </div>
      <div className="pr-value-rows pr-scroll">
        {values.map((value,i)=>{
          const invalid=submitted && !value.trim()
          const errorId=id+'-error-'+i
          return <div className="pr-value-row" key={i}>
            <span aria-hidden="true">{i+1}</span>
            <input ref={focusRow===i ? field : undefined} value={value} disabled={disabled} spellCheck={false}
              aria-label={tr("{0}회차 전송할 값",i+1)} aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
              onChange={event=>setValues(values.map((item,j)=>i===j ? event.target.value : item))}/>
            <button type="button" aria-label={tr("{0}회차 값 삭제",i+1)} disabled={disabled || values.length===1}
              onClick={()=>{setFocusRow(Math.min(i,values.length-2));setValues(values.filter((_,j)=>i!==j))}}>
              <Trash2 size={14} aria-hidden="true"/>
            </button>
            {invalid && <small id={errorId} className="pr-error">{tr("값을 입력하세요.")}</small>}
          </div>
        })}
      </div>
      <div className="editor-actions">
        <output className="pr-leading">{typeof size==='number' ?
          <>{tr("적용 후")} <strong>{tr("{0}회 보내기",size)}</strong></> :
          <span className="pr-error">{size==='mismatch' ? tr("목록 개수 불일치") : tr("값 입력 필요")}</span>}
        </output>
        <button type="button" onClick={onClose}>{tr("닫기")}</button>
        <button type="submit" className="primary" disabled={disabled}>{tr("적용")}</button>
      </div>
    </form>
  </PostRailPopup>
}
