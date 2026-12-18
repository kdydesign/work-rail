import { ActionButton } from '../components/ActionButton'
import {Activity, useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react'
import {CalendarDays, Monitor, Pencil, ScanLine} from 'lucide-react'
import {HomeWidgetEditContext, type HomeWidgetEdit} from './HomeWidgetHeader'
import {tr} from '../../shared/locale'
import {ToolIcon} from './ToolIcon'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '../components/ui/select'
import {defaultLayout, layoutKey, homeColumns, homeRowStep, readLayout, resizeWidget, widgetBounds, widgetColumns, wideHome, widgetTitles,
  type HomeLayout, type WidgetId, type WidgetSize} from './homeLayout'

const primary = (id:WidgetId) => id === 'today' || id === 'environment'
const step:Record<string, number> = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1}

function sizeHint(id?:WidgetId) {
  if (!id) return tr('모서리를 끌거나 방향키로 조절하세요')
  const {minColumns,maxColumns,minRows,maxRows} = widgetBounds[id]
  return tr('{0} · {1}–{2}칸 · {3}–{4}px',tr(widgetTitles[id]),minColumns,maxColumns,minRows*homeRowStep,maxRows*homeRowStep)
}

function dragSteps(start:number, end:number, unit:number, viewport:number) {
  // The last handle can be closer to the screen edge than half a step.
  const distance = end - start
  if (distance >= 6 && distance < unit / 2 && end >= viewport - 1) return 1
  return Math.round(distance / unit)
}

const widgetTools = {sharing:'planrail', node:'node', post:'postrail', device:'devicerail', file:'filerail'} as const
function WidgetOptionIcon({id}: {id:WidgetId}) {
  if (id === 'today') return <CalendarDays size={15} aria-hidden="true"/>
  if (id === 'environment') return <Monitor size={15} aria-hidden="true"/>
  if (id === 'capture') return <ScanLine size={15} aria-hidden="true"/>
  return <ToolIcon tool={widgetTools[id]} size={15}/>
}

