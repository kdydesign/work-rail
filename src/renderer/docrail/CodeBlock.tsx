import {useEffect, useRef, useState} from 'react'
import {Check, CodeXml, Copy, Workflow} from 'lucide-react'
import {tr} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'

function Diagram({source,failed,resize}:{source:string; failed:()=>void; resize:(height:number)=>void}) {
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
        resize(Math.max(80,Math.min(1600,event.data.size)))
      }
    }
    window.addEventListener('message',receive)
    current.src='./docrail-diagram.html'
    return ()=>{clearTimeout(timeout);window.removeEventListener('message',receive)}
  },[source,failed,resize])
  return <iframe title={tr('Mermaid 흐름도')} sandbox="allow-scripts" ref={frame} referrerPolicy="no-referrer" style={{height:'100%'}}/>
}

export function CodeBlock({source,language}:{source:string;language:string}) {
  const diagram=language.toLowerCase()==='mermaid'
  const [raw,setRaw]=useState(!diagram)
  const [bad,setBad]=useState(false)
  const [copied,setCopied]=useState(false)
  const [error,setError]=useState(false)
  const ref=useRef<HTMLDivElement>(null)
  const [near,setNear]=useState(false)
  // Reserve the measured space when releasing an offscreen Mermaid instance.
  const [height,setHeight]=useState(150)
  useEffect(()=>{
    if (!diagram || raw) return
    if (!window.IntersectionObserver) {setNear(true);return}
    const observer=new IntersectionObserver(([item])=>setNear(item.isIntersecting),{rootMargin:'400px'})
    observer.observe(ref.current!)
    return ()=>observer.disconnect()
  },[diagram,raw])
  useEffect(()=>{
    if(!copied)return
    const t=setTimeout(()=>setCopied(false),1500)
    return ()=>clearTimeout(t)
  },[copied])
  const fail=useRef(()=>{setBad(true);setRaw(true)})
  return <div className="dr-block" ref={ref}>
    <div className="dr-block-head"><span>{diagram?<><Workflow size={15}/>Mermaid</>:language || tr('코드')}</span>
      {error && <span role="alert">{tr('복사하지 못했습니다.')}</span>}
      {diagram && !bad && <ActionButton size="compact" onClick={()=>setRaw(!raw)}>{raw?<Workflow/>:<CodeXml/>}{raw?tr('흐름도 보기'):tr('코드 보기')}</ActionButton>}
      <ActionButton iconOnly size="compact" title={tr('코드 복사')} aria-label={tr('코드 복사')} onClick={async()=>{
        try{await navigator.clipboard.writeText(source);setCopied(true);setError(false)}catch{setError(true)}
      }}>{copied?<Check/>:<Copy/>}</ActionButton>
    </div>
    {bad && <small>{tr('흐름도를 표시할 수 없어 코드를 보여줍니다.')}</small>}
    {diagram && !bad && !raw && <div className="dr-chart" style={{height}}>{near && <Diagram source={source} failed={fail.current} resize={setHeight}/>}</div>}
    {raw && <pre><code>{source}</code></pre>}
  </div>
}
