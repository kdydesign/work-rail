import { Badge } from '../components/Badge'
import { tr } from '../../shared/locale'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import type { SharingState } from '../../shared/sharing'
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/ui/tooltip'

const sharingRoles = { get personal() { return tr("개인 전용") }, get host() { return tr("호스트") }, get member() { return tr("멤버") } } as const

export function SharingRoleBadge({ role }: { role?: SharingState['role'] }) {
  return <Badge size="compact" tone={role === 'host' || role === 'member' ? 'role' : 'neutral'}>
    {role ? sharingRoles[role] : tr("역할 확인 불가")}
  </Badge>
}

export function SharingConnectionBadge({ sharing, description, footer }: {
  sharing: SharingState | null
  description: string
  footer?: boolean
}) {
  const connected = sharing?.status === 'connected' && sharing.role !== 'personal'
  const tone = connected ? 'success' : sharing?.status === 'pairing' ? 'attention'
    : sharing?.status === 'error' || sharing?.status === 'revoked' ? 'error' : 'neutral'
  const label = footer && connected ? tr("연결됨") : footer && sharing?.status === 'pairing' ? tr("승인 대기") : description
  return <>
    {label !== description && <span className="sharing-connection-description">{description}</span>}
    <Badge size="compact" tone={tone} className="sharing-connection-label"
      title={footer ? undefined : description} data-connected={connected}>{label}</Badge>
  </>
}

export function connectedMembers(sharing: SharingState | null) {
  if (sharing?.role !== 'host' || sharing.status !== 'connected') return []
  return sharing.devices.filter(device => device.approved && !device.revoked && sharing.memberPresence?.[device.id]?.connected)
    .map(device => ({ id: device.id, name: device.name, version: sharing.deviceVersions?.[device.id]?.version ?? null }))
}

type ConnectedMember = ReturnType<typeof connectedMembers>[number]

function MemberName({ name }: { name: string }) {
  return <Tooltip>
    <TooltipTrigger asChild><span className="workrail-member-name" tabIndex={0}>{name}</span></TooltipTrigger>
    <TooltipContent className="app-tooltip workrail-member-tooltip" collisionPadding={8}>{name}</TooltipContent>
  </Tooltip>
}

function versionLabel(version: string | null) {
  return version ? tr("버전 ") + version : tr("버전 확인 불가")
}

function MemberVersion({ version, footer }: { version: string | null; footer: boolean }) {
  const label = versionLabel(version)
  return <Tooltip>
    <TooltipTrigger asChild><span className="workrail-member-version" tabIndex={0}>
      {footer && '('}<span>{label}</span>{footer && ')'}
    </span></TooltipTrigger>
    <TooltipContent className="app-tooltip workrail-member-tooltip" collisionPadding={8}>{label}</TooltipContent>
  </Tooltip>
}

export function SharingMembers({ members, footer = false }: { members: ConnectedMember[]; footer?: boolean }) {
  const container = useRef<HTMLDivElement>(null)
  const [footerWidth, setFooterWidth] = useState<number | null>(null)
  useEffect(() => {
    const element = container.current
    if (!footer || !element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setFooterWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [footer])
  // Reserve enough space for each name and its version, and the overflow button when needed.
  const memberWidth = 185
  const moreWidth = 50
  const limit = !footer ? 5 : footerWidth === null ? 2 : members.length * memberWidth <= footerWidth ? members.length
    : Math.max(0, Math.floor((footerWidth - moreWidth) / memberWidth))
  const overflow = members.length - limit
  return <div ref={container} className={footer ? 'planrail-members' : 'workrail-widget-members'}>
    {!members.length && <span className="workrail-muted">{tr("연결된 참여자 없음")}</span>}
    {!!members.length && limit > 0 && <ul aria-label={tr("연결된 참여자")}>
      {members.slice(0, limit).map(member => <li key={member.id}>
        <MemberName name={member.name} />
        <MemberVersion version={member.version} footer={footer} />
        {!footer && <Badge tone="success" size="compact">{tr("연결됨")}</Badge>}
      </li>)}
    </ul>}
    {overflow > 0 && <Popover.Root>
      <Popover.Trigger type="button" className={footer ? 'workrail-control workrail-member-more' : 'workrail-link workrail-widget-more'}>{tr("외 {0}명", overflow)} {!footer && <ChevronDown aria-hidden="true" size={14} />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="workrail-member-popover" aria-label={tr("연결된 참여자")} side={footer ? 'top' : 'bottom'}
          align="end" sideOffset={6} collisionPadding={8}>
          <strong>{tr("연결된 참여자")}</strong>
          <ul>{members.map(member => <li key={member.id}>
            <span>{member.name}</span><span>{versionLabel(member.version)}</span><Badge tone="success" size="compact">{tr("연결됨")}</Badge>
          </li>)}</ul>
          <Popover.Close type="button" className="workrail-control">{tr("닫기")}</Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>}
  </div>
}
