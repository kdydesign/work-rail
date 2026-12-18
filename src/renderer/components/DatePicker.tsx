import type {HolidayCalendar} from '../../shared/holidays'
import {localDate} from '../state/dateNavigation'
import {CalendarDay} from './CalendarDay'
import { tr, weekdayLabel, monthLabel } from '../../shared/locale'
import {ownsOverlayTarget} from '../state/overlayOwnership';
import {Button} from './ui/button';
import {Input} from './ui/input';
import { useState, useRef } from 'react'
import { calendarGrid } from '../../visualization/calendar'
import { parseBusinessDate, shiftMonth } from '../../domain/date'
import {Popover} from './Popover'
import {Select} from './Select'
import {IconButton} from './Icon'
import type { YearMonth } from '../../shared/types'
function monthOf(value: string): YearMonth {
  try { parseBusinessDate(value); return {year:Number(value.slice(0,4)), month:Number(value.slice(5,7))} }
  catch { const d=new Date(); return {year:d.getFullYear(),month:d.getMonth()+1} }
}
export function DatePicker({id, label, value, onChange, invalid, describedBy, noIcon, onCommit, holidays}: {
  holidays?:HolidayCalendar
  id: string; label: string; value: string; onChange:(v:string)=>void; invalid?: boolean; describedBy?:string; noIcon?: boolean; onCommit?:(value:string, origin?:"blur")=>void
}) {
  const [open,setOpen]=useState(false), [month,setMonth]=useState(()=>monthOf(value))
  const [yearText,setYearText]=useState(String(month.year))
  const today=localDate(new Date())
  const input=useRef<HTMLInputElement>(null),anchor=useRef<HTMLDivElement>(null)
  const show=()=>{const m=monthOf(value);setMonth(m);setYearText(String(m.year));setOpen(true)}
  const navigate=(m:YearMonth)=>{setMonth(m);setYearText(String(m.year))}
  const close=(restore=true)=>{setOpen(false);if(restore)input.current?.focus()}
  return <div className="date-picker" onBlur={e=>{if(!ownsOverlayTarget(e.currentTarget,e.relatedTarget)) setOpen(false)}}
    onKeyDown={e=>{if(open && e.key==='Escape'){e.stopPropagation();close()}}}>
    <div ref={anchor} className="date-input"><Input ref={input} id={id} aria-label={noIcon ? label : undefined} placeholder="YYYY-MM-DD" value={value}
      aria-invalid={invalid || undefined} aria-describedby={describedBy}
      aria-expanded={open} aria-controls={`${id}-calendar`}
      onClick={show} onChange={e=>onChange(e.target.value)} onBlur={()=>onCommit?.(value,"blur")} onKeyDown={e=>{if(e.key==='Enter')onCommit?.(value);if(e.altKey && e.key==='ArrowDown'){e.preventDefault();show()}}}/>
      {!noIcon && <IconButton icon="calendar" label={tr("{0} 달력 열기", label)} onClick={()=>open ? close() : show()}/>}</div>
    {open && <Popover anchor={anchor} onClose={close} id={`${id}-calendar`} className="date-popover" label={tr("{0} 달력", label)} width={296}>
      <div className="picker-navigation">
        <IconButton icon="left" label={tr("달력 이전 달")} disabled={!shiftMonth(month,-1)} onClick={()=>navigate(shiftMonth(month,-1)!)}/>
        <Input data-update-dirty={yearText!==String(month.year)} aria-label={tr("달력 연도")} type="number" min="1" max="9999" value={yearText} onBlur={()=>setYearText(String(month.year))} onChange={e=>{setYearText(e.target.value);const y=Number(e.target.value);if(Number.isInteger(y)&&y>=1&&y<=9999)setMonth({...month,year:y})}}/>
        <Select size="toolbar" escapeClipping label={tr("달력 월")} value={String(month.month)} onChange={v=>setMonth({...month,month:Number(v)})}
          options={Array.from({length:12},(_,i)=>({value:String(i+1),label:monthLabel(i+1)}))}/>
        <IconButton icon="right" label={tr("달력 다음 달")} disabled={!shiftMonth(month,1)} onClick={()=>navigate(shiftMonth(month,1)!)}/>
      </div>
      <div className="picker-grid">{[1,2,3,4,5,6,0].map(day => weekdayLabel(day)).map(d=><span key={d}>{d}</span>)}
        {calendarGrid(month).weeks.flat().map((d,i)=>d ? <CalendarDay key={d} aria-label={d}
          date={d} month={month.month} selectedDate={value} today={today} holidays={holidays}
          onClick={()=>{onChange(d);onCommit?.(d);close()}}/> : <span key={`empty:${i}`}/>)}</div>
      <Button type="button" onClick={()=>close()}>{tr("달력 닫기")}</Button>
    </Popover>}
  </div>
}
