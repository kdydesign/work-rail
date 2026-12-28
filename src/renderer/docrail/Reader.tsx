import {useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {ChevronDown, ChevronUp, List, X} from 'lucide-react'
import {webAddress,type DocumentReferences,type Reading} from '../../shared/docrail'
import {tr} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'
import {CodeBlock} from './CodeBlock'
import {Resources} from './Resources'
import {documentAnchors,findRanges} from './navigation'

type Section = {title:string; level:number; node:HTMLElement}
type Props = {
  html:string; initial?:Reading; remember:(value:Reading)=>void
  active:boolean; find:boolean; closeFind:()=>void; zoom:number
  references:DocumentReferences; source?:string; fragment?:string
  follow:(index:number)=>void; notice:(message:string)=>void
}

function FindBar({root,close}:{root:HTMLElement;close:()=>void}) {
  const [query,setQuery]=useState('')
  const [hits,setHits]=useState<Range[]>([])
  const [index,setIndex]=useState(0)
  useEffect(()=>{
    function scan() {
      const matches=query?findRanges(root,query):[]
      setHits(matches);setIndex(0)
    }
    scan()
    const watch=new MutationObserver(changes=>{
      // Loading a diagram near the viewport must not reset the selected match.
      if(changes.some(change=>!(change.target as Element).closest?.('.dr-chart,.dr-block-head')))scan()
    })
    watch.observe(root,{subtree:true,childList:true})
    return ()=>watch.disconnect()
  },[root,query])
  useEffect(()=>{
    if(!CSS.highlights)return
    CSS.highlights.set('docrail-found',new Highlight(...hits))
    const match=hits[index]
    if(match){
      CSS.highlights.set('docrail-focus',new Highlight(match))
      const sc=root.parentElement!
      sc.scrollTop+=match.getBoundingClientRect().top-sc.getBoundingClientRect().top-sc.clientHeight/3
    }
    return ()=>{CSS.highlights.delete('docrail-found');CSS.highlights.delete('docrail-focus')}
  },[hits,index,root])
  function move(n:number){if(hits.length)setIndex((index+n+hits.length)%hits.length)}
  return <div className="dr-find">
    <input type="search" aria-label={tr('본문에서 찾기')} placeholder={tr('본문에서 찾기')} autoFocus value={query}
      onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
        if(e.key==='Escape'){e.preventDefault();close()}
        if(e.key==='Enter')move(e.shiftKey?-1:1)
      }}/>
    <small>{hits.length?index+1:0} / {hits.length}{hits.length===5000?'＋':''}</small>
    <ActionButton iconOnly size="compact" aria-label={tr('이전 검색 결과')} onClick={()=>move(-1)}><ChevronUp/></ActionButton>
    <ActionButton iconOnly size="compact" aria-label={tr('다음 검색 결과')} onClick={()=>move(1)}><ChevronDown/></ActionButton>
    <ActionButton iconOnly size="compact" aria-label={tr('닫기')} onClick={close}><X/></ActionButton>
  </div>
}

function Outline({heads,index,fraction,jump}:{heads:Section[];index:number;fraction:number;jump:(i:number)=>void}) {
  const [open,setOpen]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const list=useRef<HTMLDivElement>(null)
  const timer=useRef<number>(undefined)
  const radius=7
  const count=radius*2+1
  const start=Math.min(Math.max(0,index-radius),Math.max(0,heads.length-count))
  useEffect(()=>{
    if(open)list.current?.children[index]?.scrollIntoView?.({block:'nearest'})
  },[index,open])
  useEffect(()=>()=>window.clearTimeout(timer.current),[])
  const show=()=>{window.clearTimeout(timer.current);setOpen(true)}
  const focus=(i:number)=> (list.current?.children[i] as HTMLElement|undefined)?.focus()
  if(!heads.length)return null
  return <div ref={root} className="dr-outline" onMouseEnter={show}
    onMouseLeave={()=>{timer.current=window.setTimeout(()=>{if(!root.current?.contains(document.activeElement))setOpen(false)},200)}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={e=>{
      if(e.key==='Escape'){trigger.current?.focus();setOpen(false)}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault()
        const old=Array.from(list.current?.children??[]).indexOf(document.activeElement!)
        focus(old<0?index:Math.max(0,Math.min(heads.length-1,old+(e.key==='ArrowDown'?1:-1))))
      }
    }}>
    <button className="dr-ticks" aria-label={tr('목차 펼치기')} aria-expanded={open} ref={trigger}
      onFocus={show} onClick={()=>{show();requestAnimationFrame(()=>focus(index))}}>
      {heads.slice(start,start+count).map(({level},n)=>{
        const i=start+n
        const weight=Math.max(0,1-Math.abs(i-index-fraction)/2)
        return <i key={i} data-current={i===index} style={{width:(i===index?18:Math.max(5,14-2*level)+4*weight)+'px'}}/>
      })}
    </button>
    {open && <div role="navigation" aria-label={tr('목차')} className="dr-contents">
      <strong><List size={16}/>{tr('목차')} <small>{heads.length}</small></strong>
      <div ref={list}>{heads.map(({level,title},i)=>
        <button key={i} aria-current={index===i?'location':undefined} title={title}
          style={{paddingInlineStart:12+(level-1)*12}} onClick={()=>{setOpen(false);jump(i)}}>{title}</button>)}</div>
    </div>}
  </div>
}

