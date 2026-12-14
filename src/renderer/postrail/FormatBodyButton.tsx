import {Braces} from 'lucide-react'
import {tr} from '../../shared/locale'

export function FormatBodyButton({label, disabled, onClick}: {
  label:string, disabled:boolean, onClick:()=>void
}) {
  return <button type="button" className="workrail-control pr-format-body" aria-label={label}
    onClick={onClick} disabled={disabled}>
    <Braces size={14} aria-hidden="true"/>{tr("포맷 정렬")}
  </button>
}
