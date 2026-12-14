import {List} from 'lucide-react'
import {getLocale,tr} from '../../shared/locale'
import type {repeatListSize} from '../../shared/postrail-run'
import './repeat-count.css'

export function RepeatCount({size}:{size:NonNullable<ReturnType<typeof repeatListSize>>}) {
  return <span className="pr-list-count" aria-live="polite" aria-atomic="true">
    <List size={14} aria-hidden="true"/>
    {typeof size==='number' ? <>{tr('값 목록 기준')} <strong>{getLocale()==='en' ? '×'+size : size+tr('회')}</strong></> :
      <span className="pr-list-problem">{size==='empty' ? tr('값 입력 필요') : tr('목록 개수 불일치')}</span>}
  </span>
}
