import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import {LibraryTransfer} from '../../src/renderer/postrail/LibraryTransfer'
import type {PrEnv, PrLibrary} from '../../src/shared/postrail'
import type {PostRailTransferApi, PrImportPreview} from '../../src/shared/postrail-transfer'

const env: PrEnv = {id:'dev', name:'개발', variables:{BASE_URL:'https://example.test'}, loginUrl:'', loginHeaders:{},
  loginBody:'',tokenPath:'',tokenHeader:'',tokenPrefix:'',apiOrigin:''}
const library: PrLibrary = {groups:[], requests:[], environments:[env], environmentId:env.id}
function setup(data = library) {
  const api = {
    exportLibrary:vi.fn<PostRailTransferApi['exportLibrary']>(async () => {}),
    previewImport:vi.fn<PostRailTransferApi['previewImport']>(),
    unlockImport:vi.fn<PostRailTransferApi['unlockImport']>(),
    applyImport:vi.fn<PostRailTransferApi['applyImport']>(async () => {}),
    cancelImport:vi.fn<PostRailTransferApi['cancelImport']>(async () => {}),
  }
  vi.stubGlobal('postRail',api)
  return {api, ...render(<LibraryTransfer library={data}/>)}
}
afterEach(() => { vi.unstubAllGlobals() })

const click = (name:string) => fireEvent.click(screen.getByRole('button',{name}))
const backup = () => fireEvent.click(screen.getByRole('radio',{name:'전체 백업'}))
const enter = (name:string,value:string) => fireEvent.change(screen.getByLabelText(name),{target:{value}})

it('requires a matching valid password for full backups, preserving surrounding spaces', async () => {
  const {api} = setup()
  click('JSON 내보내기')
  backup()
  expect(screen.getByRole('dialog')).toHaveTextContent(/암호화/)
  expect(screen.getByRole('dialog')).toHaveTextContent(/암호.*복원할 수 없/)
  expect(screen.getByLabelText('백업 암호')).toHaveAttribute('type','password')
  expect(screen.getByLabelText('백업 암호 확인')).toHaveAttribute('type','password')
  const submit = screen.getByRole('button',{name:'내보내기'})
  expect(submit).toBeDisabled()
  for (const value of ['1234567','        ','x'.repeat(1025)]) {
    enter('백업 암호',value)
    enter('백업 암호 확인',value)
    expect(submit).toBeDisabled()
  }
  enter('백업 암호',' 123456 ')
  enter('백업 암호 확인',' 123457 ')
  expect(screen.getByText(/암호가 일치하지/)).toBeVisible()
  expect(submit).toBeDisabled()
  enter('백업 암호 확인',' 123456 ')
  fireEvent.click(submit)
  await waitFor(()=>expect(api.exportLibrary).toHaveBeenCalledExactlyOnceWith({mode:'backup'},' 123456 '))
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull())
})

it('forgets the password on mode change and omits newly protected selections from team exports', async () => {
  const {api,rerender} = setup()
  click('JSON 내보내기')
  fireEvent.click(screen.getByRole('checkbox',{name:'BASE_URL'}))
  backup()
  enter('백업 암호','temporary')
  const team = () => fireEvent.click(screen.getByRole('radio',{name:'팀 공유용'}))
  team()
  backup()
  expect(screen.getByLabelText('백업 암호')).toHaveValue('')
  team()
  rerender(<LibraryTransfer library={{...library,environments:[{...env,secretNames:['BASE_URL']}]}}/>)
  expect(screen.queryByRole('checkbox',{name:'BASE_URL'})).toBeNull()
  expect(screen.getByRole('alert')).not.toHaveTextContent(/변수 값 1개/)
  click('내보내기')
  await waitFor(()=>expect(api.exportLibrary).toHaveBeenCalledExactlyOnceWith({mode:'team',includeVariables:[]}))
})

it('keeps team sharing available and blocks incomplete backups while protected storage is locked', () => {
  setup({...library,environments:[{...env,secretsLocked:true}]})
  click('JSON 내보내기')
  expect(screen.getByRole('button',{name:'내보내기'})).toBeEnabled()
  backup()
  expect(screen.getByRole('button',{name:'내보내기'})).toBeDisabled()
  expect(screen.getByText(/보호 저장소.*잠금/)).toBeVisible()
})

it('discards failed passwords, retries the same backup and waits for preview confirmation to import', async () => {
  const {api} = setup()
  api.previewImport.mockResolvedValueOnce({locked:true,token:'ciphertext'})
  api.unlockImport.mockRejectedValueOnce(new Error("Error invoking remote method 'unlock': Error: 백업 암호가 틀렸거나 파일이 손상되었습니다."))
    .mockResolvedValueOnce({token:'opened',errors:[],rows:[
      {kind:'environment',id:'dev',name:'개발',existing:true,omittedVariables:['password']},
    ]})
  click('JSON 가져오기')
  await screen.findByRole('dialog',{name:'백업 잠금 해제'})
  expect(screen.queryByLabelText('백업 암호 확인')).toBeNull()
  expect(screen.queryByRole('button',{name:'가져오기'})).toBeNull()
  expect(screen.getByRole('button',{name:'미리보기'})).toBeDisabled()
  enter('백업 암호','incorrect')
  click('미리보기')
  expect(await screen.findByRole('alert')).toHaveTextContent(/^백업 암호가 틀렸거나 파일이 손상되었습니다\.$/)
  expect(screen.getByLabelText('백업 암호')).toHaveValue('')
  expect(api.applyImport).not.toHaveBeenCalled()
  enter('백업 암호',' 123456 ')
  click('미리보기')
  await screen.findByRole('dialog',{name:'PostRail JSON 가져오기'})
  expect(api.unlockImport.mock.calls).toEqual([['ciphertext','incorrect'],['ciphertext',' 123456 ']])
  expect(screen.queryByLabelText('백업 암호')).toBeNull()
  expect(screen.getByText(/빈 값으로 가져올 환경 변수.*password/)).toBeVisible()
  expect(screen.getByRole('button',{name:'가져오기'})).toBeDisabled()
  expect(api.applyImport).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('checkbox',{name:/개발 갱신/}))
  click('가져오기')
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.applyImport).toHaveBeenCalledExactlyOnceWith('opened',[{kind:'environment',id:'dev'}])
  expect(api.cancelImport).not.toHaveBeenCalled()
})

it('discards a pending backup and a late preview if the tool closes during unlock', async () => {
  const {api,unmount} = setup()
  let resolve!: (preview:PrImportPreview) => void
  api.previewImport.mockResolvedValueOnce({locked:true,token:'locked'})
  api.unlockImport.mockImplementationOnce(()=>new Promise(done=>{resolve=done}))
  click('JSON 가져오기')
  await screen.findByRole('dialog',{name:'백업 잠금 해제'})
  enter('백업 암호','valid password')
  click('미리보기')
  expect(screen.getByRole('button',{name:'취소'})).toBeDisabled()
  unmount()
  expect(api.cancelImport).toHaveBeenCalledWith('locked')
  await act(async()=>resolve({token:'late',errors:[],rows:[]}))
  expect(api.cancelImport).toHaveBeenCalledWith('late')
  expect(api.applyImport).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})
