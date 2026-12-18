import { ActionButton } from '../components/ActionButton'
import {postRailDiagnostic} from '../../shared/postrail-display'
import { tr } from '../../shared/locale'
import {useEffect,useId,useLayoutEffect,useRef,useState,type InputHTMLAttributes} from 'react'
import {Eye,EyeOff,Lock,LockOpen} from 'lucide-react'
import {isSensitiveVariable,lockedSecretsMessage} from '../../shared/postrail-secrets'
import {Icon} from '../components/Icon'
import {TemplateField} from './TemplateField'
import {protectedRow,type VariableRow} from './environment-draft'
import type {DraftRow, RowErrors} from './login-object-draft'

function VariableValue({row,environmentId,attributes,edit}:{
  row:VariableRow
  environmentId:string
  attributes:InputHTMLAttributes<HTMLInputElement>
  edit:(patch:Partial<VariableRow>)=>void
}) {
  const [show,setShow]=useState(false)
  const [revealed,setRevealed]=useState<string>()
  const [failed,setFailed]=useState(false)
  const name=row.name.trim() || tr('변수')
  const secret=protectedRow(row)
  const automatic=isSensitiveVariable(row.name.trim())
  const lockLabel=automatic ? tr('{0} 자동 보호',name) :
    secret ? tr('{0} 비밀값 보호 해제',name) : tr('{0} 비밀값으로 보호',name)
  const revealLabel=show ? tr('{0} 비밀값 숨기기',name) : tr('{0} 비밀값 10초간 표시',name)
  const visible=show && (!row.storedAs || revealed!==undefined)
  function hide() {
    setShow(false)
    setRevealed(undefined)
  }
  useEffect(()=>{
    if (!show) return
    let active=true
    const timer=window.setTimeout(hide,10_000)
    window.addEventListener('blur',hide)
    document.addEventListener('visibilitychange',hide)
    if (row.storedAs) {
      void window.postRail!.revealSecret(environmentId,row.storedAs).then(value=>{
        if (active) setRevealed(value)
      },()=>{
        if (active) {hide();setFailed(true)}
      })
    }
    return ()=>{
      active=false
      window.clearTimeout(timer)
      window.removeEventListener('blur',hide)
      document.removeEventListener('visibilitychange',hide)
    }
  },[show,environmentId,row.storedAs])
  return <>
    <input {...attributes} spellCheck={false} autoComplete="off" type={secret && !visible ? 'password' : 'text'}
      placeholder={row.storedAs ? '••••••••' : attributes.placeholder}
      value={visible && row.storedAs ? revealed : row.value} readOnly={visible && !!row.storedAs}
      onChange={event=>{hide();setFailed(false);edit({value:event.target.value,storedAs:undefined})}}/>
    <ActionButton size="compact" iconOnly className="pr-variable-icon" aria-pressed={secret} aria-label={lockLabel}
      title={!automatic && row.storedAs ? tr('보호를 해제하려면 값을 다시 입력하세요.') : lockLabel}
      disabled={automatic || !!row.storedAs} onClick={()=>{hide();edit({secret:!secret})}}>
      {secret ? <Lock size={15} aria-hidden="true"/> : <LockOpen size={15} aria-hidden="true"/>}
    </ActionButton>
    {secret && <ActionButton size="compact" iconOnly className="pr-variable-icon pr-secret-eye" aria-label={revealLabel} title={revealLabel}
      disabled={!row.value && (!row.storedAs || row.storedAs!==row.name.trim())}
      onClick={()=>{setFailed(false);if (show) hide();else setShow(true)}}>
      {show ? <EyeOff size={16} aria-hidden="true"/> : <Eye size={16} aria-hidden="true"/>}
    </ActionButton>}
    {failed && <small role="alert">{tr(lockedSecretsMessage)}</small>}
  </>
}

export function EnvironmentRows({label,rows,errors,onChange,environmentId,completeValues=false}:{
  label:string
  environmentId?:string
  completeValues?:boolean
  rows:VariableRow[]
  errors?:RowErrors
  onChange:(rows:VariableRow[])=>void
}) {
  const id=useId()
  const variable=environmentId!==undefined
  const focus=useRef<string|null>(null)
  const nameLabel=variable ? tr("이름") : tr("키")
  const addId=id+'-add'
  const nameId=(row:DraftRow)=>id+'-row-'+row.id
  useLayoutEffect(()=>{
    if (focus.current) document.getElementById(focus.current)?.focus()
    focus.current=null
  },[rows])
  function add() {
    const nextId=rows.reduce((next,row)=>Math.max(next,row.id+1),0)
    const row={id:nextId,name:'',value:''}
    focus.current=nameId(row)
    onChange([...rows,row])
  }
  function remove(index:number) {
    const next=rows[index+1] ?? rows[index-1]
    focus.current=next ? nameId(next) : addId
    onChange(rows.filter((_,i)=>i!==index))
  }
  function edit(index:number,patch:Partial<VariableRow>) {
    onChange(rows.map((row,i)=>i===index ? {...row,...patch} : row))
  }
  return <div className="pr-env-rows" data-variables={variable} role="group" aria-label={label+tr(" 표")}>
    <div className="pr-variable pr-variable-heading"><span>{nameLabel}</span><span>{tr("값")}</span></div>
    {rows.map((row,index)=>{
      const issue=errors?.[row.id]
      const descriptionId=nameId(row)+'-error'
      const prefix=variable ? label+' ' : label+' '+(index+1)+tr("행 ")
      const field=(key:'name'|'value',title:string) => {
        const attributes={id:key==='name' ? nameId(row) : undefined,'aria-label':prefix+title,placeholder:title,
          'aria-invalid':issue?.field===key,'aria-describedby':issue?.field===key ? descriptionId : undefined}
        const change=(value:string)=>edit(index,{[key]:value})
        if (variable && key==='value') return <VariableValue key={row.name} row={row} environmentId={environmentId}
          attributes={attributes} edit={patch=>edit(index,patch)}/>
        if (variable) return <input {...attributes} value={row.name} spellCheck={false}
          onChange={e=>edit(index,{name:e.target.value,secret:row.secret || (!!row.value && protectedRow(row))})}/>
        if (key==='name') return <textarea {...attributes} rows={1} wrap="off" value={row.name} spellCheck={false}
          onChange={e=>change(e.target.value)}/>
        return <TemplateField {...attributes} completeVariables={completeValues} multiline rows={1} value={row[key]} onValueChange={change}/>
      }
      const removeName=variable ? (row.name+tr(" 변수 삭제")).trim() : prefix+tr("삭제")
      return <div key={row.id} className="pr-variable">
        {field('name',nameLabel)}{field('value',tr("값"))}
        <ActionButton size="compact" iconOnly className="pr-variable-icon pr-variable-remove" aria-label={removeName} title={tr("행 삭제")}
          onClick={()=>remove(index)}><Icon name="trash"/></ActionButton>
        {issue && <small role="alert" id={descriptionId}>{postRailDiagnostic(issue.message)}</small>}
      </div>
    })}
    <ActionButton size="compact" iconOnly id={addId} className="pr-variable-icon" aria-label={label+tr(" 추가")} title={label+tr(" 추가")}
      onClick={add}><Icon name="plus"/></ActionButton>
  </div>
}
