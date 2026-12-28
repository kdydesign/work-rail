import {memo, useEffect, useRef, useState} from 'react'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/common'
import powershell from 'highlight.js/lib/languages/powershell'
import {Check, CodeXml, Copy, Workflow} from 'lucide-react'
import {tr} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'
import {Diagram,DiagramViewer} from './DiagramViewer'

hljs.registerLanguage('powershell',powershell)

const SourceCode=memo(function SourceCode({language,source}:{language:string;source:string}){
  const plain=<code>{source}</code>
  // Keep large dumps readable without producing hundreds of thousands of DOM nodes.
  if(source.length>128*1024)return plain
  let name=language.toLowerCase()
  if(!name && /^\s*[\[{]/.test(source)){
    try {JSON.parse(source);name='json'} catch { /* Other languages can also start with a brace. */ }
  }
  if(name && !hljs.getLanguage(name))return plain
  if(!name && source.length>16000)return plain
  const result=name?hljs.highlight(source,{language:name,ignoreIllegals:true}):
    hljs.highlightAuto(source,['javascript','python','sql','bash','json','xml','yaml'])
  const html=DOMPurify.sanitize(result.value,{ALLOWED_TAGS:['span'],ALLOWED_ATTR:['class'],ALLOW_DATA_ATTR:false})
  return <code dangerouslySetInnerHTML={{__html:html}}/>
})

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
      {diagram && !bad && <DiagramViewer source={source}/>}
      {diagram && !bad && <ActionButton size="compact" onClick={()=>setRaw(!raw)}>{raw?<Workflow/>:<CodeXml/>}{raw?tr('흐름도 보기'):tr('코드 보기')}</ActionButton>}
      <ActionButton iconOnly size="compact" title={tr('코드 복사')} aria-label={tr('코드 복사')} onClick={async()=>{
        try{await navigator.clipboard.writeText(source);setCopied(true);setError(false)}catch{setError(true)}
      }}>{copied?<Check/>:<Copy/>}</ActionButton>
    </div>
    {bad && <small>{tr('흐름도를 표시할 수 없어 코드를 보여줍니다.')}</small>}
    {diagram && !bad && !raw && <div className="dr-chart" style={{height}}>{near && <Diagram source={source} failed={fail.current} resize={setHeight}/>}</div>}
    {raw && <pre><SourceCode source={source} language={language}/></pre>}
  </div>
}
