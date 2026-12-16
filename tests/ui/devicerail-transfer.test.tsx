import {fireEvent, screen, waitFor, within} from '@testing-library/react'
import {expect, it} from 'vitest'
import {setup} from './devicerail-fixture'

it('requires a confirmed password by default and encrypts only checked registrations', async () => {
  const {api} = setup()
  fireEvent.click(await screen.findByRole('button',{name:'JSON 내보내기'}))
  const modal = within(await screen.findByRole('dialog',{name:'장비 JSON 내보내기'}))
  expect(modal.getByText(/매크로 본문/)).toBeVisible()
  expect(modal.getByRole('radio',{name:'암호화 백업'})).toBeChecked()
  const submit = modal.getByRole('button',{name:'내보내기'})
  const password = 'device-rail'
  fireEvent.change(modal.getByLabelText('백업 암호'),{target:{value:password}})
  fireEvent.change(modal.getByLabelText('백업 암호 확인'),{target:{value:password}})
  expect(submit).toBeDisabled()
  const warning = modal.getByRole('alert')
  const second = modal.getByRole('checkbox',{name:/대기 장비/})
  fireEvent.click(second)
  expect(warning).toHaveTextContent(/매크로 0개/)
  fireEvent.click(second)
  fireEvent.click(modal.getByRole('checkbox',{name:/검증 API/}))
  expect(warning).toHaveTextContent(/매크로 1개.*암호화/)
  expect(warning).toHaveTextContent(/시작 파일.*SSH.*제외/)
  expect(modal.queryByText(/pwd/)).toBeNull()
  fireEvent.click(submit)
  await waitFor(() => expect(api.exportDevices).toHaveBeenCalledExactlyOnceWith(['qa'],{mode:'encrypted',password}))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('exports plain text only on explicit legacy selection and resets the mode on reopen', async () => {
  const {api} = setup()
  fireEvent.click(await screen.findByRole('button',{name:'JSON 내보내기'}))
  const modal = within(await screen.findByRole('dialog',{name:'장비 JSON 내보내기'}))
  fireEvent.click(modal.getByRole('checkbox',{name:/검증 API/}))
  expect(modal.getByRole('button',{name:'내보내기'})).toBeDisabled()
  fireEvent.change(modal.getByLabelText('백업 암호'),{target:{value:'not-saved'}})
  fireEvent.click(modal.getByRole('radio',{name:'구버전용 평문'}))
  expect(modal.queryByLabelText('백업 암호')).toBeNull()
  expect(modal.getByText(/WorkRail 1\.8\.0 이상/)).toBeVisible()
  expect(modal.getByRole('alert')).toHaveTextContent(/매크로 1개.*평문/)
  fireEvent.click(modal.getByRole('button',{name:'내보내기'}))
  await waitFor(() => expect(api.exportDevices).toHaveBeenCalledExactlyOnceWith(['qa'],{mode:'legacy'}))
  fireEvent.click(await screen.findByRole('button',{name:'JSON 내보내기'}))
  expect(screen.getByRole('radio',{name:'암호화 백업'})).toBeChecked()
  expect(screen.getByLabelText('백업 암호')).toHaveValue('')
  expect(screen.getByRole('checkbox',{name:/검증 API/})).not.toBeChecked()
})

it('shows losses before an optional replacement and applies only selected duplicates', async () => {
  const {api} = setup()
  api.previewDeviceImport.mockResolvedValueOnce({token:'preview',errors:[],rows:[
    {name:'가져온 장비',host:'qa.example',port:22,macroCount:2,serviceCount:1,sshAlertsEnabled:false,
      enabledServices:['API'],matches:[{id:'qa',name:'검증 API',removedMacros:['기존 매크로'],serviceCount:2,sshAlertsEnabled:true,
        enabledServices:['작업 큐'],serviceAlertChanges:[{name:'API',alertsEnabled:true},{name:'작업 큐',alertsEnabled:false}]}]},
  ]})
  fireEvent.click(await screen.findByRole('button',{name:'JSON 가져오기'}))
  const modal = within(await screen.findByRole('dialog',{name:'장비 JSON 가져오기'}))
  expect(modal.getByText(/기존 매크로/)).toBeVisible()
  expect(modal.getByText(/서비스 2개 → 1개 · SSH 알림 켜짐 → 꺼짐/)).toBeVisible()
  expect(modal.getByText(/API 켜짐, 작업 큐 꺼짐/)).toBeVisible()
  expect(modal.getByRole('button',{name:'가져오기'})).toBeDisabled()
  fireEvent.click(modal.getByRole('checkbox',{name:/검증 API/}))
  fireEvent.click(modal.getByRole('button',{name:'가져오기'}))
  await waitFor(() => expect(api.applyDeviceImport).toHaveBeenCalledExactlyOnceWith('preview',[{row:0,deviceId:'qa'}]))
})

it('keeps invalid previews read-only and discards cancelled imports', async () => {
  const {api} = setup()
  api.previewDeviceImport.mockResolvedValueOnce({token:'invalid',errors:['장비 2 · 잘못된 포트'],rows:[]})
  fireEvent.click(await screen.findByRole('button',{name:'JSON 가져오기'}))
  const modal = within(await screen.findByRole('dialog',{name:'장비 JSON 가져오기'}))
  expect(modal.getByRole('alert')).toHaveTextContent('잘못된 포트')
  expect(modal.getByRole('button',{name:'가져오기'})).toBeDisabled()
  fireEvent.click(modal.getByRole('button',{name:'취소'}))
  await waitFor(() => expect(api.cancelDeviceImport).toHaveBeenCalledWith('invalid'))
  expect(api.applyDeviceImport).not.toHaveBeenCalled()
})

it('cancels locked backups and clears the password before opening another file', async () => {
  const {api} = setup()
  api.previewDeviceImport.mockResolvedValueOnce({locked:true,token:'one'}).mockResolvedValueOnce({locked:true,token:'two'})
  fireEvent.click(await screen.findByRole('button',{name:'JSON 가져오기'}))
  const locked = await screen.findByRole('dialog',{name:'백업 잠금 해제'})
  fireEvent.change(screen.getByLabelText('백업 암호'),{target:{value:'temporary'}})
  fireEvent.click(screen.getByRole('button',{name:'취소'}))
  expect(locked).not.toBeInTheDocument()
  expect(api.cancelDeviceImport).toHaveBeenCalledExactlyOnceWith('one')
  expect(api.unlockDeviceImport).not.toHaveBeenCalled()
  fireEvent.click(await screen.findByRole('button',{name:'JSON 가져오기'}))
  expect(await screen.findByLabelText('백업 암호')).toHaveValue('')
  fireEvent.click(screen.getByRole('button',{name:'백업 잠금 해제 닫기'}))
  expect(api.cancelDeviceImport).toHaveBeenCalledWith('two')
  expect(api.applyDeviceImport).not.toHaveBeenCalled()
})

it('opens an encrypted device preview without applying it until confirmation', async () => {
  const {api} = setup()
  api.previewDeviceImport.mockResolvedValueOnce({locked:true,token:'device'})
  api.unlockDeviceImport.mockResolvedValueOnce({token:'device',errors:[],rows:[
    {name:'가져온 서버',host:'new.example',port:22,macroCount:1,serviceCount:0,sshAlertsEnabled:false,
      enabledServices:[],matches:[]},
  ]})
  fireEvent.click(await screen.findByRole('button',{name:'JSON 가져오기'}))
  const password = await screen.findByLabelText('백업 암호')
  expect(screen.queryByText(/가져온 서버/)).toBeNull()
  fireEvent.change(password,{target:{value:'device-rail'}})
  fireEvent.click(screen.getByRole('button',{name:'미리보기'}))
  expect(await screen.findByRole('dialog',{name:'장비 JSON 가져오기'})).toHaveTextContent('가져온 서버')
  expect(password).not.toBeInTheDocument()
  expect(api.unlockDeviceImport).toHaveBeenCalledExactlyOnceWith('device','device-rail')
  expect(api.applyDeviceImport).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'가져오기'}))
  await waitFor(()=>expect(screen.queryByRole('dialog')).toBeNull())
  expect(api.applyDeviceImport).toHaveBeenCalledExactlyOnceWith('device',[])
  expect(api.cancelDeviceImport).not.toHaveBeenCalled()
})
