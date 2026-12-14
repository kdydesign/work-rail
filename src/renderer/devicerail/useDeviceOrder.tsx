import {useLayoutEffect, useRef, useState, type DragEvent} from 'react'
import {tr} from '../../shared/locale'
import {OrderGrip} from '../components/OrderGrip'
import {deviceError, type DeviceRailController} from './useDeviceRail'

export function useDeviceOrder(items: {id: string; name: string}[],
  rail: DeviceRailController, reportError: (message: string) => void, deviceId?: string) {
  const kind = deviceId === undefined ? 'device' : 'macro'
  const [dragging, setDragging] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const keyboardGrip = useRef<HTMLButtonElement | null>(null)
  const draggingIndex = items.findIndex(item => item.id === dragging)
  const canMove = items.length > 1 && !moving

  useLayoutEffect(() => {
    if (!moving && keyboardGrip.current) {
      if (document.activeElement === document.body) keyboardGrip.current.focus()
      keyboardGrip.current = null
    }
  }, [moving])

  function stopDrag() { setDragging(null); setTarget(null) }
  async function move(id: string, targetId: string, grip?: HTMLButtonElement) {
    if (id === targetId || pending.current || !canMove) return
    pending.current = true
    keyboardGrip.current = grip ?? null
    setMoving(true)
    setNotice('')
    reportError('')
    try {
      const saved = await rail.perform(api => deviceId === undefined ? api.moveDevice(id, targetId) : api.moveMacro(deviceId, id, targetId))
      const list = kind === 'device' ? saved?.devices : saved?.devices.find(d => d.id === deviceId)?.macros
      const position = list?.findIndex(item => item.id === id) ?? -1
      if (list && position >= 0) setNotice(kind === 'device'
        ? tr("{0} 장비를 {1}번째로 옮겼습니다.", list[position].name, position + 1)
        : tr("{0} 매크로를 {1}번째로 옮겼습니다.", list[position].name, position + 1))
    } catch (cause) {
      reportError(deviceError(cause))
    } finally {
      pending.current = false
      setMoving(false)
    }
  }
  function row(index: number) {
    const {id} = items[index]
    return {
      'data-drop': target === id && draggingIndex >= 0 && draggingIndex !== index
        ? (draggingIndex < index ? 'after' : 'before') : undefined,
      onDragOver(event: DragEvent) {
        if (draggingIndex === -1) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setTarget(id)
      },
      onDrop(event: DragEvent) {
        if (draggingIndex === -1 || !dragging) return
        event.preventDefault()
        void move(dragging, id)
        stopDrag()
      },
    }
  }
  function grip(index: number) {
    const {id, name} = items[index]
    return <OrderGrip name={name} id={id} dragType={'application/x-workrail-' + kind} enabled={canMove}
      onStart={() => setDragging(id)} onEnd={stopDrag}
      onStep={(direction, button) => {
        const neighbor = items[index + direction]
        if (neighbor) void move(id, neighbor.id, button)
      }}/>
  }
  function leave(event: DragEvent) {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setTarget(null)
  }
  return {grip, row, leave, notice}
}
