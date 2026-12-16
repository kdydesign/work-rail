import {ShieldAlert} from 'lucide-react'
import {tr} from '../../shared/locale'
import './certificate-warning.css'

export function CertificateWarning({id, showLabel=false}:{id?:string; showLabel?:boolean}) {
  const label = tr("SSL 인증서 검증 꺼짐")
  const description = label + ' · ' + tr("이 환경의 HTTPS 요청은 서버의 신원을 확인하지 않습니다.")
  return <span className="pr-certificate-warning" role="img" aria-label={description} title={description} id={id}>
    <ShieldAlert size={15} aria-hidden="true"/>
    {showLabel && <span>{label}</span>}
  </span>
}
