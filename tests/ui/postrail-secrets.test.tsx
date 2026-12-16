import {act,fireEvent,render,screen,within} from '@testing-library/react'
import {afterEach,expect,it,vi} from 'vitest'
import type {PrEnv,PrLibrary,PrMutation} from '../../src/shared/postrail'
import {EnvironmentManagerButton} from '../../src/renderer/postrail/EnvironmentDialog'
import {Sidebar} from '../../src/renderer/postrail/Sidebar'

HTMLDialogElement.prototype.showModal ??= function () { this.open=true }
HTMLDialogElement.prototype.close ??= function () { this.open=false }

const base:PrEnv={id:'dev',name:'개발',variables:{tenant:'north'},apiOrigin:'',loginUrl:'',
  loginHeaders:{},loginBody:'{"site":"${tenant}"}',tokenPath:'token',tokenHeader:'Authorization',tokenPrefix:'Bearer '}
const saved:PrEnv={...base,variables:{tenant:''},secretNames:['tenant'],storedSecrets:['tenant']}
const click=(name:RegExp|string)=>fireEvent.click(screen.getByRole('button',{name}))
const tab=(name:string)=>fireEvent.click(screen.getByRole('tab',{name}))
const value=()=>screen.getByLabelText('변수 값')
const change=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}})
function controller(env:PrEnv) {
  const library:PrLibrary={requests:[],groups:[],environments:[env],environmentId:env.id}
  return {library,reloadLibrary:vi.fn(async()=>library),logout:vi.fn(),
    mutate:vi.fn(async (_cmd:PrMutation)=>library)}
}
function open(env:PrEnv) {
  const c=controller(env)
  render(<EnvironmentManagerButton postrail={c}/>)
  click('환경 관리')
  return c
}
afterEach(()=>{
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('saves a change to protection alone and masks the unsaved value in login previews',async()=>{
  const c=open(base)
  click(/tenant.*비밀값으로 보호/)
  expect(value()).toHaveAttribute('type','password')
  click(/tenant.*10초/)
  expect(value()).toHaveAttribute('type','text')
  fireEvent(window,new Event('blur'))
  expect(value()).toHaveAttribute('type','password')
  tab('로그인 설정')
  const login=screen.getByLabelText('로그인 본문 1행 값')
  const variable=within(login.parentElement!).getByText('${tenant}',{selector:'.pr-json-variable'})
  vi.spyOn(variable,'getBoundingClientRect').mockReturnValue(new DOMRect(10,20,40,18))
  fireEvent.mouseMove(login,{clientX:30,clientY:25})
  expect(screen.getByRole('tooltip')).toHaveTextContent('환경 변수 · ••••••••')
  expect(screen.getByRole('tooltip')).not.toHaveTextContent('north')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[{
    environment:{...base,secretNames:['tenant']},
  }]})
})

it('keeps a saved secret on environment rename even after a ten second reveal',async()=>{
  vi.useFakeTimers()
  const revealSecret=vi.fn(async()=>'stored-value')
  vi.stubGlobal('postRail',{revealSecret})
  const c=open(saved)
  expect(value()).toHaveValue('')
  expect(value()).toHaveAttribute('placeholder','••••••••')
  expect(revealSecret).not.toHaveBeenCalled()
  await act(async()=>click(/tenant.*10초/))
  expect(revealSecret).toHaveBeenCalledWith('dev','tenant')
  expect(value()).toHaveValue('stored-value')
  expect(value()).toHaveAttribute('type','text')
  act(()=>vi.advanceTimersByTime(10_000))
  expect(value()).toHaveAttribute('type','password')
  expect(value()).toHaveValue('')
  change('환경 이름','QA')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[{
    environment:{...base,name:'QA',variables:{tenant:''},secretNames:['tenant']},keepSecrets:['tenant'],
  }]})
})

it('ignores a late reveal after a replacement and never sends the old placeholder with it',async()=>{
  let resolve!:(value:string)=>void
  const pending=new Promise<string>(done=>{resolve=done})
  vi.stubGlobal('postRail',{revealSecret:()=>pending})
  const c=open(saved)
  click(/tenant.*10초/)
  change('변수 값','new-value')
  await act(async()=>resolve('old-value'))
  expect(value()).toHaveValue('new-value')
  expect(value()).toHaveAttribute('type','password')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[{
    environment:{...base,variables:{tenant:'new-value'},secretNames:['tenant']},
  }]})
})

