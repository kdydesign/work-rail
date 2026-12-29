import {useLayoutEffect, useRef, useState, type DragEvent, type PointerEvent, type RefObject} from 'react'
import type {Explorer} from './useExplorer'

type Range = {first:number; last:number; additive:boolean}
type Point = {clientX:number; clientY:number}
type Gesture = {
  list: HTMLDivElement
  pointer: number | 'transfer'
  x: number
  y: number
  height: number
  additive: boolean
  range?: Range
  frame?: number
}

export function useFileRange({listing, selectedNames, select}: Explorer, enabled: boolean, anchor: RefObject<string>) {
  const gesture = useRef<Gesture | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<Range>()

  function clearPreview() {
    const drag = gesture.current
    if (!drag) return
    if (drag.frame !== undefined) cancelAnimationFrame(drag.frame)
    if (box.current) box.current.hidden = true
    drag.range = undefined
    setPreview(undefined)
  }
  function cancel() {
    clearPreview()
    gesture.current = undefined
  }
  useLayoutEffect(() => {
    if (!enabled || !listing) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') cancel()
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
      cancel()
    }
  }, [enabled, listing])

  function begin(event: PointerEvent<HTMLDivElement> | DragEvent<HTMLDivElement>, pointer: Gesture['pointer']) {
    cancel()
    if (!enabled || !listing?.entries.length || event.defaultPrevented) return
    const list = event.currentTarget
    const row = (event.target as Element).closest<HTMLElement>('[role="option"]')
    if (pointer !== 'transfer' && row?.draggable) return
    const bounds = list.getBoundingClientRect()
    const item = (row ?? list.querySelector('[role="option"]'))?.getBoundingClientRect()
    if (!item?.height) return
    // A native drag can start after the mouse has already crossed another row.
    const y = pointer === 'transfer' ? item.top + item.height / 2 : event.clientY
    gesture.current = {list, pointer, x:event.clientX - bounds.left, y:y - bounds.top,
      height:item.height, additive:event.ctrlKey || event.metaKey}
  }

  function update(drag: Gesture, {clientX, clientY}: Point, finish = false) {
    if (drag.frame !== undefined) cancelAnimationFrame(drag.frame)
    if (!listing || !box.current) return
    const {list, height, additive} = drag
    const bounds = list.getBoundingClientRect()
    const x = Math.max(0, Math.min(bounds.width, clientX - bounds.left))
    const y = Math.max(0, Math.min(bounds.height - 1, clientY - bounds.top))
    if (!drag.range && drag.pointer !== 'transfer') {
      if (Math.hypot(x - drag.x, y - drag.y) < 4) return
      list.setPointerCapture(drag.pointer)
    }
    const top = Math.min(y, drag.y)
    const first = Math.floor(top / height)
    const last = Math.min(listing.entries.length - 1, Math.floor(Math.max(y, drag.y) / height))
    if (finish) {
      const names = listing.entries.slice(first, last + 1).map(entry => entry.name)
      select(additive ? [...new Set([...selectedNames, ...names])] : names)
      const upwards = y < drag.y
      anchor.current = (upwards ? names.at(-1) : names[0]) ?? ''
      const target = names.length ? list.children[upwards ? first : last] as HTMLElement : list
      target.focus({preventScroll:true})
      return
    }
    if (first !== drag.range?.first || last !== drag.range.last) {
      drag.range = {first, last, additive}
      setPreview(drag.range)
    }
    const rect = box.current
    rect.hidden = false
    Object.assign(rect.style, {left:Math.min(x, drag.x) + 'px', top:top + 'px',
      width:Math.abs(x - drag.x) + 'px', height:Math.abs(y - drag.y) + 'px'})

    // Keep the origin in content coordinates while the sticky header stays put.
    const viewport = list.parentElement!
    const edges = viewport.getBoundingClientRect()
    const header = list.previousElementSibling!.getBoundingClientRect()
    const margin = Math.min(16, (edges.bottom - header.bottom) / 4)
    const step = clientY < header.bottom + margin ? -1 : clientY > edges.bottom - margin ? 1 : 0
    if (step) drag.frame = requestAnimationFrame(() => {
      const before = viewport.scrollTop
      viewport.scrollTop += step * 6
      if (viewport.scrollTop !== before) update(drag, {clientX, clientY})
    })
  }

  return {
    box,
    selecting:!!preview,
    isSelected(name: string, index: number) {
      if (!preview) return selectedNames.has(name)
      return (index >= preview.first && index <= preview.last) || (preview.additive && selectedNames.has(name))
    },
    events: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button === 0 && event.pointerType !== 'touch') begin(event, event.pointerId)
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const drag = gesture.current
        if (drag?.pointer === event.pointerId && event.buttons === 1) update(drag, event)
      },
      onPointerUp(event: PointerEvent<HTMLDivElement>) {
        const drag = gesture.current
        if (drag?.pointer !== event.pointerId) return
        if (drag.range) update(drag, event, true)
        cancel()
      },
      onPointerCancel(event: PointerEvent<HTMLDivElement>) {
        if (gesture.current?.pointer === event.pointerId) cancel()
      },
      onLostPointerCapture(event: PointerEvent<HTMLDivElement>) {
        if (event.target === event.currentTarget && gesture.current?.pointer === event.pointerId) cancel()
      },
      onDragStart(event: DragEvent<HTMLDivElement>) {
        begin(event, 'transfer')
      },
      onDragOver(event: DragEvent<HTMLDivElement>) {
        const drag = gesture.current
        if (drag?.pointer !== 'transfer') return
        event.preventDefault()
        update(drag, event)
      },
      onDragLeave(event: DragEvent<HTMLDivElement>) {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        if (gesture.current?.pointer === 'transfer') clearPreview()
      },
      onDrop(event: DragEvent<HTMLDivElement>) {
        const drag = gesture.current
        if (drag?.pointer !== 'transfer') return
        event.preventDefault()
        update(drag, event, true)
        cancel()
      },
      onDragEnd: cancel,
    },
  }
}
