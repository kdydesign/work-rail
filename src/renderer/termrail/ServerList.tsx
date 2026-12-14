import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode} from 'react'
import {ChevronRight, Ellipsis, FolderPlus, Plus, Server} from 'lucide-react'
import {tr} from '../../shared/locale'
import type {CommandMenuState} from '../components/CommandMenu'
import {IconButton} from '../components/Icon'
import {profileDragType} from './TerminalTree'
import type {Library, Profile, ServerGroup} from './layout'

type GroupEdit = {anchor: HTMLElement; group?: ServerGroup; remove?: boolean}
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
    dialog.querySelector('input')?.select()
    return () => dialog.close()
  }, [])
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
    <div className="glass-popup-heading">
      <h2 className="glass-popup-title">{heading}</h2>
      <IconButton icon="close" label={tr("{0} 닫기",heading)} onClick={dismiss}/>
    </div>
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
        <button className="workrail-control" type="button" onClick={dismiss}>{tr('취소')}</button>
        <button className="workrail-control workrail-primary" type="submit">{remove ? tr('삭제') : tr('저장')}</button>
      </div>
    </form>
  </dialog>
}

export function ServerList({active, library, renderProfile, persist, popup, report, add}: {
  active: boolean; library: Library; renderProfile: (profile: Profile) => ReactNode
  persist: (next: Library) => void; report: (message: string) => void
  popup: (event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>, items: CommandMenuState['items']) => void
  add: (anchor: HTMLElement, groupId?: string) => void
}) {
  const [edit, setEdit] = useState<GroupEdit | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  useEffect(() => {if (!active) {setEdit(null); setTarget(null)}}, [active])
  const {groups = [], profiles} = library
  const members = new Map<string | undefined, Profile[]>()
  if (groups.length) for (const profile of profiles) {
    const list = members.get(profile.groupId)
    if (list) list.push(profile)
    else members.set(profile.groupId, [profile])
  }
  const movedHeading = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    if (movedHeading.current && document.activeElement === document.body) movedHeading.current.focus()
    movedHeading.current = null
  }, [library.groups])
  function update(next: Library) {
    try {persist(next)} catch (cause) {movedHeading.current = null; report(cause instanceof Error ? cause.message : tr('저장할 수 없습니다.'))}
  }
  function move(id: string, to: number) {
    const from = groups.findIndex(g => g.id === id)
    if (from < 0 || from === to || to < 0 || to >= groups.length) return
    const ordered = [...groups]
    ordered.splice(to, 0, ...ordered.splice(from, 1))
    update({...library, groups:ordered})
  }
  function section(group: ServerGroup | undefined, index: number) {
    const name = group?.name ?? tr('미분류')
    const key = group?.id ?? ''
    function menu(event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) {
      if (!group) return
      const anchor = event.currentTarget
      popup(event, [
        [tr('서버 추가'), () => add(anchor, group.id)],
        [tr('그룹 수정'), () => setEdit({anchor,group})],
        [tr('그룹 삭제'), () => setEdit({anchor,group,remove:true})],
      ])
    }
    return <div key={key} className="termrail-server-group" role="group" aria-label={name}
      data-target={key === target || undefined}
      onDragOver={event => {
        const types = event.dataTransfer.types
        if (!types.includes(profileDragType) && !(group && types.includes(groupDragType))) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setTarget(key)
      }}
      onDragLeave={event => {if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setTarget(null)}}
      onDrop={event => {
        event.preventDefault()
        setTarget(null)
        const server = event.dataTransfer.getData(profileDragType)
        if (!server) {
          if (group) move(event.dataTransfer.getData(groupDragType), index)
          return
        }
        if (!profiles.some(p => p.id === server && p.groupId !== group?.id)) return
        update({...library, profiles:profiles.map(p => p.id === server ? {...p,groupId:group?.id} : p),
          groups:groups.map(g => g.id === group?.id ? {...g,collapsed:false} : g)})
      }}>
      <div className="termrail-group-title">
        {group ? <>
          <button type="button" draggable aria-expanded={!group.collapsed} title={name}
            aria-description={tr('드래그하거나 위쪽·아래쪽 화살표 키로 순서를 변경하세요.')}
            onClick={() => update({...library,groups:groups.map(g => g.id === group.id ? {...g,collapsed:!g.collapsed} : g)})}
            onDragStart={event => {event.dataTransfer.setData(groupDragType, group.id); event.dataTransfer.effectAllowed = 'move'}}
            onContextMenu={menu} onKeyDown={event => {
              if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) menu(event)
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
              event.preventDefault()
              const to = index + (event.key === 'ArrowUp' ? -1 : 1)
              if (!groups[to]) return
              movedHeading.current = event.currentTarget
              move(group.id, to)
            }}>
            <ChevronRight size={12} aria-hidden="true"/><span>{name}</span>
          </button>
          <button type="button" aria-label={name + tr(' 그룹 메뉴')} aria-haspopup="menu" onClick={menu}>
            <Ellipsis size={14} aria-hidden="true"/>
          </button>
        </> : <span>{name}</span>}
      </div>
      {!group?.collapsed && members.get(group?.id)?.map(renderProfile)}
    </div>
  }
  return <>
    <div className="termrail-side-head termrail-server-title">
      <h2><Server size={14} aria-hidden="true"/>{tr('서버')}</h2>
      <button type="button" aria-label={tr('그룹 추가')} title={tr('그룹 추가')}
        onClick={event => setEdit({anchor:event.currentTarget})}><FolderPlus size={15} aria-hidden="true"/></button>
      <button type="button" aria-label={tr('서버 추가')} title={tr('서버 추가')}
        onClick={event => add(event.currentTarget)}><Plus size={16} aria-hidden="true"/></button>
    </div>
    <div className="termrail-servers" onDragEnd={() => setTarget(null)}>
      {groups.length ? <>{groups.map(section)}{section(undefined,-1)}</> : profiles.map(renderProfile)}
    </div>
    {active && edit && <GroupDialog edit={edit} library={library} persist={persist} close={() => setEdit(null)}/>}
  </>
}