it('requires replacing stored secrets when renaming a variable and prevents silent downgrades',async()=>{
  const c=open({...saved,loginBody:''})
  expect(screen.getByRole('button',{name:/tenant.*보호 해제/})).toBeDisabled()
  change('변수 이름','')
  await act(async()=>click('저장'))
  expect(c.mutate).not.toHaveBeenCalled()
  change('변수 이름','newName')
  await act(async()=>click('저장'))
  expect(c.mutate).not.toHaveBeenCalled()
  expect(value()).toHaveAccessibleDescription(/다시 입력/)
  change('변수 값','replacement')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[{
    environment:{...base,loginBody:'',variables:{newName:'replacement'},secretNames:['newName']},
  }]})
})

it('copies regular draft values and protected names without saved values or unsaved replacements',async()=>{
  const c=open({...saved,variables:{tenant:'',password:'',city:'Seoul'},secretNames:['tenant','password'],storedSecrets:['tenant','password']})
  fireEvent.change(screen.getAllByLabelText('변수 값')[1],{target:{value:'draft-password'}})
  click('개발 복사')
  const values=screen.getAllByLabelText<HTMLInputElement>('변수 값')
  expect(values.map(field=>field.value)).toEqual(['','','Seoul'])
  expect(values.map(field=>field.type)).toEqual(['password','password','text'])
  expect(screen.getByRole('button',{name:/tenant.*10초/})).toBeDisabled()
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[
    {environment:{...base,variables:{tenant:'',password:'draft-password',city:'Seoul'},secretNames:['tenant','password']},keepSecrets:['tenant']},
    {environment:{...base,id:'',name:'개발 복사본',variables:{tenant:'',password:'',city:'Seoul'},secretNames:['tenant','password']}},
  ]})
})

it('rechecks locked storage on entry and prevents editing the protected environment while locked',async()=>{
  const c=open({...saved,storedSecrets:[],secretsLocked:true})
  expect(await screen.findByText(/보호 저장소를 잠금 해제/)).toBeVisible()
  expect(c.reloadLibrary).toHaveBeenCalledOnce()
  expect(value()).toBeDisabled()
  expect(screen.getByRole('button',{name:/tenant.*10초/})).toBeDisabled()
  expect(screen.getByRole('button',{name:'개발 삭제'})).toBeDisabled()
  await act(async()=>click('저장'))
  expect(c.mutate).not.toHaveBeenCalled()
})

it('does not display the origin of a newly protected login URL and rejects saving it',async()=>{
  const c=open({...base,variables:{tenant:'https://internal.test'},loginUrl:'${tenant}/login'})
  click(/tenant.*비밀값으로 보호/)
  tab('로그인 설정')
  expect(screen.getByLabelText('토큰을 보낼 서버')).not.toHaveTextContent('internal.test')
  await act(async()=>click('저장'))
  expect(c.mutate).not.toHaveBeenCalled()
  expect(screen.getByLabelText('로그인 URL')).toHaveAccessibleDescription(/비밀값/)
})

it('prevents a secret origin in the request dialog while allowing it in the path',async()=>{
  const c=controller(saved)
  render(<Sidebar postrail={c} selectedId={null} onSelect={vi.fn()}/>)
  click('추가 메뉴')
  fireEvent.click(screen.getByRole('menuitem',{name:'요청 추가'}))
  change('요청 이름','status')
  change('URL','https://${tenant}/status')
  expect(screen.getByLabelText('URL')).toHaveAccessibleDescription(/비밀값/)
  await act(async()=>click('저장'))
  expect(c.mutate).not.toHaveBeenCalled()
  change('URL','https://example.test/${tenant}')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledOnce()
})

it('allows removing manual protection only after re-entering the value',async()=>{
  const c=open(saved)
  change('변수 값','public')
  click(/tenant.*보호 해제/)
  expect(value()).toHaveAttribute('type','text')
  await act(async()=>click('저장'))
  expect(c.mutate).toHaveBeenCalledWith({type:'env.batch',deletedIds:[],saves:[{
    environment:{...base,variables:{tenant:'public'}},
  }]})
})
