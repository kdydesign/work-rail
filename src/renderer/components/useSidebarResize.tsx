import {useLayoutEffect, useRef, useState} from 'react'
import './pane-divider.css'

/** Preserve the user's width across temporary resizes, but never crowd out the work area. */
export function useSidebarResize<T extends HTMLElement>(label: string, minimum: number,
  initial: (available: number) => number, className: string) {
  const area = useRef<T>(null)
  const [available, setAvailable] = useState(1000)
  const [chosen, setChosen] = useState<number | null>(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setAvailable(entry.contentRect.width)
    })
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])
  const max = Math.floor(available * 0.45)
  const min = Math.min(minimum, max)
  const clamp = (value: number) => Math.min(max, Math.max(min, Math.round(value)))
  const width = clamp(chosen ?? initial(available))
  const divider = <div className={'pane-divider ' + className} role="separator" aria-orientation="vertical"
    aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={width}
    tabIndex={0} onDoubleClick={() => setChosen(null)}
    onKeyDown={event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      event.preventDefault()
      setChosen(clamp(width + (event.key === 'ArrowLeft' ? -12 : 12)))
    }}
    onPointerDown={event => {
      if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId)
    }}
    onPointerMove={event => {
      const grip = event.currentTarget
      if (!grip.hasPointerCapture(event.pointerId)) return
      const left = grip.previousElementSibling!.getBoundingClientRect().left
      setChosen(clamp(event.clientX - left - grip.offsetWidth / 2))
    }}/>
  return {area, width, divider}
}
