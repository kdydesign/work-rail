import {act,render,renderHook,screen,waitFor} from '@testing-library/react'
import {describe,it,expect,vi} from 'vitest'
import {PlanRailStatus} from '../../src/renderer/workrail/PlanRailStatus'
import {useReminders} from '../../src/renderer/state/useReminders'
import type {ReminderApi,ReminderState} from '../../src/shared/reminder-api'
import {personalState} from './sharing-fixture'

it.each([
  ['host', '호스트', 'connected', '연결됨', 'success'],
  ['member', '멤버', 'connected', '연결됨', 'success'],
  ['member', '멤버', 'pairing', '승인 대기', 'attention'],
  ['host', '호스트', 'error', '공유 연결 오류', 'error'],
  ['member', '멤버', 'disconnected', '연결을 확인할 수 없습니다', 'neutral'],
  ['personal', '개인 전용', 'personal', '공유 미설정', 'neutral'],
] as const)('keeps the %s role separate from %s connection state %s', (role, name, status, description, tone) => {
  render(<PlanRailStatus sharing={{...personalState, role, status, message: ''}} muted={false} loading={false}/>)
  expect(screen.getByText(name)).toHaveAttribute('data-badge', role === 'personal' ? 'neutral' : 'role')
  expect(screen.getByText(description)).toHaveAttribute('data-badge', tone)
  if (status === 'connected') expect(screen.getByText(role === 'host' ? '공유 제공 중' : '연결 정상')).toBeVisible()
})

describe('PlanRail notification policy',()=>{
 it('distinguishes enabled, muted and unavailable without implying delivered notifications',()=>{
  const {rerender}=render(<PlanRailStatus sharing={null} muted={false} loading={false}/>)
  expect(screen.getByText('일정 알림 켜짐')).toBeVisible()
  expect(screen.getByTestId('notification-policy')).toHaveAttribute('data-policy','on')
  rerender(<PlanRailStatus sharing={null} muted loading={false}/>)
  expect(screen.getByText('전체 알림 무음')).toBeVisible()
  expect(screen.getByTestId('notification-policy')).toHaveAttribute('data-policy','muted')
  expect(screen.getByTestId('notification-policy').querySelector('[data-muted-mark]')).not.toBeNull()
  rerender(<PlanRailStatus sharing={null} muted={null} loading={false}/>)
  expect(screen.getByText('알림 상태 확인 불가')).toBeVisible()
 })
 it('does not keep an old enabled policy after refresh fails and rechecks on focus',async()=>{
  const good:ReminderState={muted:false,failed:0,unknown:0,storageError:false,openRequest:null}
  const read=vi.fn().mockResolvedValue({ok:true,data:good})
  const api={getState:read,onChange:()=>()=>{},retry:read,acknowledge:read} satisfies ReminderApi
  const {result}=renderHook(()=>useReminders(api))
  await waitFor(()=>expect(result.current.muted).toBe(false))
  read.mockResolvedValue({ok:false,error:{code:'IPC_UNAVAILABLE',message:'확인 실패'}})
  act(()=>window.dispatchEvent(new Event('focus')))
  await waitFor(()=>expect(result.current.muted).toBeNull())
 })
})

it.each([
 ['false', false, false, '앱에서 일정 알림을 허용하고 있습니다.'],
 ['muted', true, false, '앱의 모든 일정 알림을 끈 상태입니다.'],
 ['unknown', null, false, '알림 설정을 확인하지 못했습니다.'],
 ['loading', null, true, '알림 설정을 확인하고 있습니다.'],
] as const)('describes the %s notification policy on keyboard focus', async (_policy, muted, loading, message) => {
 render(<PlanRailStatus sharing={null} muted={muted} loading={loading}/>)
 await act(async () => screen.getByTestId('notification-policy').focus())
 expect(await screen.findByRole('tooltip')).toHaveTextContent(message)
})
