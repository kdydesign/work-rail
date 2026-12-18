import {useLayoutEffect, useRef, type ComponentProps, type MouseEventHandler, type Ref} from 'react'
import {X} from 'lucide-react'
import {restoreFocus} from '../state/restoreFocus'

interface TabItem<T extends string> {
  id:T
  label:string
  buttonId?:string
  controls?:string
  disabled?:boolean
  ref?:Ref<HTMLButtonElement>
}

export function tabDestination(key:string, index:number, count:number) {
  switch(key) {
    case 'ArrowLeft': return (index+count-1)%count
    case 'ArrowRight': return (index+1)%count
    case 'Home': return 0
    case 'End': return count-1
  }
}

export function Tabs<T extends string>({className, label, items, selected, onSelect, size='editor'}:{
  className:string
  label:string
  items:TabItem<T>[]
  selected:T
  onSelect:(id:T)=>void
  size?:'settings'|'editor'
}) {
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const strip = list.current
    if (!strip) return
    function reveal() {
      if (strip && strip.scrollWidth > strip.clientWidth) {
        strip.querySelector<HTMLElement>('[aria-selected=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
      }
    }
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(strip)
    return () => observer.disconnect()
  }, [selected, label])

  return <div ref={list} className={`wr-tabs ${className}`} data-size={size} role="tablist" aria-label={label}
    onKeyDown={event=>{
      const enabled = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]:enabled'))
      const index = enabled.findIndex(button=>button===event.target)
      if (index<0) return
      const next = tabDestination(event.key,index,enabled.length)
      if (next===undefined) return
      event.preventDefault()
      restoreFocus(enabled[next])
      enabled[next].click()
    }}>
    {items.map(item=><button type="button" key={item.id} ref={item.ref} id={item.buttonId}
      role="tab" aria-controls={item.controls} aria-selected={selected===item.id}
      disabled={item.disabled} tabIndex={selected===item.id ? 0 : -1}
      onClick={()=>onSelect(item.id)}>{item.label}</button>)}
  </div>
}

type WorkTabProps = ComponentProps<'button'> & {
  selected:boolean
  close?:{label:string; onClick:MouseEventHandler<HTMLButtonElement>}
}

// The close button is a sibling so drag, context-menu and keyboard events stay on the tab.
export function WorkTab({selected,close,children,...props}:WorkTabProps) {
  return <div className="wr-work-tab" role="presentation" data-selected={selected}>
    <button {...props} type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1}>
      {children}
    </button>
    {close && <button type="button" className="wr-tab-close" aria-label={close.label} title={close.label}
      onClick={close.onClick}><X size={13} aria-hidden="true"/></button>}
  </div>
}
