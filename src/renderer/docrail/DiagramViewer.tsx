import {useEffect, useLayoutEffect, useRef, useState} from 'react'
import {Maximize, Minus, Plus, Scan} from 'lucide-react'
import {Dialog} from 'radix-ui'
import {tr} from '../../shared/locale'
import {primaryShortcut} from '../shortcut'
import {ActionButton} from '../components/ActionButton'
import {PopupHeading} from '../components/PopupHeading'

// Both views keep diagram markup inside the same opaque-origin sandbox.
export function Diagram({source,failed,resize}:{source:string; failed:()=>void; resize?:(height:number)=>void}) {
  const frame=useRef<HTMLIFrameElement>(null)
  useEffect(()=>{
    const current=frame.current!
    const timeout=window.setTimeout(failed,10000)
    function receive(event:MessageEvent) {
      if(!current.contentWindow || event.source!==current.contentWindow || event.origin!=='null')return
      if(event.data?.ready) current.contentWindow.postMessage(source,'*')
      else if(event.data?.bad) failed()
      else if(Number.isFinite(event.data?.size)){
        clearTimeout(timeout)
        resize?.(Math.max(80,Math.min(1600,event.data.size)))
      }
    }
    window.addEventListener('message',receive)
    current.src=resize?'./docrail-diagram.html':'./docrail-diagram.html#fit'
    return ()=>{clearTimeout(timeout);window.removeEventListener('message',receive)}
  },[source,failed,resize])
  return <iframe title={tr('Mermaid 흐름도')} sandbox="allow-scripts" ref={frame} referrerPolicy="no-referrer" tabIndex={-1}/>
}

function Chart({source,close}:{source:string;close:()=>void}) {
  const view=useRef<HTMLDivElement>(null)
  const drag=useRef<{x:number;y:number;id:number}|null>(null)
  const [scale,setScale]=useState(100)
  const [failed,setFailed]=useState(false)
  const fail=useRef(()=>setFailed(true))
  const anchor=useRef<{x:number;y:number;scale:number}|null>(null)

  function zoom(by:number,event?:WheelEvent){
    const el=view.current
    if(!el)return
    const bounds=el.getBoundingClientRect()
    const x=event?event.clientX-bounds.left:el.clientWidth/2
    const y=event?event.clientY-bounds.top:el.clientHeight/2
    anchor.current={x,y,scale}
    setScale(previous=>Math.min(500,Math.max(100,previous+by)))
  }
  useLayoutEffect(()=>{
    const el=view.current, from=anchor.current
    if(!el || !from)return
    const ratio=scale/from.scale
    el.scrollLeft=(el.scrollLeft+from.x)*ratio-from.x
    el.scrollTop=(el.scrollTop+from.y)*ratio-from.y
    anchor.current=null
  },[scale])
  useEffect(()=>{
    const el=view.current!
    const wheel=(event:WheelEvent)=>{
      if(!event.ctrlKey && !primaryShortcut(event))return
      event.preventDefault()
      if(event.deltaY)zoom(event.deltaY<0?25:-25,event)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[scale])

  return <Dialog.Content className="workrail-dialog glass-popup dr-viewer" data-slot="dialog-content"
    aria-describedby={undefined} onOpenAutoFocus={event=>{event.preventDefault();view.current?.focus()}}>
    <PopupHeading onClose={close} actions={
      <div className="dr-view-tools">
        <ActionButton iconOnly size="compact" disabled={failed||scale===100} aria-label={tr('축소')} title={tr('축소')} onClick={()=>zoom(-25)}><Minus/></ActionButton>
        <output>{scale}%</output>
        <ActionButton iconOnly size="compact" disabled={failed||scale===500} aria-label={tr('확대')} title={tr('확대')} onClick={()=>zoom(25)}><Plus/></ActionButton>
        <ActionButton iconOnly size="compact" aria-label={tr('화면에 맞추기')} title={tr('화면에 맞추기')} onClick={()=>setScale(100)}><Scan/></ActionButton>
      </div>
    }><Dialog.Title>{tr('차트 크게 보기')}</Dialog.Title></PopupHeading>
    <div className="dr-canvas" ref={view} tabIndex={0} data-movable={scale>100}
      aria-label={tr('확대한 차트는 드래그하거나 방향키로 이동할 수 있습니다.')}
      onPointerDown={e=>{
        const el=e.currentTarget
        if(e.button!==0 || scale===100 || !e.isPrimary)return
        if(e.clientX>=el.getBoundingClientRect().left+el.clientWidth || e.clientY>=el.getBoundingClientRect().top+el.clientHeight)return
        el.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX+el.scrollLeft,y:e.clientY+el.scrollTop,id:e.pointerId}
      }}
      onPointerMove={e=>{
        const origin=drag.current
        if(origin?.id!==e.pointerId)return
        e.currentTarget.scrollTo(origin.x-e.clientX,origin.y-e.clientY)
      }}
      onLostPointerCapture={()=>{drag.current=null}}>
      {failed?<p role="alert">{tr('차트를 열 수 없습니다.')}</p>:
        <div style={{width:scale+'%',height:scale+'%'}}><Diagram source={source} failed={fail.current}/></div>}
    </div>
  </Dialog.Content>
}

export function DiagramViewer({source}:{source:string}){
  const [open,setOpen]=useState(false)
  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild>
      <ActionButton size="compact" aria-label={tr('크게 보기')} title={tr('크게 보기')}><Maximize/><span>{tr('크게 보기')}</span></ActionButton>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="workrail-dialog-overlay"/>
      <Chart source={source} close={()=>setOpen(false)}/>
    </Dialog.Portal>
  </Dialog.Root>
}
