import { ActionButton } from '../components/ActionButton'
import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ComponentPropsWithRef} from 'react'
import {ChevronRight, Ellipsis, FolderPlus, Plus, Server} from 'lucide-react'
import {tr} from '../../shared/locale'
import type {CommandMenuState} from '../components/CommandMenu'
import {PopupHeading} from '../components/PopupHeading'
import {profileDragType} from './TerminalTree'
import type {Library, Profile, ServerGroup} from './layout'

type GroupEdit = {anchor: HTMLElement; group?: ServerGroup; remove?: boolean}
type ProfileActions = Pick<ComponentPropsWithRef<'button'>, 'ref' | 'onContextMenu' | 'onKeyDown' | 'onDoubleClick'>
const groupDragType = 'application/x-termrail-group'

function GroupDialog({edit, library, persist, close}: {
  edit: GroupEdit; library: Library; persist: (next: Library) => void; close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const {group, remove} = edit
  const [name, setName] = useState(group?.name ?? '')
  const [error, setError] = useState('')
  const heading = remove ? tr('그룹 삭제') : group ? tr('그룹 수정') : tr('그룹 추가')
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    if (remove) dialog.querySelector<HTMLButtonElement>('.glass-popup-footer button')?.focus()
    else dialog.querySelector('input')?.select()
    return () => dialog.close()
  }, [remove])
  function dismiss() {ref.current?.close(); close(); edit.anchor.focus()}
  function save() {
    const groups = library.groups ?? []
    if (group && remove) {
      const profiles = library.profiles.map(profile => {
        if (profile.groupId !== group.id) return profile
        const {groupId, ...rest} = profile
        return rest
      })
      persist({...library, profiles, groups:groups.filter(g => g.id !== group.id)})
    } else {
      const trimmed = name.trim()
      if (!trimmed) return setError(tr('그룹 이름을 입력하세요.'))
      if (trimmed === tr('미분류') || groups.some(g => g.id !== group?.id && g.name === trimmed))
        return setError(tr('이미 사용 중인 그룹 이름입니다.'))
      persist({...library, groups:group ? groups.map(g => g.id === group.id ? {...g, name:trimmed} : g)
        : [...groups, {id:crypto.randomUUID(), name:trimmed}]})
    }
    dismiss()
  }
  return <dialog ref={ref} aria-label={heading} className="glass-popup termrail-dialog termrail-workspace-dialog"
    data-standard-dialog onCancel={event => {event.preventDefault(); dismiss()}}>
    <PopupHeading closeLabel={tr("{0} 닫기", heading)} onClose={dismiss}><h2>{heading}</h2></PopupHeading>
    <form className="glass-popup-form" onSubmit={event => {
      event.preventDefault()
      try {save()} catch (cause) {setError(cause instanceof Error ? cause.message : tr('저장할 수 없습니다.'))}
    }}>
      <div className="glass-popup-body">
        {remove && group ? <p>{tr('‘{0}’ 그룹을 삭제할까요? 서버는 미분류로 이동합니다.', group.name)}</p>
          : <div className="termrail-field">
            <label htmlFor="termrail-group-name">{tr('그룹 이름')}</label>
            <input id="termrail-group-name" value={name} maxLength={60} autoFocus aria-invalid={!!error}
              onChange={event => {setName(event.target.value); setError('')}}/>
          </div>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="glass-popup-footer">
        <ActionButton className="workrail-control" onClick={dismiss}>{tr('취소')}</ActionButton>
        <ActionButton variant="solid" className="workrail-control" tone={remove ? 'danger' : undefined} type="submit">{remove ? tr('삭제') : tr('저장')}</ActionButton>
      </div>
    </form>
  </dialog>
}

