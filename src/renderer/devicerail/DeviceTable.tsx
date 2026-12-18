import { ActionButton } from '../components/ActionButton'
import { Copy, Pencil, Star, Trash2 } from 'lucide-react'
import { type ReactNode, type RefObject } from 'react'
import type { RailDevice } from '../../shared/device-rail'
import { tr } from '../../shared/locale'
import { Icon } from '../components/Icon'
import { DeviceStatus, ServiceSummary } from './DeviceStatus'
import {useDeviceOrder} from './useDeviceOrder'
import type { DeviceRailController } from './useDeviceRail'

export type ManageAction = 'edit' | 'delete'

export function ServerIdentity({ device, rail, grip, children }: {
  device: RailDevice; rail: DeviceRailController; grip?: ReactNode; children: ReactNode
}) {
  const label = device.favorite ? tr("{0} 즐겨찾기 해제", device.name) : tr("{0} 즐겨찾기 추가", device.name)
  const pending = rail.pendingFavorites.has(device.id)
  return <div className="device-identity">
    {grip}
    <ActionButton size="compact" iconOnly className="device-icon-button workrail-favorite" title={label}
      aria-label={label} aria-pressed={device.favorite} aria-disabled={pending}
      onClick={event => {
        event.stopPropagation()
        if (!pending) void rail.toggleFavorite(device)
      }}>
      <Star size={18} fill={device.favorite ? 'currentColor' : 'none'} aria-hidden="true"/>
    </ActionButton>
    {children}
    {device.alertsEnabled && <span className="device-alert-bell" role="img" title={tr("SSH 이상 알림 켜짐")} aria-label={tr("SSH 이상 알림 켜짐")}>
      <Icon name="bell"/>
    </span>}
  </div>
}

export function DeviceTools({ label, disabled, onAction, onCopy }: {
  label: string; disabled: boolean; onAction: (kind: ManageAction) => void; onCopy?: () => void
}) {
  return <div className="device-manage-actions" onClick={event => event.stopPropagation()}>
    <ActionButton size="compact" iconOnly className="device-icon-button" aria-label={tr("{0} 수정", label)} title={tr("{0} 수정", label)}
      disabled={disabled} onClick={() => onAction('edit')}>
      <Pencil size={15} aria-hidden="true"/>
    </ActionButton>
    {onCopy && <ActionButton size="compact" iconOnly className="device-icon-button" aria-label={tr("{0} 복사", label)} title={tr("{0} 복사", label)}
      disabled={disabled} onClick={onCopy}>
      <Copy size={15} aria-hidden="true"/>
    </ActionButton>}
    <ActionButton size="compact" iconOnly className="device-icon-button" aria-label={tr("{0} 삭제", label)} title={tr("{0} 삭제", label)}
      disabled={disabled} onClick={() => onAction('delete')}>
      <Trash2 size={15} aria-hidden="true"/>
    </ActionButton>
  </div>
}

export function DeviceTable({ rail, now, selectedName, onManage, onCopy, reportError }: {
  rail: DeviceRailController; now: number; selectedName: RefObject<HTMLButtonElement | null>
  onManage: (kind: ManageAction, id: string) => void; onCopy: (device: RailDevice) => void
  reportError: (error: string) => void
}) {
  const devices = rail.snapshot.devices
  const order = useDeviceOrder(devices, rail, reportError)

  return <div className="device-table-scroll planrail-scroll" onDragLeave={order.leave}>
    <table className="device-table" aria-label={tr("등록 장비")}>
      <thead><tr><th scope="col">{tr("서버 이름")}</th><th scope="col">SSH</th><th scope="col">{tr("제품 서비스")}</th><th scope="col" aria-label={tr("행 도구")}/></tr></thead>
      <tbody>{devices.map((device, index) => {
        const isSelected = rail.selected?.id === device.id
        const health = rail.snapshot.health[device.id]
        return <tr key={device.id} data-selected={isSelected} {...order.row(index)}
          onClick={() => rail.selectDevice(device.id)}>
          <td><ServerIdentity device={device} rail={rail} grip={order.grip(index)}>
            <button ref={isSelected ? selectedName : undefined} type="button" className="device-name"
              data-device-id={device.id} aria-pressed={isSelected}>{device.name}</button>
          </ServerIdentity></td>
          <td><DeviceStatus observation={health?.ssh} now={now}/></td>
          <td><ServiceSummary device={device} health={health} now={now}/></td>
          <td><DeviceTools label={device.name} disabled={rail.pendingFavorites.has(device.id)}
            onCopy={() => onCopy(device)} onAction={kind => onManage(kind, device.id)}/></td>
        </tr>
      })}</tbody>
    </table>
    <span className="sr-only" role="status">{order.notice}</span>
  </div>
}
