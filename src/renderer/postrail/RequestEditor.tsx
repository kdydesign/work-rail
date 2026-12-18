import { Badge } from '../components/Badge'
import { ActionButton } from '../components/ActionButton'
import {Tabs} from '../components/Tabs'
import {Switch} from '../components/ui/switch'
import {postRailDiagnostic, postRailFileSelectionError} from '../../shared/postrail-display'
import { tr } from '../../shared/locale'
import {useEffect,useEffectEvent,useId,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {methodOptions} from './methods'
import type {PrField,PrMethod,PrRepeatVariable,PrRequest} from '../../shared/postrail'
import {environmentLoginErrors, missingLoginSettings, requestAuthMode, usesEnvironmentLogin} from '../../shared/postrail-environment'
import {pathNames,queryFromUrl,urlWithQuery} from '../../shared/postrail-parameters'
import {addressKeys,generatedBodyKey,indexBodyName,numberExamples,numberRange} from '../../shared/postrail-builtins'
import {postRailBusy,postRailRepeatVariables,repeatListSize,repeatVariablesError,usesPostRailBodyKey,validPostRailCount} from '../../shared/postrail-run'
import {CircleHelp,Save} from 'lucide-react'
import {Select} from '../components/Select'
import {Tooltip,TooltipContent,TooltipProvider,TooltipTrigger} from '../components/ui/tooltip'
import {EnvironmentVariables,TemplateField} from './TemplateField'
import {ParameterTable} from './ParameterTable'
import {bodyError,emptyField,RequestBody} from './RequestBody'
import {RepeatCount} from './RepeatCount'
import {RepeatFields} from './RepeatFields'
import {activeHeaders,headerIssue,mergeEnabled,parseRawHeaders,rawHeaders} from './header-fields'
import {checkAddress,checkHeaderVariables,variableIssue} from './request-fields'
import type {PostRailController} from './usePostRail'
import {changedAddress} from './request-address'
import './request-editor.css'

type Tab='params'|'body'|'headers'|'auth'
type Field=Tab|'url'|'timeout'
type Draft=Partial<PrRequest> & {rawText?:string,timeoutText?:string,repeatBase?:PrRepeatVariable[]}
type View={manualCount?:string,tab?:Tab,raw?:boolean,path?:boolean,pausedRepeat?:Pick<Draft,'savedRepeatCount'|'repeatVariables'|'repeatBase'>}
const tabs:Record<Tab,string>={get params() { return tr("파라미터") },get body() { return tr("본문") },get headers() { return tr("헤더") },get auth() { return tr("인증") }}
const empty:PrRequest={id:'',name:'',method:'GET',url:'',useAuth:false,body:'',headers:{},groupId:null,timeoutMs:null,nextIndex:'1',favorite:false}
function timeoutText(request:PrRequest) {return request.timeoutMs===null ? '' : String(request.timeoutMs/1000)}
function equivalent(a:unknown,b:unknown) {
  return a===b || (a!=null && b!=null && typeof a==='object' && typeof b==='object' && JSON.stringify(a)===JSON.stringify(b))
}

function BuiltinHelp({indexName}:{indexName:string}) {
  const title=tr('POST 본문 내장 변수')
  return <TooltipProvider delayDuration={150}><Tooltip>
    <TooltipTrigger asChild>
      <button className="pr-builtin-help" type="button" aria-label={title}><CircleHelp size={15} aria-hidden="true"/></button>
    </TooltipTrigger>
    <TooltipContent className="pr-builtin-tip" side="top" align="start" collisionPadding={10}>
      <strong>{title}</strong>
      <span><code>{'${'+indexName+'}'}</code>{tr('환경별 자동 증가 번호')}</span>
      {Object.entries(addressKeys).map(([key,type])=><span key={key}><code>{'${'+key+'}'}</code>
        {tr('매회 무작위 {0} 주소',type)}</span>)}
      {numberExamples.map(key=>{
        const {min,max}=numberRange(key)!
        return <span key={key}><code>{'${'+key+'}'}</code>{tr('{0}~{1} 무작위 정수',min,max)}</span>
      })}
      <small>{tr('JSON에서 따옴표로 감싸면 문자열로 전송합니다.')}</small>
    </TooltipContent>
  </Tooltip></TooltipProvider>
}

export function RequestEditor({postrail,request,active=true,onDirtyChange,onOpenEnvironment,onOpenConsole}:{
  postrail:PostRailController,request:PrRequest|null,active?:boolean,onDirtyChange?:(dirty:boolean)=>void,onOpenEnvironment?:()=>void,onOpenConsole?:()=>void
}) {
  const {library,run}=postrail
  const [drafts,setDrafts]=useState<Record<string,Draft>>({})
  const [views,setViews]=useState<Record<string,View>>({})
  const [saving,setSaving]=useState(false)
  const [focusField,setFocusField]=useState<Field|null>(null)
  const id=useId()
  const content=useRef<HTMLDivElement>(null)
  const fileCheck=useRef<{requestId:string,environmentId:string}|null>(null)
  useLayoutEffect(()=>{
    if (!focusField) return
    const target=document.getElementById(id+focusField) ?? content.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? content.current?.querySelector<HTMLElement>('button,input')
    target?.focus()
    setFocusField(null)
  },[focusField,id])
  const base=request ?? empty
  const draft=drafts[base.id]
  const viewKey=JSON.stringify([base.id,library.environmentId])
  const view=views[viewKey] ?? {}
  function viewAs(patch:typeof view) {
    setViews(prev=>({...prev,[viewKey]:{...prev[viewKey],...patch}}))
  }
  function edit(patch:Draft) {
    if (!request) return
    setDrafts(previous=>{
      const next={...previous[request.id],...patch}
      const defaults:Draft={...request,authMode:requestAuthMode(request),
        repeatVariables:postRailRepeatVariables(request),timeoutText:timeoutText(request),savedRepeatCount:request.savedRepeatCount ?? null}
      for (const key of Object.keys(patch) as (keyof Draft)[]) {
        if (equivalent(next[key],defaults[key]) || next[key]===undefined) delete next[key]
      }
      if (!next.repeatVariables) delete next.repeatBase
      return {...previous,[request.id]:next}
    })
  }
  // Request text is shared. Keep unfinished repeat edits with the environment they were made in.
  const priorEnvironment=useRef(library.environmentId)
  const repeatDrafts=useRef(new Map<string|null,Map<string,NonNullable<View['pausedRepeat']>>>())
  useLayoutEffect(()=>{
    const previous=priorEnvironment.current
    if (previous===library.environmentId) return
    priorEnvironment.current=library.environmentId
    const saved=new Map<string,NonNullable<View['pausedRepeat']>>()
    const next:Record<string,Draft>={}
    for (const [id,{repeatVariables,repeatBase,savedRepeatCount,...rest}] of Object.entries(drafts)) {
      if (repeatVariables || savedRepeatCount!==undefined) saved.set(id,{
        ...(repeatVariables && {repeatVariables,repeatBase}),...(savedRepeatCount!==undefined && {savedRepeatCount}),
      })
      if (Object.keys(rest).length) next[id]=rest
    }
    if (saved.size && library.environments.some(env=>env.id===previous)) repeatDrafts.current.set(previous,saved)
    for (const [id,repeat] of repeatDrafts.current.get(library.environmentId) ?? []) {
      next[id]={...next[id],...repeat}
    }
    repeatDrafts.current.delete(library.environmentId)
    setDrafts(next)
  },[library.environmentId])
  const priorRequests=useRef(library.requests)
  useEffect(()=>{
    const prior=priorRequests.current
    priorRequests.current=library.requests
    setDrafts(previous=>{
      const next={...previous}
      let changed=false
      for (const [id,draft] of Object.entries(previous)) {
        const saved=library.requests.find(r=>r.id===id)
        if (!saved) {delete next[id];changed=true}
        else if (prior.find(r=>r.id===id)?.url!==saved.url) {
          next[id]={...draft}
          delete next[id].url
          delete next[id].queryRows
          delete next[id].pathValues
          changed=true
        }
      }
      return changed ? next : previous
    })
  },[library.requests])
  const dirty=!!draft && Object.keys(draft).length>0
  useEffect(()=>{
    for (const [env,byRequest] of repeatDrafts.current) {
      for (const id of byRequest.keys()) if (!library.requests.some(r=>r.id===id)) byRequest.delete(id)
      if (!byRequest.size || !library.environments.some(item=>item.id===env)) repeatDrafts.current.delete(env)
    }
    onDirtyChange?.(repeatDrafts.current.size>0 || library.requests.some(r=>drafts[r.id] && Object.keys(drafts[r.id]).length>0))
  },[drafts,library.requests,library.environments,onDirtyChange])
  useEffect(()=>()=>onDirtyChange?.(false),[onDirtyChange])

  const rawText=draft?.rawText
  const input=useMemo(()=>{
    const {rawText:_raw,timeoutText:_seconds,repeatBase:_repeatBase,...changes}=draft ?? {}
    return {...base,...changes}
  },[base,draft])
  const environment=library.environments.find(e=>e.id===library.environmentId)
  const authMode=requestAuthMode(input)
  const useAuth=usesEnvironmentLogin(authMode,environment)
  const authLabel=useAuth ? tr("환경 로그인 사용") : tr("인증 없음")
  const rows=useMemo(()=>input.headerRows ?? Object.entries(input.headers).map(([name,value])=>({enabled:true,name,value})),[input.headerRows,input.headers])
  const raw=useMemo(()=>rawText ?? rawHeaders(rows),[rawText,rows])
  const parsed=useMemo(()=>rawText===undefined ? null : parseRawHeaders(rawText),[rawText])
  const headerRows=useMemo(()=>parsed && !parsed.error ? mergeEnabled(rows,parsed.rows) : rows,[rows,parsed])
  const headers=useMemo(()=>activeHeaders(headerRows),[headerRows])
  const tableIssue=headerIssue(headerRows)
  const mimeRow=headerRows.findIndex(row=>row.enabled && row.name.toLowerCase()==='content-type')
  const mime=headerRows[mimeRow]?.value ?? ''
  const seconds=draft?.timeoutText ?? timeoutText(base)
  const timeoutMs=seconds.trim() ? Math.round(Number(seconds)*1000) : null
  const invalidTimeout=timeoutMs!==null && (!/^\d+(?:\.\d{1,3})?$/.test(seconds.trim()) || timeoutMs<1 || timeoutMs>2147483647)
  const repeating=input.method==='POST' && input.savedRepeatCount!=null
  const repeatRows=postRailRepeatVariables(input)
  const listSize=repeating ? repeatListSize(repeatRows) : null
  const rawCount=!repeating ? '1' : listSize===null ? input.savedRepeatCount! : typeof listSize==='number' ? String(listSize) : ''
  const count=validPostRailCount(rawCount) ? BigInt(rawCount) : 0n
  const snapshot:PrRequest={...input,headers,timeoutMs,...(input.headerRows || parsed ? {headerRows} : {}),
    ...(repeating ? {savedRepeatCount:rawCount} : {})}
  const indexName=indexBodyName(repeatRows,environment?.variables)
  const indexed=useMemo(()=>usesPostRailBodyKey(input,key=>key==='index' || key===indexName),[input,indexName])
  const rowIssue=repeatVariablesError(repeatRows)
  const repeatIssue=listSize==='mismatch'
    ? repeatRows.filter(row=>row.values).map(row=>row.name+' '+tr('{0}개',row.values!.length)).join(' · ')+' — '+tr('목록마다 값의 개수를 맞춰 주세요.')
    : rowIssue
  const nextIndex=repeatRows.find(row=>row.name==='index')?.next
  function editCounters(repeatVariables:PrRepeatVariable[]) {
    const hasList=repeatVariables.some(row=>row.values)
    if (listSize===null && hasList) viewAs({manualCount:rawCount})
    edit({repeatVariables,repeatBase:draft?.repeatBase ?? postRailRepeatVariables(base),
      ...(!hasList && listSize!==null ? {savedRepeatCount:view.manualCount ?? '1'} : {})})
  }
  function pauseRepeat() {
    // Stash unfinished lists and the manual count separately from the derived run size.
    const incomplete=repeatIssue ? {repeatVariables:draft?.repeatVariables,repeatBase:draft?.repeatBase} : {}
    viewAs({pausedRepeat:{savedRepeatCount:input.savedRepeatCount,...incomplete}})
    edit({savedRepeatCount:null,...(repeatIssue ? {repeatVariables:undefined} : {})})
  }
  let range=''
  if (!count && listSize===null) range=tr("횟수는 양의 정수로 입력하세요.")
  else if (indexed && !repeatIssue && nextIndex) range=tr("인덱스 ")+nextIndex+(count>1n ? ' – '+(BigInt(nextIndex)+count-1n) : '')
  else if (repeating && count>1n && repeatRows.length===1) {
    const generated=usesPostRailBodyKey(input,key=>generatedBodyKey(key) && !Object.hasOwn(environment?.variables ?? {},key))
    range=generated ? tr("전송할 때마다 무작위 값 생성") : tr("같은 요청을 반복합니다.")
  }

  const tab=view.tab && !(view.tab==='body' && input.method==='GET') ? view.tab : input.method==='GET'?'headers':'body'
  const queryRows=useMemo(()=>input.queryRows ?? queryFromUrl(input.url),[input.queryRows,input.url])
  const paths=useMemo(()=>pathNames(input.url),[input.url])
  const pathIssue=(name:string)=>{
    if (!input.pathValues) return ''
    const value=Object.hasOwn(input.pathValues,name) ? input.pathValues[name] : ''
    return !value ? "경로 값 "+name+"을 입력하세요." : variableIssue(value,environment,'URL')
  }
  const badPath=paths.find(name=>pathIssue(name))
  const address=useMemo(()=>checkAddress(input.url,environment,input.queryRows),[input.url,environment,input.queryRows])
  const bodyIssue=useMemo(()=>bodyError(input,environment,mime),[input,environment,mime])
  const authIssue=useMemo(()=>{
    if (!useAuth) return ''
    return missingLoginSettings(environment) || (environment &&
      Object.values(environmentLoginErrors({...environment,passwordMigrationPending:false}))[0]) || ''
  },[environment,useAuth])
  const errors:Record<Field,string>={
    url:address.error,
    headers:parsed?.error || (tableIssue ? (tableIssue.index+1)+"행 · "+tableIssue.message : '') || checkHeaderVariables(headers,environment,useAuth),
    params:badPath ? pathIssue(badPath) : '',
    body:bodyIssue,
    auth:authIssue,
    timeout:invalidTimeout?"응답 대기 시간을 양수로 입력하세요(최대 2147483.647초).":'',
  }
  const sendError=request && postrail.sendError(request.id,library.environmentId)
  useEffect(()=>{
    if (!fileCheck.current || fileCheck.current.requestId!==base.id || fileCheck.current.environmentId!==library.environmentId) return
    if (sendError && postRailFileSelectionError(sendError.message)) {
      fileCheck.current=null
      setViews(previous=>({...previous,[viewKey]:{...previous[viewKey],tab:'body'}}))
      setFocusField('body')
    }
  },[sendError,base.id,library.environmentId])
  const busy=postRailBusy(run?.phase ?? 'idle')
  const choicesDisabled=busy || saving || postrail.submitting
  function fieldProps(field:Field) {
    return {id:id+field,'aria-invalid':!!request && !!errors[field],'aria-describedby':request && errors[field] ? id+field+'-error' : undefined}
  }
  function fieldError(field:Field) {
    return request && errors[field] ? <p id={id+field+'-error'} className="pr-error">{postRailDiagnostic(errors[field])}</p> : null
  }
  function changeRows(headerRows:PrField[]) {
    const originalHeaders=Object.entries(base.headers)
    const matchesLegacy=!base.headerRows && headerRows.length===originalHeaders.length &&
      headerRows.every((row,i)=>row.enabled && row.name===originalHeaders[i][0] && row.value===originalHeaders[i][1])
    edit({headerRows:matchesLegacy ? undefined : headerRows,rawText:undefined})
  }
  function changeMime(value:string) {
    if (mimeRow<0) changeRows([...headerRows,{enabled:true,name:'Content-Type',value}])
    else changeRows(value ? headerRows.map((row,i)=>i===mimeRow ? {...row,value} : row) : headerRows.filter((_,i)=>i!==mimeRow))
  }
  const saveBlocked=!!(parsed?.error || tableIssue) || invalidTimeout || !input.url.trim() || !count || !!repeatIssue
  async function save() {
    if (!request || saveBlocked || saving) return
    setSaving(true)
    try {
      if (await postrail.mutate({type:'request.content',request:snapshot,baseUrl:request.url,
        ...(draft?.repeatBase ? {baseRepeatVariables:draft.repeatBase} : {})})) setDrafts(previous=>{
        if (previous[request.id]!==draft) return previous
        const next={...previous}
        delete next[request.id]
        return next
      })
    } finally {setSaving(false)}
  }
  const saveChanges=useEffectEvent(()=>{if (dirty) void save()})
  useEffect(()=>{
    if (!active) return
    function shortcut(event:KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase()!=='s') return
      if (document.querySelector('dialog[open],[aria-modal="true"]')) return
      event.preventDefault()
      if (!event.repeat) saveChanges()
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[active])
  async function send() {
    if (!request || !environment || !count || repeatIssue || saving || busy || postrail.submitting) return
    const field=(Object.keys(errors) as Field[]).find(field=>errors[field])
    if (field) {
      if (field!=='url') viewAs({tab:field==='timeout'?'auth':field,...(field==='params'?{path:true}:{})})
      setFocusField(field)
      await postrail.invalidDraft(snapshot,environment.id,field,errors[field])
      return
    }
    let sending=snapshot
    if (draft?.repeatBase && draft.repeatVariables) {
      setSaving(true)
      try {
        const library=await postrail.mutate({type:'request.repeat',id:request.id,variables:draft.repeatVariables,baseRepeatVariables:draft.repeatBase})
        const saved=library?.requests.find(row=>row.id===request.id)
        if (!saved) return
        sending={...snapshot,repeatVariables:saved.repeatVariables,nextIndex:saved.nextIndex}
        setDrafts(previous=>{
          const remaining={...previous[request.id]}
          if (remaining.repeatVariables!==draft.repeatVariables) return previous
          delete remaining.repeatVariables
          delete remaining.repeatBase
          return {...previous,[request.id]:remaining}
        })
      } finally {setSaving(false)}
    }
    fileCheck.current={requestId:snapshot.id,environmentId:environment.id}
    if (await postrail.start(sending,environment.id,String(count))) fileCheck.current=null
  }

  return <EnvironmentVariables.Provider value={environment}>
    <div className="workrail-surface pr-compose">
      <div className="pr-request-name">
        {request && <span>{library.groups.find(g=>g.id===request.groupId)?.name ?? tr("미분류")} /</span>}
        <h1>{request?.name ?? tr("저장한 요청 없음")}</h1>
        {request && <button type="button" className="pr-auth-badge" onClick={()=>viewAs({tab:'auth'})}>
          <Badge size="compact" tone={useAuth ? 'shared' : 'neutral'}>{authLabel}</Badge>
        </button>}
        {dirty && <ActionButton variant="soft" size="compact" className="pr-save workrail-control" aria-keyshortcuts="Control+s Meta+s" disabled={saving || saveBlocked} onClick={()=>void save()}><Save size={14} aria-hidden="true"/>{saving?tr("저장 중…"):tr("변경 저장")}</ActionButton>}
      </div>
      <div className="pr-endpoint">
        <div className="pr-address">
          <div className="pr-method"><Select size="toolbar" escapeClipping label={tr("HTTP 메서드")} value={input.method} disabled={!request || choicesDisabled} options={methodOptions} onChange={value=>{
            const method=value as PrMethod
            if (method!=='POST' && repeating) pauseRepeat()
            edit({method})
            viewAs({tab:method==='GET'?'headers':'body'})
          }}/></div>
          {sendError && <TooltipProvider delayDuration={150}><Tooltip>
            <TooltipTrigger asChild><button type="button" className="pr-send-diagnostic" aria-label={tr("전송 오류 · console 열기")}
              aria-description={postRailDiagnostic(sendError.message)} onClick={onOpenConsole}>!</button></TooltipTrigger>
            <TooltipContent className="pr-send-tooltip" side="bottom" align="start" sideOffset={5}
              hideWhenDetached collisionPadding={{top:48,bottom:8,left:8,right:8}}>{postRailDiagnostic(sendError.message)}</TooltipContent>
          </Tooltip></TooltipProvider>}
          <TemplateField completeVariables {...fieldProps('url')} aria-label={tr("요청 URL")} value={input.url} disabled={!request || saving} onValueChange={url=>edit(changedAddress(input,url))}/>
        </div>
        {busy ? <ActionButton tone="danger" className="workrail-control" disabled={run?.phase==='stopping'} onClick={()=>void postrail.stop()}>
          {run?.phase==='stopping'?tr("중지 중…"):tr("중지")}</ActionButton> :
          <ActionButton variant="solid" className="workrail-control pr-send" onClick={()=>void send()}
            disabled={!request || !environment || !count || !!repeatIssue || saving || postrail.submitting || !postrail.available}>{repeating && count ? tr("{0}회 보내기", count):tr("보내기")}</ActionButton>}
      </div>
      {fieldError('url')}
      <div className="pr-options">
        {!environment && postrail.available && <span>{tr("오른쪽 아래 환경 관리에서 전송할 환경을 추가하세요.")}</span>}
        {request && input.method==='POST' && <span className="pr-repeat-toggle"><label>{tr("반복 보내기")}<Switch checked={repeating} disabled={choicesDisabled}
          onCheckedChange={enabled=>enabled ? edit(view.pausedRepeat ?? {savedRepeatCount:'1'}) : pauseRepeat()}/></label><BuiltinHelp indexName={indexName}/></span>}
        {listSize!==null ? <RepeatCount size={listSize}/> : repeating && <label>{tr("횟수")} <input inputMode="numeric" value={rawCount} aria-invalid={!count}
          aria-describedby={!count?id+'count-error':undefined} onChange={e=>edit({savedRepeatCount:e.target.value})}/></label>}
        {range && <span id={!count?id+'count-error':undefined}>{range}</span>}
        {busy && <span>{tr("{0} / {1}회 완료", run?.completed, run?.total)}</span>}
        {address.plaintext && <span className="pr-http">{tr("HTTP 평문 연결")}</span>}
      </div>
      {repeating && <RepeatFields indexName={indexName} key={viewKey} rows={repeatRows} disabled={choicesDisabled} issue={repeatIssue} onChange={editCounters}
        onReload={draft?.repeatBase && !equivalent(draft.repeatBase,postRailRepeatVariables(base)) ?
          ()=>edit({repeatVariables:undefined}) : undefined}/>}
    </div>
    <section className="workrail-surface pr-pane pr-request-pane" aria-label={tr("요청")}>
      <div className="pr-bar"><h2>{tr("요청")}</h2>
        <Tabs<Tab> className="pr-tabs" label={tr("요청 편집")} selected={tab} onSelect={key=>viewAs({tab:key})}
          items={(Object.keys(tabs) as Tab[]).map(id=>({id,label:tabs[id],disabled:!request || (input.method==='GET' && id==='body')}))}/>
        {environment && <small>{environment.name} · {run?.authenticatedEnvironmentIds.includes(environment.id)?tr("인증됨"):environment.loginUrl?tr("로그인 필요"):tr("로그인 미설정")}</small>}
      </div>
      <div className="pr-content pr-scroll" ref={content}>
        {!request ? <p>{tr("왼쪽 ＋에서 요청을 추가하세요.")}</p>
        : tab==='body' ? <RequestBody choicesDisabled={choicesDisabled} key={request.id} request={input} change={edit} mime={mime} changeMime={changeMime}
            headersInvalid={!!parsed?.error} explicitMime={mimeRow>=0} id={id+'body'} error={errors.body} fileError={sendError?.message ?? ''}/>
        : tab==='headers' ? <>
          <div className="pr-modes">
            <button aria-pressed={!view.raw} disabled={!!parsed?.error} onClick={()=>{if (parsed) changeRows(headerRows);viewAs({raw:false})}}>Key / Value</button>
            <button aria-pressed={!!view.raw} onClick={()=>{if (tableIssue && rawText===undefined) edit({rawText:raw});viewAs({raw:true})}}>raw</button>
          </div>
          {view.raw ? <TemplateField {...fieldProps('headers')} className="pr-raw-editor pr-scroll" multiline value={raw} aria-label={tr("raw 요청 헤더")}
            placeholder="Accept: application/json" onValueChange={rawText=>edit({rawText:rawText===rawHeaders(rows)?undefined:rawText})}/> :
            <ParameterTable choicesDisabled={choicesDisabled} key={request.id+'-headers'} entryRow rows={headerRows} label={tr("헤더")} newRow={emptyField} onChange={changeRows} issue={tableIssue}/>}
          {(!tableIssue || view.raw) && fieldError('headers')}
        </> : tab==='params' ? <>
          <div className="pr-modes">
            <button aria-pressed={!view.path} onClick={()=>viewAs({path:false})}>{tr("쿼리")}</button>
            <button aria-pressed={!!view.path} onClick={()=>viewAs({path:true})}>{tr("경로")}</button>
          </div>
          {view.path ? <div className="pr-field-list pr-scroll" role="region" aria-label={tr("경로")} tabIndex={paths.length ? 0 : undefined}>
            {paths.length ? paths.map(name=><label className="pr-path-field" key={name}>:{name}
              <TemplateField aria-label={name+tr(" 경로 값")} id={name===badPath?id+'params':undefined} aria-invalid={!!pathIssue(name)}
                value={input.pathValues && Object.hasOwn(input.pathValues,name) ? input.pathValues[name] : ''} onValueChange={value=>edit({pathValues:{...input.pathValues,[name]:value}})}/>
              {pathIssue(name) && <small className="pr-error">{postRailDiagnostic(pathIssue(name))}</small>}</label>)
              : <p>{tr("URL의 경로에 :id처럼 이름을 입력하세요.")}</p>}
          </div> :
            <ParameterTable choicesDisabled={choicesDisabled} key={request.id+'-query'} entryRow label={tr("쿼리")} rows={queryRows} newRow={emptyField} onChange={queryRows=>edit({
              queryRows:queryRows.length || base.queryRows ? queryRows : undefined,url:urlWithQuery(input.url,queryRows),
            })}/>}
        </> : <div className="pr-auth">
          <div role="group" aria-label={tr("이 요청의 인증")} className="pr-modes"><span>{tr("이 요청의 인증")}</span>
            <button aria-pressed={authMode==='inherit'} onClick={()=>edit({authMode:'inherit',useAuth:false})}>{tr("환경 설정 따르기")}</button>
            <button aria-pressed={authMode==='environment'} onClick={()=>edit({authMode:'environment',useAuth:true})}>{tr("환경 로그인 사용")}</button>
            <button aria-pressed={authMode==='none'} onClick={()=>edit({authMode:'none',useAuth:false})}>{tr("인증 없음")}</button>
          </div>
          <output aria-label={tr("현재 적용 결과")}>{tr("현재 적용 결과 ·")} {environment ? environment.name+' · '+authLabel : tr("환경 미선택")}</output>
          {!useAuth ? <p>{tr("환경 토큰을 보내지 않습니다. 직접 입력한 요청 헤더는 전송됩니다.")}</p> :
            errors.auth ? <div>{fieldError('auth')}<ActionButton size="compact" id={id+'auth'} onClick={onOpenEnvironment}>{tr("환경 관리 열기")}</ActionButton></div> :
            <p>{run?.authenticatedEnvironmentIds.includes(environment!.id)?tr("이 환경에 발급된 토큰을 재사용합니다."):tr("첫 전송 전에 이 환경의 로그인 요청으로 토큰을 발급받습니다.")}</p>}
          <label>{tr("응답 대기 시간(초)")}<input {...fieldProps('timeout')} inputMode="decimal" placeholder={tr("공통 기본값")} value={seconds}
            onChange={e=>edit({timeoutText:e.target.value})}/></label>
          {fieldError('timeout')}
        </div>}
      </div>
    </section>
  </EnvironmentVariables.Provider>
}
