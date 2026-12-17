import {createPostRailProtector} from '../fixtures/postrail-protector'
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {PostRailRunner} from '../../src/main/postrail/runner'
import {PostRailStore} from '../../src/main/postrail/store'
import {encodeLibrary, decodeLibrary, type PortableLibrary} from '../../src/main/postrail/transfer'

let protector:ReturnType<typeof createPostRailProtector>
let folder:string
let store:PostRailStore
beforeEach(()=>{
  protector=createPostRailProtector()
  folder=mkdtempSync(join(tmpdir(),'workrail-transfer-'))
  store=new PostRailStore(folder,protector)
})
afterEach(()=>{
  store.close()
  rmSync(folder,{recursive:true,force:true})
})
function source():PortableLibrary {
  const binaryFile={id:'selected',name:'sample.bin'}
  return {
    groups:[{id:'collection',name:'QA'}],environmentId:'qa',
    environments:[{id:'qa',name:'QA',variables:{password:'test-password',apiKey:'test-api-key'},apiOrigin:'',loginUrl:'https://api.test/login',
      loginHeaders:{'X-API-Key':'${apiKey}'},loginBody:'{"password":"${password}"}',tokenPath:'token',tokenPrefix:'Bearer ',tokenHeader:'Authorization',
      defaultUseAuth:false,skipCertificateVerification:true}],
    requests:[{id:'check',groupId:'collection',name:'QA',method:'POST',url:'https://api.test/send',body:'{}',headers:{Authorization:'test-auth'},
      useAuth:false,authMode:'inherit',favorite:true,nextIndex:'13',timeoutMs:5000,savedRepeatCount:'3',bodyMode:'multipart',binaryFile,
      repeatVariables:[{name:'index',next:'13'},{name:'sampleName',next:'-2'}],
      parts:[{kind:'file',name:'sample',enabled:true,value:'',mime:'',file:binaryFile}],
      attachments:[{...binaryFile,path:join(folder,binaryFile.name)}]}],
  }
}

it('keeps PUT and its body mode across backup, import and duplication',()=>{
  const data=source()
  data.requests[0].method='PUT'
  data.requests[0].savedRepeatCount=null
  const importedData=decodeLibrary(encodeLibrary(data))
  store.importLibrary(()=>importedData)
  const request=store.read().requests[0]
  expect(request).toMatchObject({method:'PUT',bodyMode:'multipart'})
  const copy=store.mutate({type:'request.duplicate',id:request.id,groupId:null}).requests.at(-1)!
  expect(copy).toMatchObject({method:'PUT',bodyMode:'multipart'})
})

it('restores file hints, explicit auth policy, favorites and named counters without granting local file access',async ()=>{
  const data=source()
  writeFileSync(data.requests[0].attachments[0].path!,'local fixture')
  const importedData=decodeLibrary(encodeLibrary(data))
  store.importLibrary(()=>importedData)
  expect(store.readTransfer()).toMatchObject(data)
  const request=store.read().requests[0]
  expect(request).not.toHaveProperty('attachments')
  expect(()=>store.openFile(request.id,request.binaryFile!)).toThrow('다시 선택')
  store.mutate({type:'request.save',request:{...request,name:'edited'}})
  const copy=store.mutate({type:'request.duplicate',id:request.id,groupId:null}).requests.at(-1)!
  expect(()=>store.openFile(copy.id,copy.binaryFile!)).toThrow('다시 선택')
  const path=join(folder,'replacement.bin')
  writeFileSync(path,'test bytes')
  const file=store.selectFile(request.id,path)
  store.mutate({type:'request.save',request:{...request,binaryFile:file,parts:request.parts!.map(part=>({...part,file}))}})
  expect(await (await store.openFile(request.id,file)()).text()).toBe('test bytes')
  const imported=store.readTransfer().requests[0]
  expect(imported.attachments).toEqual([{...file,path}])
  expect(imported.repeatVariables).toEqual(data.requests[0].repeatVariables)

  store.close()
  store=new PostRailStore(folder,protector)
  const sent:string[]=[]
  const runner=new PostRailRunner(store,()=>async(_url,init)=>{
    sent.push(await new Response(init.body).text())
    return new Response('ok')
  })
  try {
    const saved=store.read().requests[0]
    for (let run=0;run<2;run++) {
      runner.start({request:{...saved,bodyMode:'binary'},environmentId:'qa',count:'1'})
      await vi.waitFor(()=>expect(runner.state().phase).toBe('completed'))
    }
    expect(sent).toEqual(['test bytes','test bytes'])
  } finally {await runner.shutdown()}
})

