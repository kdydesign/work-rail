import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'
import {afterEach, expect, it, vi} from 'vitest'
import {LibraryTransfer} from '../../src/renderer/postrail/LibraryTransfer'
import type {PrEnv, PrLibrary} from '../../src/shared/postrail'
import type {BackupFile} from '../../src/shared/backup-password'
import type {PostRailTransferApi} from '../../src/shared/postrail-transfer'

const env: PrEnv = {id:'dev', name:'개발', variables:{BASE_URL:'https://example.test'}, loginUrl:'', loginHeaders:{},
  loginBody:'',tokenPath:'',tokenHeader:'',tokenPrefix:'',apiOrigin:''}
const library: PrLibrary = {groups:[], requests:[], environments:[env], environmentId:env.id}
function setup(data = library) {
  const api = {
    exportLibrary:vi.fn<PostRailTransferApi['exportLibrary']>(async () => {}),
    openImport:vi.fn<PostRailTransferApi['openImport']>(),
    applyImport:vi.fn<PostRailTransferApi['applyImport']>(),
    cancelImport:vi.fn<PostRailTransferApi['cancelImport']>(async () => {}),
  }
  vi.stubGlobal('postRail',api)
  return {api, ...render(<LibraryTransfer library={data}/>)}
}
afterEach(() => { vi.unstubAllGlobals() })

const click = (name:string) => fireEvent.click(screen.getByRole('button',{name}))
const enter = (name:string,value:string) => fireEvent.change(screen.getByLabelText(name),{target:{value}})

it('requires a matching valid password for full backups, preserving surrounding spaces', async () => {
  const {api} = setup()
  click('JSON 내보내기')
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
  await waitFor(()=>expect(api.exportLibrary).toHaveBeenCalledExactlyOnceWith(' 123456 '))
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull())
})

it('clears the backup password on cancellation', () => {
  const {api} = setup()
  click('JSON 내보내기')
  enter('백업 암호','temporary')
  click('취소')
  click('JSON 내보내기')
  expect(screen.getByLabelText('백업 암호')).toHaveValue('')
  expect(api.exportLibrary).not.toHaveBeenCalled()
})

it.each([{secretsLocked:true},{passwordMigrationPending:true}])('blocks incomplete backups with unavailable protected data %o',state=>{
  setup({...library,environments:[{...env,...state}]})
  click('JSON 내보내기')
  expect(screen.getByRole('button',{name:'내보내기'})).toBeDisabled()
  expect(screen.getByText(/보호 저장소.*잠금/)).toBeVisible()
  expect(screen.queryByLabelText('백업 암호')).toBeNull()
  expect(screen.queryByRole('radio')).toBeNull()
})

it('clears a failed password, keeps focus and retries the same file in a single import dialog', async () => {
  const {api} = setup()
  api.openImport.mockResolvedValueOnce({locked:true,token:'ciphertext',fileName:'postrail.json'})
  api.applyImport.mockRejectedValueOnce(new Error("Error invoking remote method 'apply': Error: 백업 암호가 틀렸거나 파일이 손상되었습니다."))
    .mockResolvedValueOnce({added:3,updated:4})
  click('JSON 가져오기')
  const dialog = await screen.findByRole('dialog',{name:'백업 잠금 해제'})
  expect(dialog).toHaveTextContent('postrail.json')
  expect(dialog).toHaveTextContent(/같은 ID의 그룹, 요청, 환경을 덮어씁니다/)
  expect(dialog).toHaveTextContent(/이 PC에만 있는 항목은 유지/)
  expect(dialog).not.toHaveTextContent(/생략된|ciphertext/)
  expect(screen.queryByLabelText('백업 암호 확인')).toBeNull()
  expect(screen.queryByRole('checkbox')).toBeNull()
  const password = screen.getByLabelText('백업 암호')
  const submit = screen.getByRole('button',{name:'전체 가져오기'})
  expect(submit).toBeDisabled()
  enter('백업 암호','short')
  expect(submit).toBeDisabled()
  enter('백업 암호','incorrect')
  fireEvent.click(submit)
  const error = await screen.findByRole('alert')
  expect(error).toHaveTextContent(/^백업 암호가 틀렸거나 파일이 손상되었습니다\.$/)
  expect(password).toHaveAccessibleDescription(/백업 암호가 틀렸거나/)
  expect(password).toHaveValue('')
  expect(password).toHaveFocus()
  expect(screen.queryByRole('status')).toBeNull()
  enter('백업 암호',' 123456 ')
  expect(error).not.toBeInTheDocument()
  fireEvent.click(submit)
  expect(await screen.findByRole('status')).toHaveTextContent('추가 3건 · 갱신 4건')
  expect(dialog).not.toBeInTheDocument()
  expect(api.openImport).toHaveBeenCalledOnce()
  expect(api.applyImport.mock.calls).toEqual([['ciphertext','incorrect'],['ciphertext',' 123456 ']])
  expect(api.cancelImport).not.toHaveBeenCalled()
})

it('warns that omitted variables can be cleared before applying a legacy file without a password', async () => {
  const {api} = setup()
  api.openImport.mockResolvedValueOnce({locked:false,token:'legacy',fileName:'team.json'})
  api.applyImport.mockResolvedValueOnce({added:0,updated:1})
  click('JSON 가져오기')
  const dialog = await screen.findByRole('dialog',{name:'PostRail JSON 가져오기'})
  expect(dialog).toHaveTextContent('team.json')
  expect(dialog).toHaveTextContent(/생략된.*변수.*비워질 수 있/)
  expect(screen.queryByLabelText('백업 암호')).toBeNull()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(api.applyImport).not.toHaveBeenCalled()
  click('전체 가져오기')
  expect(await screen.findByRole('status')).toHaveTextContent('추가 0건 · 갱신 1건')
  expect(api.applyImport).toHaveBeenCalledExactlyOnceWith('legacy')
  expect(api.cancelImport).not.toHaveBeenCalled()
})

it('releases the file when the picker resolves after unmount', async () => {
  const {api,unmount} = setup()
  let resolve!: (file:BackupFile)=>void
  api.openImport.mockImplementationOnce(()=>new Promise(done=>{resolve=done}))
  click('JSON 가져오기')
  expect(screen.getByRole('button',{name:'JSON 가져오기'})).toBeDisabled()
  expect(screen.getByRole('button',{name:'JSON 내보내기'})).toBeDisabled()
  unmount()
  await act(async()=>resolve({locked:true,token:'late',fileName:'late.json'}))
  expect(api.cancelImport).toHaveBeenCalledExactlyOnceWith('late')
  expect(api.applyImport).not.toHaveBeenCalled()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('releases an open backup on unmount without applying it', async () => {
  const {api,unmount} = setup()
  api.openImport.mockResolvedValueOnce({locked:true,token:'pending',fileName:'file.json'})
  click('JSON 가져오기')
  await screen.findByRole('dialog',{name:'백업 잠금 해제'})
  unmount()
  expect(api.cancelImport).toHaveBeenCalledExactlyOnceWith('pending')
  expect(api.applyImport).not.toHaveBeenCalled()
})
