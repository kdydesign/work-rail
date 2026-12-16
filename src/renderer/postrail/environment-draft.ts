import {tr} from '../../shared/locale'
import type {PrEnv, PrEnvSave} from '../../shared/postrail'
import {environmentLoginErrors, type LoginErrors} from '../../shared/postrail-environment'
import {isSensitiveVariable,secretNames} from '../../shared/postrail-secrets'
import {headerValues, loginObjectDraft, loginRowErrors, type DraftRow, type RowErrors} from './login-object-draft'

const blank: PrEnv = {id:'',name:'',variables:{},apiOrigin:'',loginUrl:'',loginHeaders:{},loginBody:'',
  tokenPath:'data.token',tokenHeader:'Authorization',tokenPrefix:'Bearer ',skipCertificateVerification:false,defaultUseAuth:true}

// storedAs identifies an untouched placeholder. A revealed value never becomes part of this draft.
export type VariableRow=DraftRow & {secret?:boolean,storedAs?:string}
export const protectedRow=(row:VariableRow)=>!!row.secret || !!row.storedAs || isSensitiveVariable(row.name.trim())
const emptyVariableRow=():VariableRow=>({id:0,name:'',value:''})

export function environmentDraft(environment = blank) {
  const secrets=new Set(secretNames(environment))
  const stored=new Set(environment.storedSecrets)
  const rows=Object.entries(environment.variables).map(([name,value],id):VariableRow=>({
    id,name,value:stored.has(name) ? '' : value,secret:secrets.has(name),storedAs:stored.has(name) ? name : undefined,
  }))
  return {
    key:environment.id || crypto.randomUUID(), environment, explicitOrigin:!!environment.apiOrigin,
    loginBody:loginObjectDraft(environment.loginBody,'loginBody'),
    loginHeaders:loginObjectDraft(JSON.stringify(environment.loginHeaders,null,2),'loginHeaders'),
    rows:!environment.id && !rows.length ? [emptyVariableRow()] : rows,
  }
}
export type EnvironmentDraft = ReturnType<typeof environmentDraft>

export const environmentLabel=(draft:EnvironmentDraft)=>draft.environment.name.trim() || tr("새 환경")

export function copyEnvironmentDraft(source:EnvironmentDraft, drafts:EnvironmentDraft[]):EnvironmentDraft {
  const rows=source.rows.map(row=>protectedRow(row) ? {...row,value:'',storedAs:undefined,secret:true} : row)
  const copy=structuredClone({...source,rows,environment:{...source.environment,variables:{}}})
  if (!copy.rows.length) copy.rows=[emptyVariableRow()]
  copy.key=crypto.randomUUID()
  copy.environment.id=''
  delete copy.environment.passwordMigrationPending
  delete copy.environment.storedSecrets
  delete copy.environment.secretsLocked
  const base=environmentLabel(source)+tr(" 복사본")
  const taken=new Set(drafts.map(environmentLabel))
  let name=base
  for (let index=2; taken.has(name); index++) name=base+' '+index
  copy.environment.name=name
  return copy
}

function enteredRows(draft:EnvironmentDraft) {
  return draft.rows.filter(row=>row.name!=='' || row.value!=='' || row.storedAs)
}

function draftContent(draft:EnvironmentDraft) {
  return JSON.stringify({...draft.environment,defaultUseAuth:draft.environment.defaultUseAuth!==false,
    skipCertificateVerification:!!draft.environment.skipCertificateVerification,
    explicitOrigin:draft.explicitOrigin,apiOrigin:draft.explicitOrigin ? draft.environment.apiOrigin : '',
    loginBody:draft.loginBody.text,loginHeaders:draft.loginHeaders.text,
    variables:enteredRows(draft).map(row=>[row.name,row.value,protectedRow(row),row.storedAs])})
}

export function draftChanged(draft:EnvironmentDraft, original?:EnvironmentDraft) {
  return draft!==original && (!original || draftContent(draft)!==draftContent(original))
}

export function checkDraft(draft:EnvironmentDraft) {
  const rowErrors:RowErrors={}
  const names=new Set<string>()
  const secrets:string[]=[]
  const keepSecrets:string[]=[]
  const variables=Object.fromEntries(enteredRows(draft).map(row=>{
    const name=row.name.trim()
    let error=''
    if (!name) error='변수 이름을 입력하세요.'
    else if (name==='index') error='예약된 변수 이름입니다.'
    else if (names.has(name)) error='같은 이름의 변수가 있습니다.'
    if (error) rowErrors[row.id]={field:'name',message:error}
    else if (row.storedAs && row.storedAs!==name) {
      rowErrors[row.id]={field:'value',message:'저장된 비밀값의 이름을 바꾸려면 값을 다시 입력하세요.'}
    } else if (row.storedAs) keepSecrets.push(name)
    if (protectedRow(row)) secrets.push(name)
    names.add(name)
    return [name,row.value]
  }))
  const env:PrEnv={...draft.environment,name:draft.environment.name.trim(),variables,loginUrl:draft.environment.loginUrl.trim(),
    apiOrigin:draft.explicitOrigin ? draft.environment.apiOrigin.trim() : '',
    loginBody:draft.loginBody.text,loginHeaders:headerValues(draft.loginHeaders)}
  delete env.storedSecrets
  delete env.secretsLocked
  if (secrets.length) env.secretNames=secrets
  else delete env.secretNames
  const save:PrEnvSave={environment:env}
  if (keepSecrets.length) save.keepSecrets=keepSecrets
  const errors:LoginErrors & {name?:string}=environmentLoginErrors(env)
  if (!env.name) errors.name='환경 이름을 입력하세요.'
  if (draft.explicitOrigin && !env.apiOrigin) errors.apiOrigin='토큰을 보낼 API 서버 주소를 입력하세요.'
  const loginErrors={
    loginBody:loginRowErrors(draft.loginBody.rows,'loginBody',variables,env.passwordMigrationPending),
    loginHeaders:loginRowErrors(draft.loginHeaders.rows,'loginHeaders',variables,env.passwordMigrationPending),
  }
  for (const key of ['loginBody','loginHeaders'] as const) {
    const issue=draft[key].parseError || Object.values(loginErrors[key])[0]?.message
    if (issue) errors[key]=issue
  }
  return {errors,rowErrors,loginErrors,save}
}
