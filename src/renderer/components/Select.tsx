import {useEffect,useRef,useState,useId} from 'react'
import {Select as Root,SelectTrigger,SelectValue,SelectContent,SelectItem} from './ui/select'

export interface SelectOption {value:string;label:string;color?:string;textColor?:string;disabled?:boolean;lang?:string}
interface SelectProps {
 id?:string
 label:string
 value:string
 options:SelectOption[]
 onChange:(value:string)=>void
 disabled?:boolean
 escapeClipping?:boolean
 singleLineOptions?:boolean
 size?:'compact'|'toolbar'|'form'
 'aria-invalid'?:boolean
 'aria-describedby'?:string
}

const dialogSelector='dialog,[data-slot="alert-dialog-content"],[data-slot="dialog-content"]'

export function Select({id,label,value,options,onChange,disabled=false,escapeClipping=false,singleLineOptions=false,size='form',...accessibility}:SelectProps) {
 const generatedId=useId(),triggerId=id??generatedId
 const button=useRef<HTMLButtonElement>(null),nextFocus=useRef<HTMLElement|null>(null),opening=useRef(0)
 const [open,setOpen]=useState(false),[container,setContainer]=useState<HTMLSpanElement|null>(null)
 useEffect(()=>{if(disabled)setOpen(false)},[disabled])
 // Keep the list inside the dialog's focus trap but outside scrolling form content.
 const portal=container?.closest<HTMLElement>(dialogSelector) ??
   (escapeClipping ? document.querySelector<HTMLElement>('.saving-content')??document.body : container)
 const dimensions={'data-compact':size==='compact'||undefined,'data-toolbar':size==='toolbar'||undefined}
 const tab=(reverse:boolean)=>{
  const scope=button.current?.closest('fieldset,.date-popover,'+dialogSelector)??document.body
  const items=Array.from(scope.querySelectorAll<HTMLElement>('button,input:not([type="hidden"]),textarea,[tabindex="0"]'))
    .filter(e=>e.tabIndex>=0&&!e.matches(':disabled')&&!e.closest('[data-slot="select-content"],[hidden],[inert]'))
  const i=items.indexOf(button.current!)
  nextFocus.current=items[i+(reverse?-1:1)]??button.current
  setOpen(false)
 }
 const currentOpening=opening.current
 return <div className="custom-select"><Root value={value} onValueChange={onChange} disabled={disabled} open={open&&!disabled}
  onOpenChange={value=>{if(value){opening.current++;nextFocus.current=null}setOpen(value)}}>
  <SelectTrigger {...accessibility} {...dimensions} ref={button} id={triggerId} aria-label={label} className="select-trigger"><SelectValue/></SelectTrigger>
  <span ref={setContainer} data-overlay-container=""/>
  {container&&<SelectContent {...dimensions} data-select-owner={triggerId} data-single-line={singleLineOptions||undefined} container={portal}
   position="popper" align="start" sideOffset={5} collisionPadding={{top:48,bottom:9,left:9,right:9}}
   className="select-popover" aria-label={label}
   onEscapeKeyDown={e=>e.stopPropagation()}
   onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation();if(e.key==='Tab'){e.preventDefault();e.stopPropagation();tab(e.shiftKey)}}}
   onCloseAutoFocus={e=>{
    // Radix defers unmount autofocus: an older popup may finish after a reopen.
    if(currentOpening!==opening.current){e.preventDefault();return}
    if(nextFocus.current){e.preventDefault();nextFocus.current.focus();nextFocus.current=null}
   }}>
   {options.map(o=><SelectItem key={o.value} value={o.value} aria-selected={value===o.value} disabled={o.disabled}>
     {o.color&&<span className="color-dot" style={{backgroundColor:o.color}}/>}
     <span className="select-option-label" lang={o.lang} title={singleLineOptions ? o.label : undefined} style={o.textColor ? {color:o.textColor} : undefined}>{o.label}</span>
   </SelectItem>)}
  </SelectContent>}
 </Root></div>
}
