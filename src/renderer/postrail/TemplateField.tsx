import { tr } from '../../shared/locale'
import {createContext,useContext,useId,useLayoutEffect,useRef,useState,type AriaAttributes,type KeyboardEvent,type MouseEvent} from 'react'
import {generatedBodyExamples,generatedBodyKey,indexBodyName,mapBareNumbers,numberRange} from '../../shared/postrail-builtins'
import type {PrEnv,PrRepeatVariable} from '../../shared/postrail'
import {secretNames} from '../../shared/postrail-secrets'
import {Popover,PopoverAnchor,PopoverContent} from '../components/ui/popover'
import {JsonText,templateText} from './JsonBody'
import './template-field.css'

export const EnvironmentVariables=createContext<Pick<PrEnv,'variables'|'secretNames'>|undefined>(undefined)

type Control=HTMLInputElement|HTMLTextAreaElement
// The painted mirror already has the input's typography, highlights and scroll offsets.
function caretRect(mirror:HTMLElement|null, offset:number, input:Control|null) {
  if (mirror) {
    const nodes=document.createTreeWalker(mirror,NodeFilter.SHOW_TEXT)
    for (let node=nodes.nextNode();node;node=nodes.nextNode()) {
      const length=(node as Text).length
      if (offset<=length) {
        const range=document.createRange()
        range.setStart(node,offset)
        range.collapse(true)
        const rect=range.getBoundingClientRect?.()
        if (rect?.height) return new DOMRect(rect.x,rect.y,1,rect.height)
        break
      }
      offset-=length
    }
  }
  return input?.getBoundingClientRect() ?? new DOMRect()
}

type Props = AriaAttributes & {
  value:string
  onValueChange:(value:string)=>void
  completeVariables?:boolean
  repeatVariables?:readonly PrRepeatVariable[]
  json?:'values'|'all'
  multiline?:boolean
  rows?:number
  id?:string
  disabled?:boolean
  placeholder?:string
  className?:string
  required?:boolean
  pattern?:string
  autoFocus?:boolean
}

