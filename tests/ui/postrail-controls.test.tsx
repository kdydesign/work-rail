import {fireEvent, render, screen} from '@testing-library/react'
import {expect, it} from 'vitest'
import {PostRail} from '../../src/renderer/postrail/PostRail'
import {RequestEditor} from '../../src/renderer/postrail/RequestEditor'
import {ResponseBody} from '../../src/renderer/postrail/ResponseBody'
import {usePostRail} from '../../src/renderer/postrail/usePostRail'
import type {PrRequest} from '../../src/shared/postrail'

HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
HTMLDialogElement.prototype.close ??= function () { this.open = false }

const button = (name:string) => screen.getByRole('button',{name})
function Workspace() {
  return <PostRail active postrail={usePostRail(false)}/>
}

it('resets the environment panel to the wider default after keyboard resizing', () => {
  render(<Workspace/>)
  const divider = screen.getByRole('separator',{name:'환경과 요청 영역 크기'})
  expect(divider).toHaveAttribute('aria-valuenow','268')
  fireEvent.keyDown(divider,{key:'ArrowLeft'})
  expect(divider).toHaveAttribute('aria-valuenow','256')
  fireEvent.doubleClick(divider)
  expect(divider).toHaveAttribute('aria-valuenow','268')
})

it('keeps the add-group dialog open on backdrop clicks and links blank-name feedback to the focused input', () => {
  render(<Workspace/>)
  const trigger = button('추가 메뉴')
  fireEvent.click(trigger)
  fireEvent.click(screen.getByRole('menuitem',{name:'그룹 추가'}))
  const dialog = screen.getByRole('dialog',{name:'그룹 추가'})
  const field = screen.getByLabelText('그룹 이름')
  expect(field).toHaveFocus()
  fireEvent.pointerDown(dialog,{clientX:-1,clientY:-1})
  expect(dialog).toBeVisible()
  fireEvent.change(field,{target:{value:'   '}})
  fireEvent.click(button('저장'))
  expect(field).toHaveAccessibleDescription('그룹 이름을 입력하세요.')
  expect(field).toHaveFocus()
  fireEvent.keyDown(field,{key:'Escape'})
  expect(trigger).toHaveFocus()
})

it('formats the two drafts independently, preserving invalid raw input and the received response', () => {
  const json = '{"id":42}'
  const formatted = '{\n  "id": 42\n}'
  const request:PrRequest = {id:'one',groupId:null,name:'Test',method:'POST',url:'https://example.test',
    body:json,headers:{},useAuth:false,timeoutMs:null,favorite:false,nextIndex:'1'}
  function Editors() {
    return <><RequestEditor request={request} postrail={usePostRail(false)}/>
      <ResponseBody received={json} jsonType hidden={false}/></>
  }
  render(<Editors/>)
  const requestFormat = button('요청 본문 포맷 정렬')
  const responseFormat = button('응답 본문 포맷 정렬')
  for (const control of [requestFormat,responseFormat]) {
    expect(control).toHaveAttribute('title',control.getAttribute('aria-label'))
    expect(control.textContent).toBe('')
    expect(control.querySelector('svg')).toBeVisible()
  }
  expect(button('응답 본문 복사').nextElementSibling).toBe(responseFormat)
  const draft = screen.getByLabelText('응답 본문 편집')
  fireEvent.change(draft,{target:{value:json}})
  fireEvent.click(requestFormat)
  expect(screen.getByLabelText('JSON 요청 본문')).toHaveValue(formatted)
  expect(draft).toHaveValue(json)
  fireEvent.keyDown(screen.getByLabelText('본문 방식'),{key:'ArrowDown'})
  fireEvent.click(screen.getByRole('option',{name:'raw'}))
  const raw = screen.getByLabelText('raw 요청 본문')
  expect(button('요청 본문 포맷 정렬')).toBeDisabled()
  fireEvent.change(raw,{target:{value:'{"broken"'}})
  fireEvent.click(button('요청 본문 포맷 정렬'))
  expect(screen.getByRole('alert')).toHaveTextContent('JSON 문법')
  fireEvent.click(responseFormat)
  expect(draft).toHaveValue(formatted)
  expect(raw).toHaveValue('{"broken"')
  fireEvent.click(button('원문'))
  expect(responseFormat).toBeDisabled()
  expect(screen.getByLabelText('응답 본문 원문')).toHaveValue(json)
})