export function HomeGrid({date, widgets, onFileEditChange}: {
  date:ReactNode; widgets:Record<WidgetId, ReactNode>; onFileEditChange?:(edit:HomeWidgetEdit | null) => void
}) {
  const [layout, setLayout] = useState(readLayout)
  const [editing, setEditing] = useState(false)
  const [wide, setWide] = useState(() => window.innerWidth >= wideHome)
  const [focused, setFocused] = useState<WidgetId>()
  useLayoutEffect(() => {
    if (!editing) return
    const update = () => setWide(window.innerWidth >= wideHome)
    update()
    window.addEventListener('resize',update)
    return () => window.removeEventListener('resize',update)
  }, [editing])
  const [saveError, setSaveError] = useState(false)
  const [preview, setPreview] = useState<{id:WidgetId; size:WidgetSize} | null>(null)
  const [dragOver, setDragOver] = useState<WidgetId | null>(null)
  const dragged = useRef<WidgetId | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const available = layout.order.filter(id => widgets[id])
  const visible = available.filter(id => !layout.hidden.includes(id))
  const addable = layout.hidden.filter(id => widgets[id])
  const sizeOf = (id:WidgetId) => preview?.id === id ? preview.size : layout.sizes[id]
  // Only old layouts can contain a fraction of a column. Preserve those widths until edited.
  const legacy = visible.some(id => !Number.isInteger(widgetColumns(id,sizeOf(id))))

  const save = useCallback((next:HomeLayout) => {
    try {
      localStorage.setItem(layoutKey, JSON.stringify(next))
      setLayout(next)
      setSaveError(false)
    } catch { setSaveError(true) }
  }, [])
  const move = useCallback((id:WidgetId, target:WidgetId | undefined) => {
    if (!target || id === target) return
    const order = layout.order.filter(other => other !== id)
    order.splice(layout.order.indexOf(target), 0, id)
    save({...layout, order})
  }, [layout, save])
  const remove = useCallback((id:WidgetId) => save({...layout, hidden:[...layout.hidden, id]}), [layout, save])
  const startDrag = useCallback((id:WidgetId, data:DataTransfer) => {
    dragged.current = id
    data.setData('application/x-workrail-widget', id)
    data.effectAllowed = 'move'
  }, [])
  const endDrag = useCallback(() => {dragged.current = null; setDragOver(null)}, [])
  useLayoutEffect(() => {
    const element = grid.current
    if (!editing || !element) return
    // Capture on the DOM grid so FileRail's portal and file-drop handler share
    // the same widget drop targets as the other tiles.
    function handleDrag(event:DragEvent) {
      if (!dragged.current || !(event.target instanceof Element)) return
      const target = event.target.closest<HTMLElement>('.home-tile')?.dataset.widget as WidgetId | undefined
      if (!target || !event.dataTransfer) return
      event.preventDefault()
      event.stopPropagation()
      if (event.type === 'drop') {
        move(dragged.current, target)
        endDrag()
      } else {
        event.dataTransfer.dropEffect = 'move'
        setDragOver(target === dragged.current ? null : target)
      }
    }
    element.addEventListener('dragover', handleDrag, true)
    element.addEventListener('drop', handleDrag, true)
    return () => {
      element.removeEventListener('dragover', handleDrag, true)
      element.removeEventListener('drop', handleDrag, true)
    }
  }, [editing, move, endDrag])
  return <>
    <div className="workrail-page-heading home-grid-heading">
      {date}
      {!editing ? <button type="button" className="workrail-link home-edit-pencil" aria-label={tr('위젯 편집')}
        title={tr('위젯 편집')} onClick={() => setEditing(true)}><Pencil size={15}/></button> : <>
        <span className="home-size-hint">{sizeHint(preview?.id ?? focused)}</span>
        <Select value="" disabled={!addable.length} onValueChange={id => save({...layout, hidden:layout.hidden.filter(other => other !== id)})}>
          <SelectTrigger className="select-trigger" data-compact aria-label={tr('위젯 추가')}><SelectValue placeholder={tr('위젯 추가')}/></SelectTrigger>
          <SelectContent className="select-popover home-widget-picker" data-compact position="popper" align="start" sideOffset={3}>
            {addable.map(id => <SelectItem key={id} value={id} textValue={tr(widgetTitles[id])}>
              <span className="home-widget-option"><WidgetOptionIcon id={id}/><span>{tr(widgetTitles[id])}</span></span>
            </SelectItem>)}
          </SelectContent>
        </Select>
        <ActionButton size="compact" className="workrail-control" onClick={() => save(defaultLayout())}>{tr('기본 배치 복원')}</ActionButton>
        <ActionButton variant="solid" size="compact" className="workrail-control" onClick={() => { setEditing(false); setFocused(undefined); setPreview(null) }}>{tr('편집 완료')}</ActionButton>
      </>}
      {saveError && <span role="alert">{tr('위젯 배치를 저장하지 못했습니다.')}</span>}
    </div>
    <div ref={grid} className="workrail-home-grid" data-legacy={legacy || undefined} data-editing={editing || undefined}
      style={{'--columns':homeColumns, '--row-step':homeRowStep+'px'} as CSSProperties}>
      {available.map(id => {
        const index = visible.indexOf(id)
        const size = sizeOf(id)
        const columns = widgetColumns(id,size)
        const title = tr(widgetTitles[id])
        return <Activity key={id} mode={index < 0 ? 'hidden' : 'visible'}><div className="home-tile" data-widget={id}
          data-kind={primary(id) ? 'primary' : id === 'file' || id === 'capture' ? id : 'summary'}
          data-sized={size?.height !== undefined || undefined}
          data-drag-over={dragOver === id || undefined}
          style={{'--tile-width':columns / homeColumns, '--tile-columns':columns, '--tile-rows':widgetBounds[id].rows, height:size?.height} as CSSProperties}>
          <TileEdit id={id} title={title} editing={editing} previous={visible[index - 1]} next={visible[index + 1]}
            move={move} remove={remove} startDrag={startDrag} endDrag={endDrag}
            onFileEditChange={id === 'file' ? onFileEditChange : undefined}>
            {widgets[id]}
          </TileEdit>
          {editing && <ResizeHandle id={id} title={title} size={layout.sizes[id]} wide={wide} onFocusChange={setFocused}
              onPreview={value => setPreview(value ? {id, size:value} : null)}
              onSave={value => save({...layout, sizes:{...layout.sizes, [id]:value}})}/>}
        </div></Activity>
      })}
    </div>
  </>
}