function completionRange(value:string,caret:number) {
  const start=value.lastIndexOf('${',caret-2)
  if (start<0 || caret<start+2) return null
  const prefix=value.slice(start+2,caret)
  if (/[{}\n]/.test(prefix)) return null
  // Replace the remainder of a closed reference, preserving any path or query after it.
  // A JSON object's closing brace doesn't close an unfinished token inside a string.
  const tail=/^[^{}"\n]*\}/.exec(value.slice(caret))
  return {start,end:caret+(tail?.[0].length ?? 0),prefix}
}

/** The native control owns selection, IME, scrolling and clipboard. Its mirror also locates the token under the pointer. */
export function TemplateField({value,onValueChange,completeVariables,repeatVariables,json,multiline,rows,className='',...props}:Props) {
  const environment=useContext(EnvironmentVariables)
  const variables=environment?.variables
  const ink=useRef<HTMLSpanElement>(null)
  const field=useRef<Control|null>(null)
  const restoreCaret=useRef<number|null>(null)
  const listId=useId()
  const [caret,setCaret]=useState<number|null>(null)
  const [selected,setSelected]=useState(0)
  const [hover,setHover]=useState<HTMLElement|null>(null)
  const canComplete=completeVariables || !!repeatVariables
  const range=canComplete && caret!==null ? completionRange(value,caret) : null
  const indexName=repeatVariables && indexBodyName(repeatVariables,variables)
  const names=new Set(range && variables ? Object.keys(variables) : [])
  if (range && repeatVariables) {
    for (const row of repeatVariables) names.add(row.name==='index' ? indexName! : row.name)
    for (const key of generatedBodyExamples) names.add(key)
  }
  const choices=range ? [...names].filter(key=>key && key.toLowerCase().startsWith(range.prefix.toLowerCase())) : []
  const current=Math.min(selected,choices.length-1)
  const hoverKey=hover?.dataset.variable
  const repeat=repeatVariables?.find(row=>row.name===hoverKey || (row.name==='index' && hoverKey===indexName))
  const numbers=hoverKey ? numberRange(hoverKey) : undefined
  const tip=repeat ? tr("요청 반복 변수 · 다음 값 ")+(repeat.values?.[0] ?? repeat.next) :
    environment && hoverKey!==undefined && Object.hasOwn(environment.variables,hoverKey) ?
      tr("환경 변수 · ")+(secretNames(environment).includes(hoverKey) ? '••••••••' : environment.variables[hoverKey]) :
    repeatVariables && numbers ? tr('{0}~{1} 무작위 정수',numbers.min,numbers.max) :
    repeatVariables && hoverKey && generatedBodyKey(hoverKey) ? tr("전송할 때마다 새 주소 생성") : ''

  function sync() {
    if (ink.current && field.current) {
      ink.current.scrollLeft=field.current.scrollLeft
      ink.current.scrollTop=field.current.scrollTop
    }
  }
  useLayoutEffect(()=>{
    if (restoreCaret.current!==null) {
      field.current?.setSelectionRange(restoreCaret.current,restoreCaret.current)
      restoreCaret.current=null
    }
    sync()
  },[value,caret])
  useLayoutEffect(()=>{
    if (current>=0) document.getElementById(listId+current)?.scrollIntoView?.({block:'nearest'})
  },[current,listId])
  function track(control:Control,navigation=false) {
    if (!canComplete) return
    // Moving through an existing body token must leave neighbouring hover tips available.
    if (navigation && repeatVariables) {
      const range=completionRange(control.value,control.selectionStart ?? 0)
      if (range && control.value[range.end-1]==='}') {
        setCaret(null)
        return
      }
    }
    setCaret(control.selectionStart===control.selectionEnd ? control.selectionStart : null)
    setSelected(0)
  }
  function complete(key:string) {
    if (!range) return
    const inserted='${'+key+'}'
    restoreCaret.current=range.start+inserted.length
    setCaret(null)
    setHover(null)
    field.current?.focus()
    let end=range.end
    if (json && repeatVariables && numberRange(key) && caret!==null && end>caret) {
      // In an existing object, the closing brace may belong to the object itself.
      const candidate=value.slice(0,range.start)+inserted+value.slice(caret)
      try {
        JSON.parse(mapBareNumbers(candidate,()=> 'null'))
        end=caret
      } catch { /* Replace the rest of a closed token. */ }
    }
    onValueChange(value.slice(0,range.start)+inserted+value.slice(end))
  }
  function keyDown(e:KeyboardEvent<Control>) {
    if (e.nativeEvent.isComposing || !choices.length) return
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault()
      setSelected((current+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length)
    } else if (e.key==='Enter' || (e.key==='Tab' && !e.shiftKey)) {
      e.preventDefault()
      complete(choices[current])
    } else if (e.key==='Escape') {
      e.preventDefault()
      e.stopPropagation()
      setCaret(null)
    }
  }
  function point(e:MouseEvent<Control>) {
    if (!ink.current || choices.length) return
    for (const span of ink.current.querySelectorAll<HTMLElement>('[data-variable]')) {
      const box=span.getBoundingClientRect()
      if (e.clientX>=box.left && e.clientX<box.right && e.clientY>=box.top && e.clientY<box.bottom) {
        setHover(span)
        return
      }
    }
    setHover(null)
  }
  const anchor=choices.length && caret!==null ? {
    contextElement:field.current ?? undefined,
    getBoundingClientRect:()=>caretRect(ink.current,caret,field.current),
  } : hover
  const dialog=field.current?.closest('dialog')
  const painted=!!json || value.includes('${')
  const shared={...props,value,spellCheck:false,
    ref:(element:Control|null)=>{field.current=element},
    onMouseMove:point,onMouseLeave:()=>setHover(null),
    onScroll:()=>{sync();setHover(null)},onBlur:()=>{setCaret(null);setHover(null)},
    onClick:(e:MouseEvent<Control>)=>track(e.currentTarget,true),
    onKeyDown:keyDown,onKeyUp:(e:KeyboardEvent<Control>)=>{
      if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) track(e.currentTarget,true)
    },
    'aria-controls':choices.length ? listId : undefined,'aria-activedescendant':choices.length ? listId+current : undefined,
    'aria-autocomplete':canComplete ? 'list' as const : undefined,
    onChange:(e:React.ChangeEvent<Control>)=>{setHover(null);track(e.currentTarget);onValueChange(e.currentTarget.value)}}
  return <span className={'pr-template '+(multiline?'pr-template-area ':'')+className} data-painted={painted}>
    {multiline ? <textarea {...shared} rows={rows ?? 3} wrap="off"/> : <input {...shared}/>}
    {painted && <span ref={ink} aria-hidden="true" className="pr-template-ink">
      {json ? <JsonText text={value} templates={json}/> : templateText(value)}{'\u200b'}
    </span>}
    {(choices.length>0 || tip) && <Popover open>
      <PopoverAnchor virtualRef={{current:anchor}}/>
      <PopoverContent container={dialog} collisionBoundary={dialog ?? undefined} align="start" sideOffset={3} hideWhenDetached
        role={choices.length ? 'listbox' : 'tooltip'} id={choices.length ? listId : undefined}
        aria-label={choices.length ? (repeatVariables ? tr("본문 변수 자동완성") : tr("환경 변수 자동완성")) : undefined}
        className={choices.length ? 'pr-variable-options' : 'pr-variable-tip'}
        onOpenAutoFocus={e=>e.preventDefault()} onCloseAutoFocus={e=>e.preventDefault()}>
        {choices.length ? choices.map((name,i)=><div key={name} id={listId+i} role="option" aria-selected={i===current}
          onMouseDown={e=>e.preventDefault()} onClick={()=>complete(name)}>{name}</div>) : tip}
      </PopoverContent>
    </Popover>}
  </span>
}
