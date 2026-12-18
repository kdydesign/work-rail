import { ActionButton } from '../components/ActionButton'
import {CertificateWarning} from './CertificateWarning'
import { tr } from '../../shared/locale'
import {hasSecretOrigin} from '../../shared/postrail-environment'
import {postRailDiagnostic} from '../../shared/postrail-display'
import {primaryShortcut} from '../shortcut'
import {useId, useLayoutEffect, useRef, useState, type KeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {Star} from 'lucide-react'
import './group-order.css'
import {methodOptions} from './methods'
import {postRailCopyName, type PrLibrary, type PrMethod, type PrMutation, type PrRequest} from '../../shared/postrail'
import {Icon} from '../components/Icon'
import {Select} from '../components/Select'
import {CommandMenu, type CommandMenuState} from '../components/CommandMenu'
import {LibraryTransfer} from './LibraryTransfer'
import {PostRailPopup} from './PostRailPopup'
import {changedAddress} from './request-address'
import {variableIssue} from './request-fields'
import {EnvironmentVariables,TemplateField} from './TemplateField'
import type {PostRailController} from './usePostRail'

type LibraryAccess = Pick<PostRailController, 'library' | 'mutate'>
type Group = PrLibrary['groups'][number]
type Dragged = {kind:'request',id:string,groupId:string|null} | {kind:'group',id:string}
type Editor =
  | {kind: 'group', group?: Group}
  | {kind: 'request', request?: PrRequest, groupId: string | null}
  | {kind: 'deleteGroup', group: Group}
  | {kind: 'deleteRequest', request: PrRequest}
type AnchoredEditor = Editor & {anchor: HTMLElement}

export function Sidebar({postrail, selectedId, onSelect}: {
  postrail: LibraryAccess
  selectedId: string | null
  onSelect: (id:string) => void
}) {
  const library = postrail.library
  const sslWarningId = useId()
  const skipVerification = library.environments.find(env=>env.id===library.environmentId)?.skipCertificateVerification
  const [menu, setMenu] = useState<CommandMenuState | null>(null)
  const [editor, setEditor] = useState<AnchoredEditor | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string | null>>(new Set())
  const [search, setSearch] = useState('')
  const [dragged, setDragged] = useState<Dragged | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null | undefined>(undefined)
  const [groupNotice, setGroupNotice] = useState('')
  const groupDragStarted = useRef(false)
  const keyboardHeading = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    if (keyboardHeading.current && document.activeElement === document.body) keyboardHeading.current.focus()
    keyboardHeading.current = null
  }, [library.groups])
  const [focusId, setFocusId] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState('')
  const tree = useRef<HTMLDivElement>(null)
  const copied = useRef<PrRequest | null>(null)
  const pending = useRef(false)
  useLayoutEffect(() => {
    if (!focusId) return
    tree.current?.querySelector<HTMLButtonElement>(`button[data-request-id="${CSS.escape(focusId)}"]`)?.focus()
    setFocusId(null)
  }, [focusId])

  function toggle(groupId: string | null, open: boolean) {
    setCollapsed(previous => {
      const next = new Set(previous)
      if (open) next.delete(groupId)
      else next.add(groupId)
      return next
    })
  }

  async function save(command: PrMutation, selectNew = false) {
    if (pending.current || !library) return false
    pending.current = true
    try {
      const result = await postrail.mutate(command)
      if (!result) return false
      if (selectNew) {
        const existing = new Set(library.requests.map(item => item.id))
        const created = result.requests.find(item => !existing.has(item.id))
        if (created) {
          toggle(created.groupId, true)
          onSelect(created.id)
          setFocusId(created.id)
        }
      } else if (command.type === 'request.metadata') {
        const saved = result.requests.find(item => item.id === command.id)
        if (saved) toggle(saved.groupId, true)
      } else if (command.type === 'request.move') {
        toggle(command.groupId, true)
        onSelect(command.id)
        setFocusId(command.id)
      } else if (command.type === 'group.delete') {
        toggle(null, true)
      } else if (command.type === 'group.move') {
        const index = result.groups.findIndex(item=>item.id === command.id)
        if (index >= 0) setGroupNotice(tr("{0} 그룹을 {1}번째로 옮겼습니다.", result.groups[index].name, index + 1))
      }
      return true
    } finally {
      pending.current = false
    }
  }

  function shortcut(event: KeyboardEvent<HTMLButtonElement>, groupId: string | null, request?: PrRequest) {
    if (!library || event.target !== event.currentTarget || !primaryShortcut(event) || event.shiftKey || event.altKey || event.nativeEvent.isComposing) return
    const key = event.key.toLowerCase()
    if (key === 'c' && request) {
      event.preventDefault()
      copied.current = structuredClone(request)
      setCopyStatus(request.name + tr(" 복사됨"))
    } else if (key === 'v' && copied.current) {
      event.preventDefault()
      if (event.repeat) return
      const snapshot = copied.current
      const name = postRailCopyName(snapshot.name, library.requests.filter(item => item.groupId === groupId).map(item => item.name))
      void save({type:'request.save', copyFilesFrom:snapshot.id,
        request:{...snapshot, id:'', name, groupId, nextIndex:'1', favorite:false}}, true)
        .then(ok => {if (ok) setCopyStatus(name + tr(" 추가됨"))})
    }
  }

  function showMenu(anchor: HTMLElement, target: 'add' | Group | PrRequest | null, point?: {x:number, y:number}) {
    if (menu?.anchor === anchor && !point) {setMenu(null); return}
    const open = (next:Editor) => setEditor({...next, anchor})
    let items: CommandMenuState['items']
    if (target === 'add') {
      const groupId = library?.requests.find(r => r.id === selectedId)?.groupId ?? null
      items = [[tr("요청 추가"), () => open({kind:'request',groupId})], [tr("그룹 추가"), () => open({kind:'group'})]]
    } else if (target && 'method' in target) {
      items = [[tr("수정"), () => open({kind:'request', request:target, groupId:target.groupId})],
        [tr("복제"), () => {void save({type:'request.duplicate',id:target.id,groupId:target.groupId}, true)}],
        [tr("삭제"), () => open({kind:'deleteRequest',request:target})]]
    } else {
      items = [[tr("요청 추가"), () => open({kind:'request', groupId:target?.id ?? null})]]
      if (target) items.push([tr("수정"), () => open({kind:'group',group:target})], [tr("삭제"), () => open({kind:'deleteGroup',group:target})])
    }
    const bounds = anchor.getBoundingClientRect()
    setMenu({anchor, x:point?.x ?? bounds.left, y:point?.y ?? bounds.bottom, items})
  }

  function menuButton(label:string, target:'add' | Group | PrRequest | null) {
    const add = target === 'add'
    return <button type="button" className={add ? 'pr-add-button primary' : 'pr-more'} title={label}
      aria-label={label} aria-haspopup="menu" aria-expanded={menu?.anchor.getAttribute('aria-label') === label}
      onClick={event => showMenu(event.currentTarget, target)}>{add ? <Icon name="plus"/> : '…'}</button>
  }

  const groups = [...(library?.groups ?? []), {id:null, name:tr("미분류")}]
  const draggedIndex = dragged?.kind === 'group' ? groups.findIndex(group=>group.id === dragged.id) : -1
  const orderHelp = tr("드래그하거나 위쪽·아래쪽 화살표 키로 순서를 변경하세요.")
  const needle = search.toLowerCase()
  const matches = library?.requests.filter(item => item.name.toLowerCase().includes(needle)) ?? []
  function endDrag() {
    setDragged(null)
    setDropTarget(undefined)
  }
  return <aside className="pr-sidebar" aria-label={tr("PostRail 요청 목록")}>
    <div className="pr-env-choice"><span>{tr("환경")}{skipVerification && <CertificateWarning id={sslWarningId} showLabel/>}</span>
      <Select size="toolbar" label={tr("실행 환경 선택")} aria-describedby={skipVerification ? sslWarningId : undefined} escapeClipping disabled={!library?.environments.length}
        value={library?.environmentId ?? 'none'} onChange={id => void save({type:'env.select',id})}
        options={library?.environments.length ? library.environments.map(env => ({value:env.id,label:env.name}))
          : [{value:'none',label:tr("환경 없음")}]}/>
    </div>
    <div className="pr-add-bar">
      <input type="search" aria-label={tr("요청 이름 검색")} placeholder={tr("요청 이름 검색")} value={search} onChange={e => setSearch(e.target.value)}/>
      {menuButton(tr("추가 메뉴"), 'add')}
    </div>
    <div className="pr-request-tree" ref={tree}>
      {needle && !matches.length && <p className="pr-no-matches" role="status">{tr("일치하는 요청이 없습니다.")}</p>}
      <span role="status" className="sr-only">{groupNotice}</span>
      {groups.map(({id,name},index) => {
        const requests = matches.filter(item => item.groupId === id)
        if (needle && !requests.length && !dragged) return null
        const group = id ? {id,name} : null
        const movable = !!group && !needle && library.groups.length > 1
        const open = !!needle || !collapsed.has(id)
        const canDrop = dragged?.kind === 'group'
          ? draggedIndex >= 0 && !!group && dragged.id !== id
          : dragged && dragged.groupId !== id
        return <section key={id ?? ''} className="pr-group"
          data-drop-target={dragged?.kind === 'request' && dropTarget === id || undefined}
          data-group-drop={draggedIndex >= 0 && dropTarget === id ? (draggedIndex < index ? 'after' : 'before') : undefined}
          onDragOver={event => {
            if (!canDrop) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDropTarget(id)
          }}
          onDragLeave={event => {
            if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
            setDropTarget(previous => previous === id ? undefined : previous)
          }}
          onDrop={event => {
            if (!dragged) return
            event.preventDefault()
            if (canDrop && dragged.kind === 'request') void save({type:'request.move', id:dragged.id, groupId:id})
            if (canDrop && dragged.kind === 'group' && id) void save({type:'group.move',id:dragged.id,targetId:id})
            endDrag()
          }}>
          <div className="pr-group-heading">
            <button type="button" aria-label={name} aria-expanded={open}
              aria-description={requests.length + tr("개 요청") + (movable ? ' · ' + orderHelp : '')}
              title={movable ? orderHelp : undefined} aria-keyshortcuts={movable ? 'ArrowUp ArrowDown' : undefined}
              draggable={movable} onPointerDown={()=>{groupDragStarted.current = false}}
              onClick={event=>{
                if (!needle && (!groupDragStarted.current || event.detail === 0)) toggle(id, !open)
              }}
              onContextMenu={e => {e.preventDefault(); showMenu(e.currentTarget,group,{x:e.clientX,y:e.clientY})}}
              onDragStart={event=>{
                if (!movable) return
                groupDragStarted.current = true
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('application/x-postrail-group',group.id)
                setDragged({kind:'group',id:group.id})
              }} onDragEnd={endDrag} onKeyDown={event=>{
                shortcut(event, id)
                if (!movable || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                event.preventDefault()
                const neighbor = library.groups[index + (event.key === 'ArrowUp' ? -1 : 1)]
                if (!neighbor || pending.current) return
                keyboardHeading.current = event.currentTarget
                void save({type:'group.move',id:group.id,targetId:neighbor.id}).then(ok=>{
                  if (!ok) keyboardHeading.current = null
                })
              }}>
              <Icon name={open ? 'down' : 'right'}/><span>{name}</span><small>{requests.length}</small>
            </button>
            {menuButton(name + tr(" 그룹 메뉴"), group)}
          </div>
          {open && requests.map(request => <div key={request.id} className="pr-request-row" data-selected={selectedId === request.id}
            draggable onDragStart={event => {
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('application/x-postrail-request', request.id)
              setDragged({kind:'request',id:request.id,groupId:request.groupId})
            }} onDragEnd={endDrag}>
            <button type="button" data-request-id={request.id} aria-current={selectedId === request.id || undefined}
              onClick={() => onSelect(request.id)} onKeyDown={event => shortcut(event, id, request)}
              onContextMenu={e => {e.preventDefault(); showMenu(e.currentTarget,request,{x:e.clientX,y:e.clientY})}}>
              <b className={'pr-list-method ' + request.method}>{request.method}</b> <span>{request.name}</span>
            </button>
            <button type="button" className="pr-star workrail-favorite" aria-label={request.name + tr(" 즐겨찾기")} aria-pressed={request.favorite}
              title={request.favorite ? tr("즐겨찾기 해제") : tr("즐겨찾기 추가")}
              onClick={() => void save({type:'request.favorite',id:request.id,favorite:!request.favorite})}><Star size={15} aria-hidden="true"/></button>
            {menuButton(request.name + tr(" 요청 메뉴"), request)}
          </div>)}
        </section>
      })}
    </div>
    {library && <LibraryTransfer library={library}/>}
    <small role="status" className="pr-copy-status">{copyStatus}</small>
    {menu && createPortal(<CommandMenu menu={menu} dismiss={() => setMenu(null)}/>, document.body)}
    {editor && library && <LibraryDialog key={editor.kind} editor={editor} library={library} onClose={() => setEditor(null)}
      onDelete={setEditor} save={save}/>}
  </aside>
}

