import {AlignLeft} from 'lucide-react'

export function FormatBodyButton({label, disabled, onClick}: {
  label:string, disabled:boolean, onClick:()=>void
}) {
  return <button type="button" className="pr-format-body" aria-label={label} title={label}
    onClick={onClick} disabled={disabled}>
    <AlignLeft size={13} aria-hidden="true"/>
  </button>
}