it('exports reordered groups and appends new imported groups without moving existing groups',()=>{
  const [a,b] = ['A','B'].map(name=>store.mutate({type:'group.save',name}).groups.at(-1)!)
  store.mutate({type:'group.move',id:b.id,targetId:a.id})
  const backup = JSON.parse(encodeLibrary(store.readTransfer()))
  expect(backup.groups).toEqual([b,a])
  const renamed = {...a,name:'Updated'}
  const added = [{id:'d',name:'D'},{id:'c',name:'C'}]
  const file=JSON.stringify({...backup,groups:[...added,renamed]})
  store.importLibrary(()=>decodeLibrary(file))
  store.importLibrary(()=>decodeLibrary(file))
  expect(store.read().groups).toEqual([b,renamed,...added])
})

it('rolls back newly inserted groups, environments and files when applying a later row fails',()=>{
  const data=source()
  const duplicate={...data.requests[0],id:'oops'}
  data.requests.push(duplicate)
  const importedData=decodeLibrary(encodeLibrary(data))
  const db=new DatabaseSync(join(folder,'postrail.sqlite'))
  try {
    db.exec("CREATE TRIGGER reject_import BEFORE INSERT ON requests WHEN NEW.id='oops' BEGIN SELECT RAISE(ABORT, 'fixture'); END")
    const before=store.readTransfer()
    expect(()=>store.importLibrary(()=>importedData)).toThrow('fixture')
    expect(store.readTransfer()).toEqual(before)
    expect(db.prepare('SELECT COUNT(*) AS n FROM request_files').get()?.n).toBe(0)
  } finally {db.close()}
})

it('refuses to export an attachment path that could not be restored',()=>{
  const data=source()
  data.requests[0].attachments[0].path=join(folder,'bad\tdirectory','sample.bin')
  expect(()=>encodeLibrary(data)).toThrow(/경로/)
})

it('rejects dangling attachment grants, relative paths, invalid counters and repeated IDs before application',()=>{
  for (const corrupt of [
    (data:PortableLibrary)=>{data.requests[0].attachments=[]},
    (data:PortableLibrary)=>{data.requests[0].attachments[0].path='sample.bin'},
    (data:PortableLibrary)=>{data.requests[0].attachments[0].name='other.bin'},
    (data:PortableLibrary)=>{data.requests[0].nextIndex='16'},
    (data:PortableLibrary)=>{data.requests.push(data.requests[0])},
  ]) {
    const data=source()
    corrupt(data)
    expect(()=>store.importLibrary(()=>decodeLibrary(encodeLibrary(data)))).toThrow()
    expect(store.read().groups).toEqual([])
  }
})

