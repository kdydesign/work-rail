import {lockedSecretsMessage} from '../../shared/postrail-secrets'
import {randomUUID} from 'node:crypto'
import {mapPathNames, postRailHeaderNameError, urlWithQuery} from '../../shared/postrail-parameters'
import {hasSecretOrigin, missingLoginSettings, requestAuthMode, usesEnvironmentLogin, validPostRailAuthMode, parsePostRailUrl, passwordUrlError, postRailHeaderValueError, resolvePostRailTokenOrigin} from '../../shared/postrail-environment'
import {PostRailRunError, requestOptions} from './request-options'
import {extendedBody, type BodyTemplate, type RenderText, type OpenFile} from './body'
import { isPostRailMethod, supportsPostRailBodyModes, type PrEnv, type PrLibrary, type PrRequest } from '../../shared/postrail'
import {bodyGenerator} from './generated'
import {indexBodyName,mapBareNumbers,numberConflictError,numberRangeError} from '../../shared/postrail-builtins'
import { postRailRepeatVariables, repeatListSize, validPostRailCount, type PrStart } from '../../shared/postrail-run'

export {PostRailRunError} from './request-options'

function invalid(message: string): never {
  throw new PostRailRunError(message)
}

type Variables = Record<string,string>
function substitute(template: string, variables: Variables, references:Set<string>): string {
  if (typeof template !== 'string') invalid('문자열 입력을 확인하세요.')
  return template.replace(/\$\{([^{}]*)\}/g, (_placeholder, name: string) => {
    if (name === 'index') invalid('index는 POST 본문의 문자열 값에서만 사용할 수 있습니다.')
    if (!Object.hasOwn(variables, name)) invalid('등록되지 않았거나 이 위치에서 사용할 수 없는 변수입니다.')
    references.add(name)
    return variables[name]
  })
}

function checkedTarget(address:string):URL {
  const url = parsePostRailUrl(address)
  if (typeof url === 'string') invalid(url)
  return url
}

function checkHeaderName(name:string) {
  const message=postRailHeaderNameError(name)
  if (message) invalid(message)
}

export function setHeader(headers: Headers, name: string, value: string) {
  checkHeaderName(name)
  if (headers.has(name)) invalid('동일한 이름의 요청 헤더가 이미 있습니다.')
  const error = postRailHeaderValueError(value)
  if (error) invalid(error)
  try { headers.set(name, value) } catch { invalid('HTTP 헤더 값을 확인하세요.') }
}

function prepareHeaders(definition: Variables, expand:(template:string)=>string) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) invalid('HTTP 헤더 목록을 확인하세요.')
  const headers = new Headers()
  for (const [name, value] of Object.entries(definition)) setHeader(headers, name, expand(value))
  return headers
}

// Node 24 supports source-aware JSON parsing and raw JSON numeric literals.
// The shared ES2022 TypeScript library predates these two runtime APIs.
const sourceJson = JSON as unknown as {
  parse(text:string, reviver:(key:string, value:unknown, context:{source:string}) => unknown):unknown
  rawJSON(source:string):object
}

function jsonTemplate(text:string, compile:(template:string)=>RenderText, numeric?: (name:string)=>void): (values:Variables)=>string|undefined {
  if (typeof text !== 'string') invalid('JSON 본문을 확인하세요.')
  if (!text.trim()) return () => undefined
  if (!text.trimStart().startsWith('{')) invalid('본문은 JSON 객체여야 합니다.')
  // Mark bare numeric values before parsing. A private, per-template key
  // prevents user objects and quoted placeholders from being interpreted as numbers.
  let marker:string|undefined
  if (numeric) text=mapBareNumbers(text,name=>{
    numeric(name)
    marker ??= randomUUID()
    return JSON.stringify({[marker]:name})
  })
  let object: unknown
  try {
    object = sourceJson.parse(text, (_key, value, context) =>
      typeof value === 'number' ? sourceJson.rawJSON(context.source) : value)
  } catch { invalid('본문에 올바른 JSON 객체를 입력하세요.') }
  const templates=new Map<string,RenderText>()
  return values=>JSON.stringify(object, (_key,value:unknown)=>{
    if (marker && value && typeof value==='object' && Object.hasOwn(value,marker)) {
      const key=(value as Record<string,string>)[marker]
      return Number(values[key] ?? 0)
    }
    if (typeof value!=='string') return value
    let render=templates.get(value)
    if (!render) {render=compile(value);templates.set(value,render)}
    return render(values)
  })
}

