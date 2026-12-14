import {useState} from 'react'
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {expect, it} from 'vitest'
import {RepeatFields} from '../../src/renderer/postrail/RepeatFields'
import type {PrRepeatVariable} from '../../src/shared/postrail'

HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
HTMLDialogElement.prototype.close ??= function () { this.open = false }

function Fields({values,region}:{values?:string[],region?:string[]}) {
  const [rows,setRows]=useState<PrRepeatVariable[]>([
    {name:'index',next:'10'},
    {name:'name',next:'1',values},
    ...(region ? [{name:'region',next:'1',values:region}] : []),
  ])
  return <RepeatFields rows={rows} disabled={false} issue="" onChange={setRows}/>
}

const button=(name:string)=>screen.getByRole('button',{name})
const value=(run:number)=>screen.getByRole('textbox',{name:run+'회차 전송할 값'})
const change=(run:number,text:string)=>fireEvent.change(value(run),{target:{value:text}})
const preview=()=>within(screen.getByRole('dialog')).getByRole('status')

it('opens the mode list outside the table and preserves the current mode on Escape',async()=>{
  render(<Fields/>)
  expect(screen.queryByRole('combobox',{name:'1행 방식'})).toBeNull()
  const mode=screen.getByRole('combobox',{name:'2행 방식'})
  fireEvent.keyDown(mode,{key:'ArrowDown'})
  const list=screen.getByRole('listbox')
  expect(mode.closest('.pr-counter-rows')).not.toContainElement(list)
  fireEvent.click(within(list).getByRole('option',{name:'값 목록'}))
  expect(screen.queryByLabelText('2행 다음 번호')).toBeNull()
  const edit=button('2행 값 목록 편집')
  expect(edit).toHaveTextContent(/^값 목록 편집$/)
  fireEvent.keyDown(mode,{key:'ArrowDown'})
  fireEvent.keyDown(screen.getByRole('listbox'),{key:'Escape'})
  await waitFor(()=>expect(screen.queryByRole('listbox')).toBeNull())
  expect(edit).toBeVisible()
  fireEvent.keyDown(mode,{key:'ArrowDown'})
  fireEvent.click(screen.getByRole('option',{name:'자동 증가'}))
  expect(screen.getByLabelText('2행 다음 번호')).toHaveValue('1')
  expect(edit).not.toBeInTheDocument()
})

it('validates each empty row and applies ordered values only after fixing errors',()=>{
  render(<Fields values={[]}/>)
  const edit=button('2행 값 목록 편집')
  fireEvent.click(edit)
  const popup=screen.getByRole('dialog',{name:'값 목록 편집 · name'})
  expect(within(popup).getAllByRole('textbox')).toHaveLength(1)
  expect(value(1)).toHaveFocus()
  expect(button('1회차 값 삭제')).toBeDisabled()
  change(1,'   ')
  fireEvent.click(button('값 추가'))
  expect(value(2)).toHaveFocus()
  expect(preview()).toHaveTextContent('값 입력 필요')
  fireEvent.click(button('적용'))
  expect(value(1)).toHaveFocus()
  for (const run of [1,2]) {
    expect(value(run)).toHaveAttribute('aria-invalid','true')
    expect(value(run)).toHaveAccessibleDescription('값을 입력하세요.')
  }
  change(1,'test')
  expect(value(1)).not.toHaveAttribute('aria-invalid','true')
  change(2,' service ')
  expect(preview()).toHaveTextContent('적용 후 2회 보내기')
  expect(edit).not.toHaveTextContent('2개')
  fireEvent.click(button('적용'))
  expect(popup).not.toBeInTheDocument()
  expect(edit).toHaveFocus()
  expect(edit).toHaveTextContent('2개')
  fireEvent.click(edit)
  expect(value(1)).toHaveValue('test')
  expect(value(2)).toHaveValue(' service ')
})

it.each(['닫기','값 목록 편집 · name 닫기','Escape'])('discards changes on %s but ignores backdrop clicks',action=>{
  render(<Fields values={['test','service']}/>)
  const edit=button('2행 값 목록 편집')
  fireEvent.click(edit)
  const popup=screen.getByRole('dialog')
  fireEvent.click(button('1회차 값 삭제'))
  expect(value(1)).toHaveValue('service')
  expect(preview()).toHaveTextContent('적용 후 1회 보내기')
  fireEvent.pointerDown(popup,{clientX:-10,clientY:-10})
  fireEvent.click(popup)
  expect(popup).toBeVisible()
  if (action==='Escape') fireEvent.keyDown(value(1),{key:'Escape'})
  else fireEvent.click(button(action))
  expect(edit).toHaveFocus()
  fireEvent.click(edit)
  expect(value(1)).toHaveValue('test')
  expect(value(2)).toHaveValue('service')
})

it('previews unequal lengths and allows fixing the other list separately',()=>{
  render(<Fields values={['test']} region={['KR']}/>)
  fireEvent.click(button('2행 값 목록 편집'))
  fireEvent.click(button('값 추가'))
  expect(preview()).toHaveTextContent('값 입력 필요')
  change(2,'service')
  expect(preview()).toHaveTextContent('목록 개수 불일치')
  fireEvent.click(button('적용'))
  expect(button('2행 값 목록 편집')).toHaveTextContent('2개')
  expect(button('3행 값 목록 편집')).toHaveTextContent('1개')
  fireEvent.click(button('3행 값 목록 편집'))
  expect(value(1)).toHaveValue('KR')
  fireEvent.click(button('값 추가'))
  change(2,'JP')
  expect(preview()).toHaveTextContent('적용 후 2회 보내기')
  fireEvent.click(button('적용'))
  expect(button('3행 값 목록 편집')).toHaveTextContent('2개')
})

it('shows the missing value before an existing mismatch between other lists',()=>{
  const rows=[
    {name:'index',next:'1'},
    {name:'name',next:'1',values:['test','service']},
    {name:'region',next:'1',values:['KR']},
    {name:'city',next:'1',values:[]},
  ]
  render(<RepeatFields rows={rows} disabled={false} issue="" onChange={()=>{}}/>)
  fireEvent.click(button('4행 값 목록 편집'))
  expect(preview()).toHaveTextContent('값 입력 필요')
  change(1,'Seoul')
  expect(preview()).toHaveTextContent('목록 개수 불일치')
})