it('rechecks the imported attachment before reserving the next multipart iteration',async()=>{
  const data=source()
  const path=data.requests[0].attachments[0].path!
  writeFileSync(path,'fixture')
  data.requests[0].parts!.push({kind:'text',name:'sampleName',value:'${sampleName}',mime:'',enabled:true})
  const importedData=decodeLibrary(encodeLibrary(data))
  store.importLibrary(()=>importedData)
  const transport=vi.fn(async()=>{
    if (transport.mock.calls.length===1) {
      rmSync(path)
      mkdirSync(path)
    }
    return new Response('ok')
  })
  const runner=new PostRailRunner(store,()=>transport)
  try {
    const imported=store.read().requests[0]
    for (const bodyMode of ['binary','multipart'] as const) {
      expect(()=>runner.start({request:{...imported,bodyMode},environmentId:'qa',count:'2'})).toThrow('파일을 다시 선택')
    }
    expect(transport).not.toHaveBeenCalled()
    expect(store.read().requests[0].repeatVariables).toEqual(imported.repeatVariables)
    const file=store.selectFile(imported.id,path)
    store.mutate({type:'request.save',request:{...imported,binaryFile:file,parts:imported.parts!.map(part=>part.kind==='file' ? {...part,file} : part)}})
    runner.start({request:store.read().requests[0],environmentId:'qa',count:'2'})
    await vi.waitFor(()=>expect(['failed','completed']).toContain(runner.state().phase))
    expect(transport).toHaveBeenCalledTimes(1)
    expect(runner.state().message).toContain('파일을 다시 선택')
    expect(store.read().requests[0].repeatVariables).toContainEqual({name:'sampleName',next:'-1'})
  } finally {await runner.shutdown()}
})


it('accepts legacy team templates and clears omitted variables on a matching environment update',()=>{
  const data=source()
  store.importLibrary(()=>data)
  const env=data.environments[0]
  env.variables={apiKey:'',password:'',BASE_URL:''}
  Object.assign(env,{omittedVariables:['apiKey','password','BASE_URL']})
  env.loginUrl='${BASE_URL}/login'
  env.apiOrigin='${BASE_URL}'
  const legacy=JSON.stringify({format:'PostRail',version:1,...data})
  store.importLibrary(()=>decodeLibrary(legacy))
  expect(store.read().environments[0].loginUrl).toBe('${BASE_URL}/login')
  expect(store.read().environments[0].variables).toEqual(env.variables)
  expect(store.read().environments[0]).not.toHaveProperty('omittedVariables')
  env.variables.password='not omitted'
  expect(()=>decodeLibrary(JSON.stringify({format:'PostRail',version:1,...data}))).toThrow()
})

it('preserves numeric precision and repeat placeholders in full backups',()=>{
  const data=source()
  const body='{"id":18014398509481983,"n":${index},"password":"literal","password":"${password}"}'
  data.requests[0].body=body
  expect(JSON.parse(encodeLibrary(data)).requests[0].body).toBe(body)
})

it('retains literal values and attachment paths in the encrypted backup payload',()=>{
  const data = source()
  const env = data.environments[0]
  env.loginHeaders = {'X-Login':'login-literal',Accept:'application/json'}
  const request = data.requests[0]
  request.headers = {'x-login':'request-header-literal',Accept:'application/json'}
  request.headerRows = [{enabled:false,name:'X-LOGIN',value:'disabled-literal'}]
  request.url += '?X-Login=url-literal'
  request.queryRows = [{name:'x-login',enabled:false,value:'query-literal',raw:'x-login=query-literal'}]
  request.queryRows.push({name:'q',enabled:true,value:'public',raw:'x-login=stale-literal'})
  request.body = '{"x-login":"body-literal"}'
  request.rawBody = '{"X-LOGIN":"raw-literal"}'
  request.pathValues = {'X-Login':'path-literal'}
  request.parts = [{name:'X-Login',enabled:true,value:'part-literal',kind:'text',mime:''}]
  request.formRows = [{name:'X-Login',enabled:true,value:'form-literal'}]
  const backup = JSON.parse(encodeLibrary(data))
  expect(backup.requests).toEqual(data.requests)
  expect(backup.environments[0].loginHeaders).toEqual(env.loginHeaders)
})

it('keeps ordered repeat lists in full backups',()=>{
  const data=source()
  const rows=data.requests[0].repeatVariables!
  rows.push({name:'name',next:'1',values:['test','service','test']},
    {name:'password',next:'1',values:['list-secret','another-secret','third-secret']})
  expect(decodeLibrary(encodeLibrary(data)).requests[0].repeatVariables).toEqual(rows)
})