function LibraryDialog({editor, library, onClose, onDelete, save}: {
  editor: AnchoredEditor
  library: PrLibrary
  onClose: () => void
  onDelete: (editor:AnchoredEditor) => void
  save: (command:PrMutation, selectNew?:boolean) => Promise<boolean>
}) {
  const group = 'group' in editor ? editor.group : undefined
  const request = 'request' in editor ? editor.request : undefined
  const [name, setName] = useState(group?.name ?? request?.name ?? '')
  const [url, setUrl] = useState(request?.url ?? '')
  const [method,setMethod] = useState<PrMethod>('GET')
  const [groupId, setGroupId] = useState(editor.kind === 'request' ? editor.groupId : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const nameErrorId = useId()
  const urlErrorId = useId()
  const environment=library.environments.find(env=>env.id===library.environmentId)
  const secretOrigin=environment && hasSecretOrigin(url,environment)
  const urlError = variableIssue(url,environment,'URL') || (secretOrigin ? '비밀값은 URL에 넣을 수 없습니다.' : '')
  const removing = editor.kind === 'deleteGroup' || editor.kind === 'deleteRequest'
  const noun = editor.kind === 'group' || editor.kind === 'deleteGroup' ? tr("그룹") : tr("요청")
  const title = noun + (removing ? tr(" 삭제") : request || group ? tr(" 수정") : tr(" 추가"))
  async function submit() {
    if (busy || (editor.kind==='request' && secretOrigin)) return
    setBusy(true)
    let command: PrMutation
    switch (editor.kind) {
      case 'deleteGroup': command = {type:'group.delete',id:editor.group.id}; break
      case 'deleteRequest': command = {type:'request.delete',id:editor.request.id}; break
      case 'group': command = {type:'group.save',id:editor.group?.id,name:name.trim()}; break
      case 'request': {
        if (request) {
          command = {type:'request.metadata', id:request.id}
          if (name.trim() !== request.name) command.name = name.trim()
          if (groupId !== request.groupId) command.groupId = groupId
          if (url.trim() !== request.url) {
            const current = library.requests.find(item => item.id === request.id) ?? request
            const {url:addressUrl,queryRows,pathValues} = {...current,...changedAddress(current,url.trim())}
            command.address = {url:addressUrl,queryRows,pathValues}
          }
          break
        }
        const source: PrRequest = {id:'', name:'', groupId:null, method, url:'', headers:{},
          body:'', useAuth:false, authMode:'inherit', timeoutMs:null, favorite:false, nextIndex:'1'}
        command = {type:'request.save', request:{...source,...changedAddress(source,url.trim()),name:name.trim(),groupId}}
        break
      }
    }
    const ok = await save(command, editor.kind === 'request' && !request)
    setBusy(false)
    if (ok) onClose()
    else setError(tr("변경을 적용하지 못했습니다."))
  }
  const centered = editor.kind === 'request' || (editor.kind === 'group' && !group)
  return <PostRailPopup layout={centered ? 'request' : 'anchored'} title={title} anchor={editor.anchor} onClose={onClose} busy={busy}>
    <form className="glass-popup-form" onSubmit={event => {event.preventDefault(); void submit()}}>
      <fieldset className="glass-popup-body" disabled={busy}>
        {removing ? <p>{tr("‘{0}’ {1}을 삭제할까요?", name, noun)}{group && tr(" 소속 요청은 미분류로 이동합니다.")}</p> : <>
          <label className={'pr-field' + (editor.kind === 'group' ? ' pr-group-name' : '')}>{noun} {tr("이름")}<input
            required pattern=".*\S.*" value={name}
            aria-describedby={editor.kind === 'group' && error ? nameErrorId : undefined}
            onInvalid={event => {
              if (editor.kind !== 'group') return
              event.preventDefault()
              event.currentTarget.focus()
              setError(tr("그룹 이름을 입력하세요."))
            }}
            onChange={e => {setName(e.target.value); setError('')}}/></label>
          {editor.kind === 'request' && <>
            <div className="pr-request-selects">
              {!request && <div className="pr-field"><span>{tr("HTTP 메서드")}</span>
                <Select escapeClipping label={tr("HTTP 메서드")} value={method} onChange={value=>setMethod(value as PrMethod)}
                  options={methodOptions}/>
              </div>}
              <div className="pr-field"><span>{tr("그룹")}</span>
                <Select escapeClipping label={tr("그룹")} value={groupId === null ? 'ungrouped' : 'group:'+groupId}
                  onChange={value=>setGroupId(value==='ungrouped' ? null : value.slice('group:'.length))}
                  options={[...library.groups.map(item=>({value:'group:'+item.id,label:item.name})),{value:'ungrouped',label:tr("미분류")}]}/>
              </div>
            </div>
            <EnvironmentVariables.Provider value={environment}><label className="pr-field">URL<TemplateField completeVariables required pattern=".*\S.*" value={url}
              aria-label="URL" aria-invalid={!!urlError} aria-describedby={urlError ? urlErrorId : undefined}
              className="pr-library-url" placeholder="${deviceUrl}/api/samples" onValueChange={setUrl}/></label></EnvironmentVariables.Provider>
            {urlError && <p id={urlErrorId} className="pr-error">{postRailDiagnostic(urlError)}</p>}
          </>}
        </>}
        {error && <p id={nameErrorId} role="alert">{error}</p>}
      </fieldset>
      <div className="editor-actions glass-popup-footer">
        {!removing && (request || group) && <ActionButton className="workrail-control popup-delete" disabled={busy} tone="danger" onClick={() => {
          if (request) onDelete({kind:'deleteRequest',request,anchor:editor.anchor})
          else if (group) onDelete({kind:'deleteGroup',group,anchor:editor.anchor})
        }}><Icon name="trash"/>{noun} {tr("삭제")}</ActionButton>}
        <ActionButton disabled={busy} className="workrail-control" data-initial-focus={removing ? true : undefined} onClick={onClose}>{tr("닫기")}</ActionButton>
        <ActionButton variant="solid" type="submit" disabled={busy} className="workrail-control" tone={removing ? 'danger' : undefined}>{removing ? tr("삭제") : tr("저장")}</ActionButton>
      </div>
    </form>
  </PostRailPopup>
}
