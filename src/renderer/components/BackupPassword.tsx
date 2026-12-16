import {useId, useState} from 'react'
import {validBackupPassword} from '../../shared/backup-password'
import {tr} from '../../shared/locale'
import './backup-password.css'

export function useBackupPassword(mode:'create'|'unlock') {
  const [password,setPassword] = useState('')
  const [confirmation,setConfirmation] = useState('')
  const hint = useId()
  const mismatch = useId()
  const creating = mode === 'create'
  const valid = validBackupPassword(password)
  const differs = creating && confirmation !== '' && password !== confirmation
  function clear() {
    setPassword('')
    setConfirmation('')
  }
  return {
    valid: valid && (!creating || password === confirmation),
    clear,
    take() {clear(); return password},
    fields: <div className="backup-password">
      <p id={hint}>{creating || (password && !valid)
        ? tr("백업 암호는 공백만으로 설정할 수 없으며 8~1024자여야 합니다.")
        : tr("백업을 만들 때 설정한 암호를 입력하세요.")}</p>
      <label>{tr("백업 암호")}
        <input type="password" autoComplete="off" autoFocus={!creating} value={password} onChange={e=>setPassword(e.target.value)}
          aria-invalid={!!password && !valid} aria-describedby={hint}/>
      </label>
      {creating && <>
        <label>{tr("백업 암호 확인")}
          <input type="password" autoComplete="off" value={confirmation} onChange={e=>setConfirmation(e.target.value)}
            aria-invalid={differs} aria-describedby={differs ? mismatch : undefined}/>
        </label>
        {differs && <p id={mismatch} className="device-field-error" role="alert">{tr("백업 암호가 일치하지 않습니다.")}</p>}
        <p>{tr("WorkRail은 암호를 저장하지 않습니다. 암호를 잃으면 이 파일을 복원할 수 없습니다.")}</p>
      </>}
    </div>,
  }
}