function TileEdit({id, title, editing, previous, next, move, remove, startDrag, endDrag, onFileEditChange, children}: {
  id:WidgetId; title:string; editing:boolean; previous?:WidgetId; next?:WidgetId; children:ReactNode
  move:(id:WidgetId, target?:WidgetId) => void; remove:(id:WidgetId) => void
  startDrag:(id:WidgetId, data:DataTransfer) => void; endDrag:() => void
  onFileEditChange?:(edit:HomeWidgetEdit | null) => void
}) {
  const edit = useMemo<HomeWidgetEdit | null>(() => editing ? {
    title, startDrag:event => startDrag(id, event.dataTransfer), endDrag,
    move:direction => move(id, direction < 0 ? previous : next), remove:() => remove(id),
  } : null, [editing, id, title, previous, next, move, remove, startDrag, endDrag])
  // FileRail's session owns its portal from outside the grid.
  useLayoutEffect(() => {
    if (!onFileEditChange) return
    onFileEditChange(edit)
    return () => onFileEditChange(null)
  }, [edit, onFileEditChange])
  return <HomeWidgetEditContext value={edit}>{children}</HomeWidgetEditContext>
}

function ResizeHandle({id, title, size, wide, onFocusChange, onPreview, onSave}: {
  wide:boolean; onFocusChange:(id?:WidgetId) => void
  id:WidgetId; title:string; size?:WidgetSize; onPreview:(value:WidgetSize | null) => void; onSave:(value:WidgetSize) => void
}) {
  const gesture = useRef<{pointer:number; x:number; y:number; column:number; height:number; dx:number; dy:number} | null>(null)
  const [meter, setMeter] = useState<string>()
  const bounds = widgetBounds[id]
  const instructions = wide ? tr('방향키로 너비와 높이를 조절합니다.') : tr('위아래 방향키로 높이를 조절합니다.')
  function measure(button:HTMLButtonElement) {
    const tile = button.parentElement!
    const grid = tile.parentElement!
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 0
    return {column:(grid.clientWidth + gap) / homeColumns, height:tile.offsetHeight || bounds.rows * homeRowStep}
  }
  function display(next:WidgetSize, height:number) {
    const pixels = next.height ?? height
    setMeter(!wide ? pixels+'px' :
      tr('{0} / {1}칸 · {2}px', Number(widgetColumns(id,next).toFixed(2)), homeColumns, pixels))
  }
  function commit(next:WidgetSize) {
    if (size?.height !== next.height || size?.width !== next.width) onSave(next)
  }
  function cancel() {
    gesture.current = null
    onPreview(null)
    setMeter(undefined)
  }
  function updated(event:React.PointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (!start || start.pointer !== event.pointerId) return
    const dx = wide ? dragSteps(start.x,event.clientX,start.column,window.innerWidth) : 0
    const dy = dragSteps(start.y,event.clientY,homeRowStep,window.innerHeight)
    if (event.type === 'pointermove' && start.dx === dx && start.dy === dy) return
    start.dx = dx
    start.dy = dy
    return resizeWidget(id,size,start.height,dx,dy)
  }
  return <>
    {meter && <span className="home-size-preview" role="status">{meter}</span>}
    <button type="button" className="home-resize" aria-label={tr('{0} 크기 조절', title)}
    title={instructions} aria-description={instructions}
    onFocus={() => onFocusChange(id)}
    onPointerDown={event => {
      if (event.button !== 0 || gesture.current) return
      event.currentTarget.setPointerCapture(event.pointerId)
      const start = {pointer:event.pointerId, x:event.clientX, y:event.clientY, dx:0, dy:0, ...measure(event.currentTarget)}
      gesture.current = start
      display(size ?? {}, start.height)
      onPreview(size ?? {})
    }}
    onPointerMove={event => {
      const next = updated(event)
      if (!next) return
      display(next,gesture.current!.height)
      onPreview(next)
    }}
    onPointerUp={event => {
      const next = updated(event)
      if (next) { commit(next); cancel() }
    }}
    onPointerCancel={event => { if (gesture.current?.pointer === event.pointerId) cancel() }}
    onLostPointerCapture={event => { if (gesture.current?.pointer === event.pointerId) cancel() }}
    onBlur={() => { onFocusChange(); if (!gesture.current) setMeter(undefined) }}
    onKeyDown={event => {
      if (event.key === 'Escape') { cancel(); return }
      if (!step[event.key] || gesture.current) return
      event.preventDefault()
      const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      if (horizontal && !wide) return
      const {height} = measure(event.currentTarget)
      const next = resizeWidget(id,size,height,horizontal ? step[event.key] : 0,horizontal ? 0 : step[event.key])
      display(next,height)
      commit(next)
    }}><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 13 13 3M8 13l5-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
    </svg></button>
  </>
}
