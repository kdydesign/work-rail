import {useEffect, useRef, useState, type DragEvent} from 'react'
import {ArrowLeft, FileText, LibraryBig, PanelLeftOpen, PanelLeftClose, FolderOpen, Search, FileUp, Minus, Plus, Save, Trash2, X} from 'lucide-react'
import {fragmentOf,type MarkdownFile,type Snapshot,type Summary,type Reading} from '../../shared/docrail'
import {tr,formatLocaleDate} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'
import {Select} from '../components/Select'
import {Badge} from '../components/Badge'
import {ConfirmDialog} from '../components/ConfirmDialog'
import {PopupHeading} from '../components/PopupHeading'
import {AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription} from '../components/ui/alert-dialog'
import {primaryShortcut} from '../shortcut'
import {parseDocument} from './markdown'
import {Reader} from './Reader'
import './docrail.css'

type OpenDoc = MarkdownFile & ReturnType<typeof parseDocument> & {key:number;id?:string;reading?:Reading;fragment?:string}
const date=(time:number)=>formatLocaleDate(time,{dateStyle:'medium',timeStyle:'short'})
function description(doc:Summary){return [doc.title,doc.file,date(doc.savedAt)].join(' · ')}

const marginKey='workrail.docrail.margin'
const margins={narrow:'좁은 여백',normal:'기본 여백',wide:'넓은 여백'} as const
function readMargin(){
  try {
    const saved=localStorage.getItem(marginKey)
    if(saved==='narrow'||saved==='wide')return saved
  } catch { /* Reading is still available when preferences cannot be stored. */ }
  return 'normal'
}