export function Reader({html,initial,remember,active,find,closeFind,zoom,references,source,fragment,follow,notice}: Props) {
  const scroll=useRef<HTMLDivElement>(null)
  const article=useRef<HTMLElement>(null)
  const [heads,setHeads]=useState<Section[]>([])
  const [blocks,setBlocks]=useState<ReactNode[]>([])
  const [point,setPoint]=useState({index:0,pct:0,fraction:0})
  const position=useRef(initial)
  const pending=useRef(fragment)
  const lookup=useRef<ReturnType<typeof documentAnchors>>(undefined)
  const onRead=useRef(remember)
  onRead.current=remember
  useLayoutEffect(()=>{
    const element=article.current!
    // Only sanitized markup and reference indices enter the reader.
    element.innerHTML=html
    element.querySelectorAll<HTMLAnchorElement>('a[data-dr-link]').forEach(a=>{
      const index=Number(a.dataset.drLink)
      const ref=references.links[index]
      if(!ref)return
      const web=webAddress(ref)
      a.href=web?.href??(ref.startsWith('#')?ref:'#docrail-'+index)
      a.draggable=false
      a.title=ref
      if(web)a.className='dr-web-link'
    })
    element.querySelectorAll('table').forEach(table=>{
      const box=document.createElement('div')
      box.className='dr-table';table.replaceWith(box);box.append(table)
    })
    const headings=Array.from(element.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6'))
      .map(node=>({title:node.textContent.trim(),level:Number(node.tagName.slice(1)),node})).filter(h=>h.title)
    lookup.current=documentAnchors(element,headings.map(h=>h.node))
    setHeads(headings)
    setBlocks(Array.from(element.querySelectorAll('pre'),(pre,i)=>{
      const code=pre.querySelector('code')!
      const target=document.createElement('div')
      pre.replaceWith(target)
      return createPortal(<CodeBlock language={code.className.replace(/^language-/,'')} source={code.textContent.replace(/\n$/,'')}/>,target,String(i))
    }))
  },[html,references])

  useLayoutEffect(()=>{
    if(!active)return
    const sc=scroll.current!, content=article.current!
    let offsets:number[]=[]
    let raf=0
    function draw(){
      raf=0
      if(!sc.clientHeight)return
      const max=Math.max(0,sc.scrollHeight-sc.clientHeight)
      const top=sc.scrollTop
      let index=offsets.length-1
      while(index>=0 && offsets[index]>top+42)index--
      const base=index<0?0:Math.max(0,offsets[index]-42)
      const next=index+1<offsets.length?offsets[index+1]-42:max
      const fraction=Math.min(1,Math.max(0,(top-base)/Math.max(1,next-base)))
      const edge=top<1?'top':top>=max-1?'end':undefined
      const current=edge==='end' && heads.length ? heads.length-1 : index
      const info:Reading={index:current,heading:heads[current]?.title.slice(0,512)??'',fraction,edge}
      position.current=info
      onRead.current(info)
      setPoint({index:Math.max(0,current),fraction,pct:max?Math.round(top/max*100):0})
    }
    function measure(){
      if(!sc.clientHeight)return
      const anchor=position.current
      const origin=sc.getBoundingClientRect().top-sc.scrollTop
      offsets=heads.map(h=>h.node.getBoundingClientRect().top-origin)
      const last=offsets.at(-1)
      const space=last!==undefined && offsets.length>1 ? Math.max(0,sc.clientHeight-40-(content.offsetHeight-last)) : 0
      sc.style.setProperty('--tail',space+'px')
      if(pending.current){
        const target=lookup.current?.(pending.current)
        pending.current=undefined
        if(target)sc.scrollTop=target.getBoundingClientRect().top-origin-32
        else notice(tr('연결된 제목을 찾을 수 없습니다.'))
      }else if(anchor){
        const i=anchor.index
        const base=i<0?0:Math.max(0,(offsets[i]??42)-42)
        const max=sc.scrollHeight-sc.clientHeight
        const next=i+1<offsets.length?offsets[i+1]-42:max
        sc.scrollTop=anchor.edge==='top'?0:anchor.edge==='end'?max:
          i>=0 && heads[i]?.title.slice(0,512)!==anchor.heading?0:base+(next-base)*anchor.fraction
      }
      draw()
    }
    const schedule=()=>{if(!raf)raf=requestAnimationFrame(draw)}
    const observer=new ResizeObserver(measure)
    observer.observe(sc);observer.observe(content)
    sc.addEventListener('scroll',schedule)
    if(content.querySelectorAll('h1,h2,h3,h4,h5,h6').length===heads.length)measure()
    return ()=>{observer.disconnect();sc.removeEventListener('scroll',schedule);cancelAnimationFrame(raf)}
  },[heads,active,notice])
  function jumpTo(node:HTMLElement){
    const element=scroll.current!
    const top=node===article.current?0:node.getBoundingClientRect().top-element.getBoundingClientRect().top+element.scrollTop-32
    element.scrollTo({top,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    element.focus({preventScroll:true})
  }
  return <>
    <Resources article={article} images={references.images} source={source}/>
    <div className="dr-surface">
      {find && article.current && <FindBar root={article.current} close={closeFind}/>}
      <Outline heads={heads} {...point} jump={i=>jumpTo(heads[i].node)}/>
      <div className="dr-scroll" ref={scroll} tabIndex={0} aria-label={tr('문서 본문')}>
        <article ref={article} style={{fontSize:zoom*.16}} onClick={e=>{
          const link=(e.target as Element).closest<HTMLAnchorElement>('a[data-dr-link]')
          if(!link)return
          e.preventDefault()
          const index=Number(link.dataset.drLink)
          const target=references.links[index]
          if(!target)return
          if(!target.startsWith('#')){follow(index);return}
          const section=lookup.current?.(target.slice(1))
          if(!section){notice(tr('연결된 제목을 찾을 수 없습니다.'));return}
          notice('')
          jumpTo(section)
        }}/>{blocks}
      </div>
    </div>
    <div className="dr-foot"><span>{heads[point.index]?.title}</span>{point.pct}%<progress max={100} value={point.pct}/></div>
  </>
}
