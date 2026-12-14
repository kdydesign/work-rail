import {GripVertical} from 'lucide-react'
import {tr} from '../../shared/locale'
import './order-grip.css'

export function OrderGrip({name, id, dragType, enabled, onStart, onEnd, onStep}: {
  name: string; id: string; dragType: string; enabled: boolean
  onStart: () => void; onEnd: () => void
  onStep: (direction: -1 | 1, button: HTMLButtonElement) => void
}) {
  const help = tr('드래그하거나 위쪽·아래쪽 화살표 키로 순서를 변경하세요.')
  return <button type="button" className="workrail-order-grip"
    aria-label={tr('{0} 순서 변경', name)} aria-description={help} title={help}
    aria-keyshortcuts="ArrowUp ArrowDown" aria-disabled={!enabled} draggable={enabled}
    onClick={event => event.stopPropagation()}
    onDragStart={event => {
      if (!enabled) return event.preventDefault()
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData(dragType, id)
      onStart()
    }} onDragEnd={onEnd}
    onKeyDown={event => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
      event.preventDefault()
      if (enabled) onStep(event.key === 'ArrowUp' ? -1 : 1, event.currentTarget)
    }}>
    <GripVertical size={16} aria-hidden="true"/>
  </button>
}
