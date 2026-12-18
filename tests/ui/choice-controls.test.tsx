import {fireEvent,render,screen,waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {afterEach,expect,it,vi} from 'vitest'
import {CommonSettings} from '../../src/renderer/components/CommonSettings'
import {PlanTransfer} from '../../src/renderer/components/PlanTransfer'
import {defaultMenu} from '../../src/renderer/workrail/menuPreferences'
import {personalState,sharingFixture} from './sharing-fixture'

afterEach(()=>{vi.unstubAllGlobals()})

it('lets Escape close only the language list, and stages language changes before applying',async()=>{
  const user=userEvent.setup()
  const save=vi.fn(),close=vi.fn()
  vi.stubGlobal('workrailLocale',{save})
  render(<CommonSettings state={personalState} api={sharingFixture().api} busy={false} error={null} run={vi.fn()}
    onClose={close} onGuard={vi.fn()} menu={defaultMenu()} onApplyMenu={vi.fn()}/>)
  await user.click(screen.getByRole('tab',{name:'언어'}))
  const field=screen.getByRole('combobox',{name:'표시 언어'})
  await user.click(field)
  expect(screen.getByRole('listbox',{name:'표시 언어'})).toBeVisible()
  await user.keyboard('{Escape}')
  await waitFor(()=>expect(field).toHaveFocus())
  expect(close).not.toHaveBeenCalled()
  await user.keyboard('{ArrowDown}')
  await user.click(screen.getByRole('option',{name:'English'}))
  expect(field).toHaveTextContent('English')
  expect(save).not.toHaveBeenCalled()
  expect(screen.getByRole('button',{name:'적용'})).toBeEnabled()
})

it('stages project choices by label and Space and respects permissions until explicit import',async()=>{
  const user=userEvent.setup()
  const apply=vi.fn()
  const rows=[{id:'a',name:'QA',schedules:2,status:'existing'},{id:'b',name:'Dev',schedules:3,status:'unavailable'}]
  vi.stubGlobal('planTransfer',{pickImport:async()=>({ok:true,data:{token:'preview',rows}})})
  render(<PlanTransfer snapshot={null} disabled={false} apply={apply} notice={vi.fn()} report={vi.fn()}/>)
  fireEvent.click(screen.getByRole('button',{name:'JSON 가져오기'}))
  const toggle=await screen.findByRole('switch',{name:'QA'})
  expect(screen.getByRole('switch',{name:/Dev/})).toBeDisabled()
  await user.click(screen.getByText('QA'))
  expect(toggle).toBeChecked()
  expect(toggle).toHaveAccessibleName('QA')
  expect(toggle).toHaveAccessibleDescription(/일정 2개.*갱신/)
  expect(screen.getByText('1개 선택')).toBeVisible()
  toggle.focus()
  await user.keyboard(' ')
  expect(toggle).not.toBeChecked()
  expect(screen.getByRole('button',{name:'가져오기'})).toBeDisabled()
  expect(apply).not.toHaveBeenCalled()
})