function withJsonHeader(headers: Headers, body: string | undefined) {
  if (body !== undefined && !headers.has('content-type')) headers.set('Content-Type', 'application/json')
}

export interface ConsentDestination {
  role:'request'|'login'
  origin:string
  variables:string[]
}

export interface HttpTarget {
  role:'request'|'login'
  url:string
}

export function prepareRun(input: PrStart, library: PrLibrary, defaultTimeoutMs: number, loggedIn: boolean, openFile?:OpenFile) {
  const request: PrRequest = structuredClone(input.request)
  const env: PrEnv | undefined = library.environments.find(item => item.id === input.environmentId)
  if (!env) invalid('대상 환경을 선택하세요.')
  if (env.secretsLocked) invalid(lockedSecretsMessage)
  if (!request || !isPostRailMethod(request.method) || typeof request.useAuth !== 'boolean' ||
      typeof request.name !== 'string' || typeof request.body !== 'string') invalid('요청 입력을 확인하세요.')
  if (request.authMode!==undefined && !validPostRailAuthMode(request.authMode)) invalid('요청 인증 설정을 확인하세요.')
  request.useAuth = usesEnvironmentLogin(requestAuthMode(request),env)
  if (!validPostRailCount(input.count) || (request.method !== 'POST' && input.count !== '1')) invalid('반복 횟수는 POST에만 사용할 수 있는 양의 정수입니다.')
  const timeoutMs = request.timeoutMs === null ? defaultTimeoutMs : request.timeoutMs
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) invalid('응답 대기 시간을 확인하세요.')
  Object.assign(request,requestOptions(request))
  const variables = env.variables
  const requestVariables = new Set<string>()
  const expandRequest = (template:string) => substitute(template,variables,requestVariables)
  const saved=library.requests.find(item=>item.id===request.id)
  const rows=request.method==='POST' ? postRailRepeatVariables(saved ?? request) : []
  // Reject stale totals before authentication. Only an explicit single send may take the first value.
  const listSize=repeatListSize(rows)
  if (listSize!==null && (request.savedRepeatCount!=null || input.count!=='1') && String(listSize)!==input.count) {
    invalid('반복 값 목록의 항목 수를 반복 횟수와 맞춰 주세요.')
  }
  const available=new Map(rows.map(row=>[row.name,row.values?.[0] ?? row.next]))
  const indexName=indexBodyName(rows,variables)
  const generators=new Map<string,()=>string>()
  function registerGenerator(name:string) {
    if (request.method!=='POST' || available.has(name) || Object.hasOwn(variables,name) || generators.has(name)) return
    const generate=bodyGenerator(name)
    if (generate) generators.set(name,generate)
    else if (name.startsWith('env_num_')) invalid(numberRangeError)
  }
  const used=new Set<string>()
  function compileBody(template:string):RenderText {
    if (available.has('index') && indexName==='env_index') template=template.replaceAll('${env_index}','${index}')
    const references=[...template.matchAll(/\$\{([^{}]*)\}/g)]
    for (const [,name] of references) registerGenerator(name)
    if (!references.some(([,name])=>available.has(name) || generators.has(name))) {
      const value=expandRequest(template)
      return ()=>value
    }
    // Resolve environment references once. Repeat values are literal text, never templates.
    const parts:(string|{name:string})[]=[]
    let end=0
    for (const match of references) {
      parts.push(template.slice(end,match.index))
      const name=match[1]
      if (available.has(name) || generators.has(name)) {used.add(name);parts.push({name})}
      else parts.push(expandRequest(match[0]))
      end=match.index!+match[0].length
    }
    parts.push(template.slice(end))
    return values=>parts.map(part=>typeof part==='string' ? part : values[part.name]).join('')
  }
  const expandUrl=(value:string,references=requestVariables)=>{
    if (value.includes('${password}')) invalid(passwordUrlError)
    return substitute(value,variables,references)
  }
  if (typeof request.url==='string' && hasSecretOrigin(request.url,env)) invalid('비밀값은 URL에 넣을 수 없습니다.')
  let address=request.url
  if (request.pathValues !== undefined) {
    const paths=request.pathValues
    address=mapPathNames(address,name=>{
      if (!Object.hasOwn(paths,name) || !paths[name]) invalid('경로 파라미터의 빈 값을 입력하세요.')
      const value=expandUrl(paths[name])
      if (!value || value==='.' || value==='..') invalid('경로 파라미터 값을 확인하세요.')
      return encodeURIComponent(value)
    })
  }
  // Preserve whole-template substitution for imported URLs. Structured rows encode
  // edited components independently while retaining each untouched source segment.
  const url = checkedTarget(request.queryRows === undefined ? expandUrl(address) : urlWithQuery(address,request.queryRows,expandUrl))
  const definition=request.headerRows === undefined ? request.headers :
    Object.fromEntries(request.headerRows.filter(r=>r.enabled).map(r=>[r.name,r.value]))
  const headers = prepareHeaders(definition, expandRequest)
  const jsonMode=!supportsPostRailBodyModes(request.method) || (request.bodyMode ?? 'json')==='json'
  let body:BodyTemplate
  if (jsonMode) {
    const render=jsonTemplate(request.method==='GET' ? '' : request.body,compileBody,request.method==='POST' ? name=>{
      registerGenerator(name)
      if (!generators.has(name)) invalid(numberConflictError)
      used.add(name)
    } : undefined)
    const initial=render(Object.fromEntries(available))
    withJsonHeader(headers,initial)
    body={render:used.size ? render : ()=>initial}
  } else body=extendedBody(request,headers,expandRequest,compileBody,openFile)
  if ((used.size>generators.size || input.count!=='1') && !saved) invalid('인덱스 또는 반복을 사용하려면 요청을 먼저 저장하세요.')
  const repeatLists:{name:string,values:string[]}[]=[]
  const counterNames:string[]=[]
  for (const {name,values} of rows) {
    if (!used.has(name)) continue
    if (values) repeatLists.push({name,values})
    else counterNames.push(name)
  }
  const httpTargets:HttpTarget[] = []
  const httpDisplay:string[] = []
  function recordHttp(role:HttpTarget['role'], target:URL, template:string) {
    if (target.protocol!=='http:') return
    httpTargets.push({role,url:target.href})
    // Show a literal route when available. Expanded path and query values may contain credentials.
    const literalPath = template.split(/[?#]/,1)[0].endsWith(target.pathname)
    httpDisplay.push(literalPath ? target.origin+target.pathname : target.origin)
  }
  const destinations:ConsentDestination[] = [{role:'request',origin:url.origin,variables:[...requestVariables].sort()}]
  recordHttp('request',url,request.url)
  let login: {url:string, headers:Headers, body:string | undefined} | undefined
  if (request.useAuth) {
    const missing=missingLoginSettings(env)
    if (missing) invalid(missing + '. 환경 관리에서 설정하거나 요청의 인증 없음으로 변경하세요.')
    const loginVariables = new Set<string>()
    const expandLogin = (template:string) => substitute(template,variables,loginVariables)
    if (hasSecretOrigin(env.loginUrl,env)) invalid('비밀값은 URL에 넣을 수 없습니다.')
    const loginUrl = checkedTarget(expandUrl(env.loginUrl,loginVariables))
    if (url.origin !== resolvePostRailTokenOrigin(env)) invalid('요청 주소가 환경에 지정한 토큰 수신 API 주소와 일치하지 않습니다.')
    checkHeaderName(env.tokenHeader)
    if (headers.has(env.tokenHeader)) invalid('인증 헤더와 같은 이름의 요청 헤더를 제거하세요.')
    if (!env.tokenPath.trim() || env.tokenPath.split('.').some(key => !key)) invalid('토큰 JSON 경로를 확인하세요.')
    // A cached token is usable only while its login settings still resolve, including a migrated password.
    const loginHeaders = prepareHeaders(env.loginHeaders, expandLogin)
    const loginBody = jsonTemplate(env.loginBody,template=>()=>expandLogin(template))({})
    // The remembered scope includes the next login even while a cached token is usable.
    destinations.push({role:'login',origin:loginUrl.origin,variables:[...loginVariables].sort()})
    if (!loggedIn) {
      recordHttp('login',loginUrl,env.loginUrl)
      withJsonHeader(loginHeaders, loginBody)
      login = { url:loginUrl.href, headers:loginHeaders, body:loginBody }
    }
  }
  return { request, env, timeoutMs, counterNames, repeatLists, generators, url:url.href, headers, body, login, httpTargets, httpDisplay, destinations, total:BigInt(input.count) }
}

export type PreparedRun = ReturnType<typeof prepareRun>