export function ServerList({active, library, profileActions, persist, popup, report, add}: {
  active: boolean; library: Library; profileActions: (profile: Profile) => ProfileActions
  persist: (next: Library) => void; report: (message: string) => void
  popup: (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, items: CommandMenuState['items']) => void
  add: (anchor: HTMLElement, groupId?: string) => void
}) {
  const [edit, setEdit] = useState<GroupEdit | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [drag, setDrag] = useState<{type: 'group' | 'server'; id: string} | null>(null)
  function stopDrag() {setDrag(null); setTarget(null)}
  useEffect(() => {if (!active) {setEdit(null); stopDrag()}}, [active])
  const {groups = [], profiles} = library
  const members = new Map<string | undefined, Profile[]>()
  for (const profile of profiles) {
    const list = members.get(profile.groupId)
    if (list) list.push(profile)
    else members.set(profile.groupId, [profile])
  }
  const movedButton = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    if (movedButton.current && document.activeElement === document.body) movedButton.current.focus()
    movedButton.current = null
  }, [library])
  function update(next: Library) {
    try {persist(next)} catch (cause) {movedButton.current = null; report(cause instanceof Error ? cause.message : tr('저장할 수 없습니다.'))}
  }
  function move(id: string, to: number) {
    const from = groups.findIndex(g => g.id === id)
    if (from < 0 || from === to || to < 0 || to >= groups.length) return
    const ordered = [...groups]
    ordered.splice(to, 0, ...ordered.splice(from, 1))
    update({...library, groups:ordered})
  }
  function moveServer(id: string, groupId: string | undefined, neighbor?: Profile, button?: HTMLButtonElement) {
    const from = profiles.findIndex(p => p.id === id)
    const profile = profiles[from]
    if (!profile || neighbor?.id === id || (!neighbor && profile.groupId === groupId)) return
    const ordered = [...profiles]
    ordered.splice(from, 1)
    const moved = {...profile, groupId}
    if (neighbor) {
      // Reorder to the original slot, or insert before the target when changing groups.
      const to = (profile.groupId === groupId ? profiles : ordered).indexOf(neighbor)
      if (to < 0) return
      ordered.splice(to, 0, moved)
    } else {
      const last = members.get(groupId)?.at(-1)
      ordered.splice(last ? ordered.indexOf(last) + 1 : from, 0, moved)
    }
    movedButton.current = button ?? null
    update({...library, profiles:ordered, groups:groups.map(g => g.id === groupId && g.collapsed ? {...g,collapsed:false} : g)})
  }
  const source = drag?.type === 'server' ? profiles.find(p => p.id === drag.id) : undefined
  function serverRow(profile: Profile, index: number, siblings: Profile[]) {
    const actions = profileActions(profile)
    const show = source && source.id !== profile.id && target === profile.id
    return <div className="termrail-server-row workrail-order-row" key={profile.id}
      data-drop={show ? (source.groupId === profile.groupId && siblings.indexOf(source) < index ? 'after' : 'before') : undefined}
      onDragOver={event => {
        if (!source) return
        event.preventDefault()
        event.stopPropagation()
        event.dataTransfer.dropEffect = 'move'
        setTarget(profile.id)
      }}
      onDrop={event => {
        if (!source) return
        event.preventDefault()
        event.stopPropagation()
        stopDrag()
        moveServer(source.id, profile.groupId, profile)
      }}>
      <button type="button" {...actions} title={profile.name} draggable
        aria-description={tr('드래그하거나 위쪽·아래쪽 화살표 키로 순서를 변경하세요.')} aria-keyshortcuts="ArrowUp ArrowDown"
        onDragStart={event => {
          // The list moves a profile, while a terminal copies it into a new session.
          event.dataTransfer.setData(profileDragType, profile.id)
          event.dataTransfer.effectAllowed = 'copyMove'
          setDrag({type:'server',id:profile.id})
        }}
        onKeyDown={event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return actions.onKeyDown?.(event)
          event.preventDefault()
          const neighbor = siblings[index + (event.key === 'ArrowUp' ? -1 : 1)]
          if (neighbor) moveServer(profile.id, profile.groupId, neighbor, event.currentTarget)
        }}>{profile.name}</button>
    </div>
  }
  function section(group: ServerGroup | undefined, index: number) {
    const name = group?.name ?? tr('미분류')
    const key = group?.id ?? ''
    function step(direction: number, button: HTMLButtonElement) {
      if (!group || !groups[index + direction]) return
      movedButton.current = button
      move(group.id, index + direction)
    }
    function menu(event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) {
      if (!group) return
      const anchor = event.currentTarget
      popup(event, [
        [tr('서버 추가'), () => add(anchor, group.id)],
        [tr('그룹 수정'), () => setEdit({anchor,group})],
        [tr('그룹 삭제'), () => setEdit({anchor,group,remove:true})],
      ])
    }
    const groupDrag = drag?.type === 'group'
    const over = key === target
    return <div key={key} className="termrail-server-group workrail-order-row" role="group" aria-label={name}
      data-drop={group && groupDrag && over && drag.id !== key
        ? (groups.findIndex(g => g.id === drag.id) < index ? 'after' : 'before') : undefined}
      data-target={over && !groupDrag || undefined}
      onDragOver={event => {
        if (!drag || (groupDrag && !group)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setTarget(key)
      }}
      onDrop={event => {
        if (!drag || (groupDrag && !group)) return
        event.preventDefault()
        stopDrag()
        if (groupDrag) move(drag.id, index)
        else moveServer(drag.id, group?.id)
      }}>
      <div className="termrail-group-title">
        {group ? <>
          <button type="button" aria-expanded={!group.collapsed} title={name} draggable={groups.length > 1}
            aria-description={tr('드래그하거나 위쪽·아래쪽 화살표 키로 순서를 변경하세요.')} aria-keyshortcuts="ArrowUp ArrowDown"
            onDragStart={event => {
              event.dataTransfer.setData(groupDragType, group.id)
              event.dataTransfer.effectAllowed = 'move'
              setDrag({type:'group',id:group.id})
            }}
            onClick={() => update({...library,groups:groups.map(g => g.id === group.id ? {...g,collapsed:!g.collapsed} : g)})}
            onContextMenu={menu} onKeyDown={event => {
              if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) menu(event)
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
              event.preventDefault()
              step(event.key === 'ArrowUp' ? -1 : 1, event.currentTarget)
            }}>
            <ChevronRight size={12} aria-hidden="true"/><span>{name}</span>
          </button>
          <button type="button" aria-label={name + tr(' 그룹 메뉴')} aria-haspopup="menu" onClick={menu}>
            <Ellipsis size={14} aria-hidden="true"/>
          </button>
        </> : <span>{name}</span>}
      </div>
      {!group?.collapsed && members.get(group?.id)?.map(serverRow)}
    </div>
  }
  return <>
    <div className="termrail-side-head termrail-server-title">
      <h2><Server size={14} aria-hidden="true"/>{tr('서버')}</h2>
      <ActionButton size="compact" iconOnly aria-label={tr('그룹 추가')} title={tr('그룹 추가')}
        onClick={event => setEdit({anchor:event.currentTarget})}><FolderPlus size={15} aria-hidden="true"/></ActionButton>
      <ActionButton size="compact" iconOnly aria-label={tr('서버 추가')} title={tr('서버 추가')}
        onClick={event => add(event.currentTarget)}><Plus size={15} aria-hidden="true"/></ActionButton>
    </div>
    <div className="termrail-servers" onDragEnd={stopDrag}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setTarget(null)
      }}>
      {groups.length ? <>{groups.map(section)}{section(undefined,-1)}</> : profiles.map(serverRow)}
    </div>
    {active && edit && <GroupDialog edit={edit} library={library} persist={persist} close={() => setEdit(null)}/>}
  </>
}
