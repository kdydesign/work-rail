import type {ComponentProps} from 'react'
import {holidayName, namedHoliday} from '../../domain/holidays'
import type {HolidayCalendar, HolidaySources} from '../../shared/holidays'
import {HolidayDateTooltip} from './HolidayDateTooltip'

type CalendarDayProps = ComponentProps<'button'> & {
  date:string | null
  month:number
  today:string
  selectedDate?:string
  holidays?:HolidayCalendar
  holidaySources?:HolidaySources
  showTooltip?:boolean
}

// Only the number carries the selection. Its button still fills the entire drop target.
export function CalendarDay({date, month, today, selectedDate, holidays, holidaySources,
  showTooltip, className, ...props}:CalendarDayProps) {
  const classes = [
    'calendar-day',
    date && Number(date.slice(5,7)) === month ? 'month-date' : 'adjacent-date',
    date && holidayName(date,holidays) && 'nonworking-day',
    className,
  ].filter(Boolean).join(' ')
  const day = <button {...props} type="button" className={classes}
    aria-description={date ? namedHoliday(date,holidays)?.name : undefined}
    aria-pressed={date === selectedDate} aria-current={date === today ? 'date' : undefined}>
    {date && <time dateTime={date}>{Number(date.slice(8))}</time>}
  </button>
  return showTooltip
    ? <HolidayDateTooltip date={date} calendar={holidays} sources={holidaySources}>{day}</HolidayDateTooltip>
    : day
}
