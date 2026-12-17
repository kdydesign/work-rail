import {Info} from 'lucide-react'
import {useId, useLayoutEffect, useRef, useState, type ReactNode} from 'react'
import {validBackupPassword} from '../../shared/backup-password'
import {tr} from '../../shared/locale'
import {DeviceDialog} from '../devicerail/DeviceDialog'
import {PlanWarning} from './StatusNotice'
import './backup-password.css'

export function BackupNote({children,id}:{children:ReactNode;id?:string}) {
  return <p id={id} className="backup-note"><Info size={15} aria-hidden="true"/><span>{children}</span></p>
}

export function useBackupPassword(mode:'create'|'unlock') {
  const [password,setPassword] = useState('')
  const [confirmation,setConfirmation] = useState('')
  const [error,setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const hint = useId()
  const mismatch = useId()
  const creating = mode === 'create'
  const valid = validBackupPassword(password)
  const differs = creating && confirmation !== '' && password !== confirmation
  const problem = error || (password && !valid ? tr("백업 암호는 공백만으로 설정할 수 없으며 8~1024자여야 합니다.") : '')
  useLayoutEffect(()=>{
    if (error) input.current?.focus()
  },[error])
  return {
    valid:valid && (!creating || password === confirmation),
    reportError:setError,
    take() {
      setPassword('')
      setConfirmation('')
      return password
    },
    fields:<div className="backup-password">
      <label>{tr("백업 암호")}
        <input ref={input} type="password" autoComplete="off" autoFocus value={password}
          onChange={e=>{setPassword(e.target.value);setError('')}}
          aria-invalid={!!problem} aria-describedby={problem || creating ? hint : undefined}/>
      </label>
      {problem && <p id={hint} className="device-field-error" role="alert">{problem}</p>}
      {creating && <>
        <label>{tr("백업 암호 확인")}
          <input type="password" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)}
            aria-invalid={differs} aria-describedby={differs ? mismatch : undefined}/>
        </label>
        {differs && <p id={mismatch} className="device-field-error" role="alert">{tr("백업 암호가 일치하지 않습니다.")}</p>}
        {!problem && <BackupNote id={hint}>{tr("8~1,024자로 입력하세요. 암호를 잊으면 백업을 복원할 수 없습니다.")}</BackupNote>}
      </>}
    </div>,
  }
}

export function BackupExport({title,summary,details,blocked,onExport,onClose}:{
  title:string
  summary:string
  details:string
  blocked?:string
  onExport:(password:string)=>Promise<void>
  onClose:()=>void
}) {
  const password = useBackupPassword('create')
  return <DeviceDialog showCloseButton className="backup-dialog" title={title} confirm={tr("내보내기")}
    disabled={!!blocked || !password.valid} onClose={onClose} onSubmit={()=>onExport(password.take())}>
    <div className="backup-summary">
      <strong>{summary}</strong>
      <p>{details}</p>
    </div>
    {blocked ? <PlanWarning>{blocked}</PlanWarning> : password.fields}
  </DeviceDialog>
}
