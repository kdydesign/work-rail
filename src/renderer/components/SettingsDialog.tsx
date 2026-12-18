import {PopupHeading} from './PopupHeading'
import {tr} from '../../shared/locale'
import {useRef, type ReactNode, type RefObject} from 'react'
import type {SharingApi, SharingState} from '../../shared/sharing'
import type {ApiError, Result} from '../../shared/types'
import {restoreFocus} from '../state/restoreFocus'
import {IconButton} from './Icon'
import {AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription} from './ui/alert-dialog'
import {Tabs} from './Tabs'

export interface SettingsProps {
 state: SharingState
 api: SharingApi
 busy: boolean
 error: ApiError | null
 run: <T>(operation:()=>Promise<Result<T>>)=>Promise<Result<T>>
 onClose: ()=>void
 onHelp?: ()=>void
 onGuard: (dirty:boolean)=>void
}

export function SettingsDialog<T extends string>({title,description,panel,tabs,tab,onTab,onHelp,onClose,onEscape,closeDisabled}:{
 title:string; description:string; panel:RefObject<HTMLDivElement|null>
 tabs:{id:T;label:string;content:ReactNode}[]; tab:T; onTab:(id:T)=>void
 onHelp?:()=>void; onClose:()=>void; onEscape?:()=>void; closeDisabled:boolean
}) {
 const returnTarget=useRef(document.activeElement as HTMLElement|null)
 return <AlertDialog open><AlertDialogContent ref={panel} role="dialog" className="sharing-settings sharing-settings-host glass-popup"
  onOpenAutoFocus={event=>{
   event.preventDefault()
   restoreFocus(panel.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')??panel.current)
  }}
  onEscapeKeyDown={event=>{
   if(event.defaultPrevented)return
   event.preventDefault()
   event.stopImmediatePropagation()
   if(onEscape)onEscape()
   else if(!closeDisabled)onClose()
  }}
  onCloseAutoFocus={event=>{
   event.preventDefault()
   const original=returnTarget.current
   const usable=(el:HTMLElement)=>el.isConnected&&!el.closest('[inert],[hidden]')&&!el.matches(':disabled')
   const fallback=()=>[...document.querySelectorAll<HTMLElement>('#editor-name,[data-editor-close],[data-focus="project-add"]')].find(usable)
   restoreFocus(original&&original.tabIndex>=0&&usable(original)?original:fallback())
  }}>
  <PopupHeading closeLabel={tr('설정 닫기')} disabled={closeDisabled} onClose={onClose}
   actions={onHelp&&<IconButton icon="help" tooltip label={tr('설정 도움말')} aria-keyshortcuts="F1" onClick={onHelp}/>}>
   <AlertDialogTitle>{title}</AlertDialogTitle>
  </PopupHeading>
  <AlertDialogDescription className="sharing-settings-description">{description}</AlertDialogDescription>
  <Tabs className="settings-tabs" size="settings" label={title} selected={tab} onSelect={onTab}
   items={tabs.map(({id,label})=>({id,label,buttonId:`settings-tab-${id}`,controls:`settings-panel-${id}`}))}/>
  <div className="sharing-settings-scroll">
   {tabs.map(({id,content})=><div key={id} id={`settings-panel-${id}`} role="tabpanel" aria-labelledby={`settings-tab-${id}`} hidden={tab!==id}>{content}</div>)}
  </div>
 </AlertDialogContent></AlertDialog>
}