it('rejects invalid repeat lists before applying an import',()=>{
  for (const row of [
    {name:'index',next:'13',values:['test']},
    ...[[],[1],[' '],['a\nb'],'abc',null].map(values=>({name:'name',next:'1',values})),
  ]) {
    const data=source()
    const json=JSON.parse(encodeLibrary(data))
    json.requests[0].repeatVariables[row.name==='index' ? 0 : 1]=row
    expect(()=>decodeLibrary(JSON.stringify(json))).toThrow()
  }
})

it('round-trips counters for other environments and retains original starting values',()=>{
  const data=source()
  data.environments.push({...data.environments[0],id:'dev',name:'Dev'})
  store.importLibrary(()=>data)
  expect(store.reserveVariables('check',['index','sampleName'],'dev')).toEqual({index:'1',sampleName:'-2'})
  store.reserveVariables('check',['index','sampleName'],'qa')
  const json=encodeLibrary(store.readTransfer())
  store.mutate({type:'request.delete',id:'check'})
  store.importLibrary(()=>decodeLibrary(json))
  expect(store.reserveVariables('check',['index','sampleName'],'qa')).toEqual({index:'14',sampleName:'-1'})
  expect(store.reserveVariables('check',['index','sampleName'],'dev')).toEqual({index:'2',sampleName:'-1'})
  const third=store.mutate({type:'env.save',environment:{...data.environments[0],id:'',name:'More'}}).environmentId!
  expect(store.reserveVariables('check',['index','sampleName'],third)).toEqual({index:'1',sampleName:'-2'})
})

it('rejects invalid, duplicate and unrelated counter overrides before import',()=>{
  const extra={environmentId:'dev',name:'index',next:'20'}
  for (const counters of [[extra,extra],[{...extra,environmentId:'qa'}],[{...extra,environmentId:'missing'}],
    [{...extra,name:'missing'}],[{...extra,next:'0.3'}],[{...extra,environmentId:null}]]) {
    const data=source()
    data.environments.push({...data.environments[0],id:'dev',name:'Dev'})
    data.requests[0].counters=counters
    expect(()=>decodeLibrary(encodeLibrary(data))).toThrow()
  }
})

it('backs up manually protected custom names and refuses locked or pending values',()=>{
  const data=source()
  const env=data.environments[0]
  env.variables.custom='test-tenant-123'
  env.secretNames=['custom']
  const restored=decodeLibrary(encodeLibrary(data)).environments[0]
  expect(restored.secretNames).toContain('custom')
  expect(restored.variables).toEqual(env.variables)
  env.secretsLocked=true
  expect(()=>encodeLibrary(data)).toThrow(/보호 저장소/)
  env.secretsLocked=false
  env.passwordMigrationPending=true
  expect(()=>encodeLibrary(data)).toThrow(/비밀번호/)
})

it('accepts old AUTH_URL templates and can restore even an environment requiring a new public origin',()=>{
  const data=source()
  const env=data.environments[0]
  env.variables.AUTH_URL='https://login.example.test'
  env.loginUrl='${AUTH_URL}/login'
  const plain=JSON.stringify({format:'PostRail',version:1,...data})
  expect(decodeLibrary(plain).environments[0].secretNames).not.toContain('AUTH_URL')
  env.secretNames=['AUTH_URL']
  expect(decodeLibrary(encodeLibrary(data)).environments[0].secretNames).toContain('AUTH_URL')
})

it('restores a shared login URL with a blank host and protected path variable',()=>{
  const data=source()
  const env=data.environments[0]
  Object.assign(env.variables,{BASE_URL:'https://login.example.test',tenant:'test-tenant-123'})
  env.loginUrl='${BASE_URL}/auth/${tenant}'
  env.secretNames=['tenant']
  env.variables.BASE_URL=''
  env.variables.tenant=''
  Object.assign(env,{omittedVariables:['BASE_URL','tenant']})
  expect(decodeLibrary(JSON.stringify({format:'PostRail',version:1,...data})).environments[0].loginUrl).toBe(env.loginUrl)
})
