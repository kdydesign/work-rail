import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { device, setup, snapshot } from './devicerail-fixture'

it('saves only the chosen macro on the selected server under a new ID and unique name', async () => {
  const value = snapshot()
  const source = value.devices[0] = {...device, macros:[...device.macros, {id:'extra', name:'버전', commands:'node -v'}]}
  value.macroState.qa = {account:'session-only', runs:[]}
  const target = {...value.devices[1], id:'third', name:'운영', host:'2001:db8::2', port:2222, macros:[
    {id:'old', name:'작업 경로', commands:'ls'}, {id:'copy', name:'작업 경로 복사본', commands:'cd /tmp'},
  ]}
  value.devices.push(target)
  const before = structuredClone(value.devices)
  const {api} = setup(value)
  const user = userEvent.setup()
  const opener = await screen.findByRole('button', {name:'작업 경로 복제'})
  await user.click(opener)
  const dialog = within(screen.getByRole('dialog', {name:'매크로 복제'}))
  const save = dialog.getByRole('button', {name:'저장'})
  expect(save).toBeDisabled()
  await user.click(dialog.getByRole('combobox', {name:'대상 서버'}))
  expect(screen.queryByRole('option', {name:/검증 API/})).toBeNull()
  await user.click(screen.getByRole('option', {name:/운영.*\[2001:db8::2\]:2222/}))
  expect(dialog.getByText('작업 경로 복사본 2')).toBeVisible()
  expect(api.save).not.toHaveBeenCalled()
  api.save.mockRejectedValueOnce(new Error('저장 공간 부족'))
  await user.click(save)
  expect(await dialog.findByRole('alert')).toHaveTextContent('저장 공간 부족')
  expect(value.devices).toEqual(before)
  await user.click(save)
  await waitFor(() => expect(opener).toHaveFocus())
  expect(screen.getByRole('heading', {name:source.name})).toBeVisible()
  expect(screen.getByText('‘운영’에 ‘작업 경로 복사본 2’ 매크로를 저장했습니다.')).toBeVisible()
  expect(value.devices.slice(0,2)).toEqual(before.slice(0,2))
  expect(value.devices[2]).toEqual({...target, macros:[...target.macros, {
    id:expect.any(String), name:'작업 경로 복사본 2', commands:'pwd',
  }]})
  expect(['info','old','copy']).not.toContain(value.devices[2].macros[2].id)
  expect(api.login).not.toHaveBeenCalled()
  expect(api.runMacro).not.toHaveBeenCalled()
})

it('leaves a file-only copy blocked until a startup file is selected for the other server', async () => {
  const value = snapshot()
  value.devices[0] = {...device, macros:[{id:'only', name:'시작', commands:'', startup:{id:'bound', name:'private.sh'}}]}
  const {api} = setup(value)
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', {name:'시작 복제'}))
  const dialog = within(screen.getByRole('dialog', {name:'매크로 복제'}))
  expect(dialog.getByText(/시작 파일을 다시 선택하세요/)).toBeVisible()
  await user.click(dialog.getByRole('combobox', {name:'대상 서버'}))
  await user.click(screen.getByRole('option', {name:/대기 장비/}))
  await user.click(dialog.getByRole('button', {name:'저장'}))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(value.devices[1].macros).toEqual([{id:expect.any(String), name:'시작', commands:'', requiresStartup:true}])
  expect(api.pickStartup).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', {name:'대기 장비'}))
  expect(screen.getByRole('button', {name:'대기 장비 시작 실행'})).toBeDisabled()
  expect(screen.getByText('시작 파일 다시 선택')).toBeVisible()
})

it('disables macro duplication when no other server is registered', async () => {
  const value = snapshot()
  value.devices = [device]
  setup(value)
  expect(await screen.findByRole('button', {name:'작업 경로 복제'})).toBeDisabled()
})