export default function DocRail({active}:{active:boolean}) {
  const api=window.docRail!
  const [library,setLibrary]=useState<Summary[]>([])
  const [doc,setDoc]=useState<OpenDoc>()
  const [history,setHistory]=useState<OpenDoc[]>([])
  const [query,setQuery]=useState('')
  const [collapsed,setCollapsed]=useState(false)
  const [small,setSmall]=useState(window.innerWidth<924)
  const [overlay,setOverlay]=useState(false)
  const [find,setFind]=useState(false)
  const [zoom,setZoom]=useState(100)
  const [margin,setMargin]=useState(readMargin)
  const reader=useRef<HTMLElement>(null)
  const [over,setOver]=useState(false)
  const [conflict,setConflict]=useState<Summary>()
  const [remove,setRemove]=useState<Summary>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const working=useRef(false)
  const instance=useRef(0)
  const previewReading=useRef<Reading>(undefined)
  const latest=useRef<{id:string; reading:Reading} | null>(null)
  const debounce=useRef<number>(undefined)
  const visible=small?overlay:!collapsed
  const titleSearch=query.trim().toLocaleLowerCase()
  const items=library.filter(item=>(item.title+' '+item.file).toLocaleLowerCase().includes(titleSearch))
  const preview=doc && !doc.id
  function changeZoom(direction:number){
    setZoom(previous=>Math.min(180,Math.max(80,previous+direction*10)))
  }
  function changeMargin(value:string){
    if(value!=='narrow'&&value!=='normal'&&value!=='wide')return
    setMargin(value)
    try { localStorage.setItem(marginKey,value) } catch { /* Keep this session's selection. */ }
  }
  useEffect(()=>{
    const target=reader.current
    if(!active || !doc || !target || overlay || conflict || remove)return
    const wheel=(event:WheelEvent)=>{
      if((!event.ctrlKey && !primaryShortcut(event)) || !event.deltaY)return
      event.preventDefault()
      changeZoom(event.deltaY<0?1:-1)
    }
    target.addEventListener('wheel',wheel,{passive:false})
    return ()=>target.removeEventListener('wheel',wheel)
  },[active,doc,overlay,conflict,remove])

  function report(reason:unknown) {
    setError(reason instanceof Error?reason.message:tr('문서함 작업을 완료하지 못했습니다. 다시 시도하세요.'))
  }
  function flush(){
    window.clearTimeout(debounce.current)
    const saved=latest.current
    latest.current=null
    if(saved)void api.remember(saved.id,saved.reading).catch(report)
  }
  useEffect(()=>{
    if(!api)return
    let live=true
    void api.list().then(rows=>{if(live)setLibrary(rows)}).catch(report)
    function resize(){setSmall(window.innerWidth<924);setOverlay(false)}
    window.addEventListener('resize',resize)
    window.addEventListener('pagehide',flush)
    return ()=>{live=false;window.removeEventListener('resize',resize);window.removeEventListener('pagehide',flush);flush()}
  },[api])
  useEffect(()=>{if(!active){flush();setOverlay(false);setOver(false)}},[active])
  async function run(task:()=>Promise<void>){
    if(working.current)return
    working.current=true;setBusy(true);setError('')
    try{await task()}catch(reason){report(reason)}finally{working.current=false;setBusy(false)}
  }
  function show(file:MarkdownFile|Snapshot,link?:string){
    const parsed=parseDocument(file.file,file.text)
    if(link && doc){
      const previous={...doc,reading:previewReading.current,fragment:undefined}
      setHistory(stack=>[...stack.slice(-9),previous])
    }else setHistory([])
    flush()
    previewReading.current=undefined
    setDoc({...parsed,...file,key:++instance.current,fragment:link?fragmentOf(link):undefined})
    setOverlay(false);setFind(false)
  }
  function follow(index:number){
    if(!doc?.source)return
    const source=doc.source
    void run(async()=>{
      const target=await api.follow(source,index)
      if(target)show(target,doc.references.links[index])
    })
  }
  function back(){
    const previous=history.at(-1)
    if(!previous || working.current)return
    flush()
    previewReading.current=previous.reading
    setHistory(stack=>stack.slice(0,-1))
    setDoc(previous)
    setError('');setFind(false);setOverlay(false)
  }
  function open(file?:File){
    return run(async()=>{
      const result=file?await api.drop(file):await api.open()
      if(result)show(result)
    })
  }
  function save(choice?:'replace'|'copy'){
    if(!doc || doc.id)return
    return run(async()=>{
      const {text,file,source}=doc
      let title=doc.title
      const same=library.find(row=>row.file===file)
      if(same && !choice){
        const duplicate=await api.match({file,text})
        if(duplicate){
          await api.save({file,text,source},title)
          setDoc({...doc,id:duplicate.id,title:duplicate.title})
          if(previewReading.current)await api.remember(duplicate.id,previewReading.current)
          return
        }
        setConflict(same);return
      }
      if(choice==='copy'){
        let n=2
        while(library.some(item=>item.title===doc.title+' ('+n+')'))n++
        title=doc.title.slice(0,1000)+' ('+n+')'
      }
      const saved=await api.save({file,text,source},title,choice==='replace'?conflict?.id:undefined)
      const {id,savedAt}=saved
      // The reader stays mounted on save. Carry the preview's position over
      // even when the user switches tools without scrolling again.
      if(previewReading.current)void api.remember(id,previewReading.current).catch(report)
      setConflict(undefined)
      setDoc({...doc,id,title:saved.title})
      setLibrary(old=>[{id,title:saved.title,file,savedAt},...old.filter(row=>row.id!==id)])
      setQuery('')
    })
  }
  function drop(event:DragEvent){
    event.preventDefault();setOver(false)
    if(conflict||remove)return
    if(event.dataTransfer.files.length!==1){setError(tr('Markdown 파일 한 개를 놓으세요.'));return}
    void open(event.dataTransfer.files[0])
  }
  useEffect(()=>{
    if(!active || !api)return
    function shortcut(event:KeyboardEvent){
      if(event.isComposing || conflict || remove || document.querySelector('dialog[open],[role="alertdialog"],[role="dialog"]'))return
      if(event.key==='Escape'){setFind(false);setOverlay(false)}
      if(event.altKey && event.key==='ArrowLeft' && history.length){event.preventDefault();back();return}
      if(!primaryShortcut(event)||event.shiftKey||event.altKey)return
      const key=event.key.toLowerCase()
      if(!['s','o','f'].includes(key))return
      event.preventDefault()
      if(key==='s')void save()
      if(key==='o')void open()
      if(key==='f'&&doc)setFind(true)
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  })
  if(!api)return <p role="alert">{tr('문서함을 열 수 없습니다.')}</p>
  function group(time:number){
    const today=new Date().setHours(0,0,0,0)
    const day=Math.round((today-new Date(time).setHours(0,0,0,0))/86400000)
    return day<=0?tr('오늘'):day===1?tr('어제'):day<7?tr('최근 7일'):tr('이전')
  }
  return <main className="docrail" aria-label="DocRail" hidden={!active} data-focus={!visible || small} data-small={small}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();setOver(true)}}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setOver(false)}} onDrop={drop}>
    {small&&overlay&&<div className="dr-shade" onClick={()=>setOverlay(false)}/>}
    {visible && <aside className="dr-library dr-panel">
      <div className="dr-title"><LibraryBig/><h2>{tr('저장한 문서')}</h2><span>{library.length}</span>
        <ActionButton aria-label={tr('문서함 접기')} title={tr('문서함 접기')} iconOnly onClick={()=>small?setOverlay(false):setCollapsed(true)}><PanelLeftClose/></ActionButton>
      </div>
      <label className="dr-query"><Search/><input type="search" value={query} placeholder={tr('제목 또는 파일명 검색')}
        aria-label={tr('제목 또는 파일명 검색')} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="dr-items">
        {!items.length && <p>{library.length?tr('검색 결과가 없습니다.'):tr('저장한 문서가 없습니다.')}</p>}
        {items.map((item,i)=><div key={item.id}>
          {(!i||group(item.savedAt)!==group(items[i-1].savedAt))&&<h3>{group(item.savedAt)}</h3>}
          <div className="dr-entry" data-selected={doc?.id===item.id}>
            <button className="dr-select" title={description(item)} disabled={busy} aria-current={doc?.id===item.id?'page':undefined}
              onClick={()=>{if(doc?.id===item.id){setOverlay(false);return}void run(async()=>show(await api.read(item.id)))}}>
              <FileText/><span><b>{item.title}</b><small>{item.file}</small></span>
            </button>
            <ActionButton iconOnly size="compact" tone="danger" aria-label={tr('{0} 삭제',item.title)} disabled={busy} onClick={()=>setRemove(item)}><Trash2/></ActionButton>
          </div>
        </div>)}
      </div>
      <button className="dr-import" disabled={busy} onClick={()=>void open()}><FileUp/>{tr('파일 열기')}<small>{tr('.md 파일을 여기로 끌어오세요')}</small></button>
    </aside>}
    <section ref={reader} className="dr-reader dr-panel" data-margin={margin} inert={small&&overlay}>
      <div className="dr-toolbar">
        {history.length>0 && <ActionButton iconOnly title={tr('뒤로 가기')} aria-label={tr('뒤로 가기')} disabled={busy} onClick={back}><ArrowLeft/></ActionButton>}
        {!visible&&<ActionButton aria-label={tr('문서함 펼치기')} title={tr('문서함 펼치기')} onClick={()=>small?setOverlay(true):setCollapsed(false)}><PanelLeftOpen/><span>{tr('문서함')}</span></ActionButton>}
        <FileText/><b title={doc?.file}>{doc?.file??'DocRail'}</b>
        {doc&&<Badge tone={preview?'attention':'success'} size="compact">{preview?tr('미리보기'):tr('저장됨')}</Badge>}
        <div className="dr-actions">
          <ActionButton iconOnly aria-label={tr('파일 열기')} title={tr('파일 열기')} disabled={busy} onClick={()=>void open()}><FolderOpen/></ActionButton>
          <ActionButton iconOnly aria-label={tr('본문에서 찾기')} title={tr('본문에서 찾기')} disabled={!doc} onClick={()=>setFind(!find)}><Search/></ActionButton>
          <Select size="toolbar" label={tr('본문 여백')} value={margin} escapeClipping singleLineOptions
            options={Object.entries(margins).map(([value,label])=>({value,label:tr(label)}))} onChange={changeMargin}/>
          <div className="dr-zoom">
            <ActionButton iconOnly size="compact" aria-label={tr('글자 작게')} disabled={zoom<=80} onClick={()=>changeZoom(-1)}><Minus/></ActionButton>
            <ActionButton size="compact" onClick={()=>setZoom(100)}>{zoom}%</ActionButton>
            <ActionButton iconOnly size="compact" aria-label={tr('글자 크게')} disabled={zoom>=180} onClick={()=>changeZoom(1)}><Plus/></ActionButton>
          </div>
          <ActionButton variant="solid" disabled={!preview || busy} onClick={()=>void save()}><Save/>{tr('저장')}</ActionButton>
        </div>
      </div>
      {!!error && <div className="dr-error" role="alert">{error}<ActionButton iconOnly aria-label={tr('닫기')} onClick={()=>setError('')}><X/></ActionButton></div>}
      {doc?<Reader key={doc.key} html={doc.html} active={active} initial={doc.reading} zoom={zoom}
        source={doc.source} references={doc.references} fragment={doc.fragment} follow={follow} notice={setError}
        remember={reading=>{
          previewReading.current=reading
          if(!doc.id)return
          latest.current={id:doc.id,reading}
          window.clearTimeout(debounce.current)
          debounce.current=window.setTimeout(flush,300)
        }} find={find} closeFind={()=>setFind(false)}/>:
        <button className="dr-empty" disabled={busy} onClick={()=>void open()}>
          <FileUp/><strong>{tr('Markdown 파일을 놓으세요')}</strong>
          <span>{tr('저장을 누르면 이 PC에 사본을 보관합니다.')}</span>
        </button>}
    </section>
    {over&&<div className="dr-cover"><FileUp/>{tr('여기에 놓아 미리보기')}</div>}
    {remove&&<ConfirmDialog title={tr('문서함에서 삭제할까요?')} message={description(remove)+' · '+tr('원본 파일은 유지됩니다.')}
      confirmLabel={tr('삭제')} onCancel={()=>setRemove(undefined)} onConfirm={()=>{void run(async()=>{
        const {id}=remove
        setRemove(undefined);await api.remove(id)
        setHistory(stack=>stack.filter(previous=>previous.id!==id))
        if(id===doc?.id){latest.current=null;setDoc(undefined);setFind(false);setHistory([])}
        setLibrary(old=>old.filter(item=>item.id!==id))
      })}}/>}
    {conflict&&<AlertDialog open><AlertDialogContent className="confirm glass-popup" onEscapeKeyDown={()=>setConflict(undefined)}>
      <PopupHeading onClose={()=>setConflict(undefined)}><AlertDialogTitle>{tr('같은 파일명이 있습니다')}</AlertDialogTitle></PopupHeading>
      <AlertDialogDescription className="glass-popup-body">{description(conflict)}</AlertDialogDescription>
      <div className="glass-popup-footer">
        <ActionButton disabled={busy} onClick={()=>setConflict(undefined)}>{tr('취소')}</ActionButton>
        <ActionButton disabled={busy} variant="soft" onClick={()=>void save('replace')}>{tr('기존 문서 갱신')}</ActionButton>
        <ActionButton disabled={busy} variant="solid" onClick={()=>void save('copy')}>{tr('새 문서로 저장')}</ActionButton>
      </div>
    </AlertDialogContent></AlertDialog>}
  </main>
}
