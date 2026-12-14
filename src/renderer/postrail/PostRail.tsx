import {postRailDiagnostic} from '../../shared/postrail-display'
import { tr } from '../../shared/locale'
import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react'
import type {PostRailController} from './usePostRail'
import type {PostRailResultTarget} from '../workrail/PostRailWidget'
import {Sidebar} from './Sidebar'
import {EnvironmentManagerButton} from './EnvironmentDialog'
import {RequestEditor} from './RequestEditor'
import {ResponsePane, ResultsFooter} from './Results'
import './postrail-workspace.css'

export function PostRail({postrail, active, onDirtyChange, resultTarget, onResultOpened}: {
  postrail:PostRailController;active:boolean;onDirtyChange?:(dirty:boolean)=>void
  resultTarget?:PostRailResultTarget|null;onResultOpened?:()=>void
}) {
  const {library,run,error} = postrail
  const [requestId,setRequestId] = useState<string|null>(null)
  const [picked,setPicked] = useState<{runId:string,iteration:string}|null>(null)
  const [environmentOpen,setEnvironmentOpen] = useState(false)
  const [consoleKey,setConsoleKey] = useState(0)
  const [resultsKey,setResultsKey] = useState(0)
  const [bodyFocusKey,setBodyFocusKey] = useState(0)
  const [unavailable,setUnavailable] = useState(false)
  const [pointerFocus,setPointerFocus] = useState(false)
  const [ratio,setRatio] = useState(30)
  const area = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState(1000)
  const [sidebar, setSidebar] = useState<number | null>(null)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setAvailable(entry.contentRect.width)
    })
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])
  const maxSidebar = Math.floor(available * 0.45)
  const minSidebar = Math.min(160, maxSidebar)
  const defaultSidebar = available < 780 ? 226 : 268
  const clampSidebar = (width:number) => Math.min(maxSidebar, Math.max(minSidebar, Math.round(width)))
  const sidebarWidth = clampSidebar(sidebar ?? defaultSidebar)
  useEffect(()=>{
    if (!active || !resultTarget) return
    const matches = run?.runId === resultTarget.runId
    setUnavailable(!matches)
    if (matches) {
      setRequestId(resultTarget.requestId)
      setPicked(resultTarget)
      if (resultTarget.repeat || run?.total !== '1') setResultsKey(key=>key+1)
      setBodyFocusKey(key=>key+1)
    }
    onResultOpened?.()
  },[active,resultTarget,run?.runId,onResultOpened])
  const resize = (value:number)=>setRatio(Math.max(10,Math.min(90,Math.round(value))))
  const request = library.requests.find(r=>r.id===requestId) ?? library.requests[0] ?? null
  const selected = run && picked?.runId===run.runId ? picked.iteration : run?.completed && run.completed!=='0' ? run.completed : ''
  return <section className="workrail-screen postrail-workspace" aria-label="PostRail" hidden={!active}
    data-pointer-focus={pointerFocus} onPointerDownCapture={()=>setPointerFocus(true)}
    onKeyDownCapture={e=>{if(e.key==='Tab')setPointerFocus(false)}}>
    {error && <div role="alert" className="pr-workspace-alert">{postRailDiagnostic(error)}
      <button onClick={()=>{postrail.clearError();void postrail.refresh()}}>{tr("다시 읽기")}</button></div>}
    <div ref={area} className="pr-workarea" style={{'--pr-sidebar-width':sidebarWidth+'px'} as CSSProperties}>
      <Sidebar postrail={postrail} selectedId={request?.id ?? null} onSelect={setRequestId}/>
      <div className="pr-sidebar-divider pane-divider" role="separator" aria-orientation="vertical"
        aria-label={tr("환경과 요청 영역 크기")} aria-valuemin={minSidebar} aria-valuemax={maxSidebar}
        aria-valuenow={sidebarWidth} tabIndex={0} onDoubleClick={()=>setSidebar(null)}
        onKeyDown={event=>{
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          setSidebar(clampSidebar(sidebarWidth + (event.key === 'ArrowLeft' ? -12 : 12)))
        }}
        onPointerDown={event=>{if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId)}}
        onPointerMove={event=>{
          const grip = event.currentTarget
          if (!grip.hasPointerCapture(event.pointerId)) return
          const left = grip.previousElementSibling!.getBoundingClientRect().left
          setSidebar(clampSidebar(event.clientX - left - grip.offsetWidth/2))
        }}/>
      <div className="pr-editor-column" style={{'--pr-request-share':ratio,'--pr-response-share':100-ratio} as CSSProperties}>
        <RequestEditor postrail={postrail} request={request} onDirtyChange={onDirtyChange}
          onOpenEnvironment={()=>setEnvironmentOpen(true)} onOpenConsole={()=>setConsoleKey(key=>key+1)}/>
        <div className="pr-resizer pane-divider" role="separator" aria-orientation="horizontal" aria-label={tr("요청과 응답 영역 크기")}
          aria-valuemin={10} aria-valuemax={90} aria-valuenow={ratio} tabIndex={0}
          onDoubleClick={()=>setRatio(30)} onKeyDown={event=>{
            if(event.key==='ArrowUp'||event.key==='ArrowDown'){
              event.preventDefault();resize(ratio+(event.key==='ArrowUp'?-5:5))
            }
          }}
          onPointerDown={event=>event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={event=>{
            const grip=event.currentTarget
            if(!grip.hasPointerCapture(event.pointerId)) return
            const upper=grip.previousElementSibling?.getBoundingClientRect(), lower=grip.nextElementSibling?.getBoundingClientRect()
            if(upper && lower && upper.height+lower.height>0) resize(100*(event.clientY-upper.top-grip.offsetHeight/2)/(upper.height+lower.height))
          }}/>
        {unavailable ? <section className="pr-pane" role="alert">{tr("이 실행의 결과가 교체되어 열 수 없습니다.")}<button onClick={()=>setUnavailable(false)}>{tr("현재 실행 보기")}</button></section> :
        <ResponsePane bodyFocusKey={bodyFocusKey} key={run?.runId} postrail={postrail} active={active} selected={selected}/>}
      </div>
    </div>
    <ResultsFooter openResults={resultsKey} openConsole={consoleKey} requestId={request?.id} postrail={postrail} selected={selected} active={active}
      onSelect={iteration=>run && setPicked({runId:run.runId,iteration})}
      environmentButton={<EnvironmentManagerButton postrail={postrail} open={environmentOpen} onOpenChange={setEnvironmentOpen}/>}/>
  </section>
}
