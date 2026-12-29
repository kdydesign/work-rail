import { ActionButton } from '../components/ActionButton'
import {useEffect, useRef, useState, type DragEvent} from 'react'
import type {FileRailEntry, FileRailLocation} from '../../shared/filerail'
import {tr} from '../../shared/locale'
import {DialogTarget, FileDialog} from './Dialogs'
import type {Explorer} from './useExplorer'
import './file-drop.css'

const dragType = 'application/x-workrail-filerail'
type DragSource = {source:FileRailLocation; entries:FileRailEntry[]}
export type FileDrop = DragSource & {destination:FileRailLocation}

function nativeFiles({types}: DataTransfer) {
  return types.includes('Files') && !types.includes(dragType)
}

export function useFileDrop(local: Explorer, remote: Explorer, enabled: boolean,
  upload: (destination: FileRailLocation, files: File[]) => void) {
  const dragged = useRef<(DragSource & {token:string}) | undefined>(undefined)
  const highlighted = useRef<HTMLElement | undefined>(undefined)
  const [pending, setPending] = useState<FileDrop>()

  function highlight(node?: HTMLElement) {
    if (highlighted.current === node) return
    highlighted.current?.removeAttribute('data-fr-drop-active')
    node?.setAttribute('data-fr-drop-active', '')
    highlighted.current = node
  }
  function end() {
    dragged.current = undefined
    highlight()
  }
  useEffect(() => {
    if (!enabled) {
      end()
      setPending(undefined)
    }
  }, [enabled])

  function start(event: DragEvent, explorer: Explorer, name: string) {
    end()
    if (!enabled || !explorer.listing || explorer.loading) {
      event.preventDefault()
      return
    }
    // Pin the transfer batch before any same-pane range preview changes.
    const entries = explorer.selectedNames.has(name)
      ? explorer.selectedEntries : explorer.listing.entries.filter(entry => entry.name === name)
    const token = crypto.randomUUID()
    dragged.current = {token, entries, source:{...explorer.side,path:explorer.listing.path}}
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData(dragType, token)
  }

  function target(event: DragEvent) {
    if (!enabled || pending) return
    const external = nativeFiles(event.dataTransfer)
    if (!external && (!dragged.current || !event.dataTransfer.types.includes(dragType))) return
    // Explorer files dropped on a regular file go to its containing folder.
    const selector = external ? '[data-fr-drop-path]' : '[data-fr-drop-path], [role="option"]'
    const node = (event.target as Element).closest<HTMLElement>(selector)
    const path = node?.dataset.frDropPath
    if (!node || !path) return
    const pane = node.closest<HTMLElement>('[data-fr-side]')?.dataset.frSide
    const explorer = pane === 'local' ? local : pane === 'remote' ? remote : undefined
    if (!explorer?.listing || explorer.loading) return
    if (external ? explorer !== remote : explorer.side.side === dragged.current?.source.side) return
    return {node, destination:{...explorer.side,path}}
  }

  return {
    pending, cancel:() => setPending(undefined), start,
    events:{
      onDragEnd:end,
      onDragLeave(event: DragEvent) {
        if (!(event.relatedTarget instanceof Node) || !highlighted.current?.contains(event.relatedTarget)) highlight()
      },
      onDragOver(event: DragEvent) {
        const over = target(event)
        highlight(over?.node)
        if (over || nativeFiles(event.dataTransfer)) {
          event.preventDefault()
          event.dataTransfer.dropEffect = over ? 'copy' : 'none'
        }
      },
      onDrop(event: DragEvent) {
        const over = target(event)
        const from = dragged.current
        end()
        if (nativeFiles(event.dataTransfer)) {
          event.preventDefault()
          event.stopPropagation()
          if (over && event.dataTransfer.files.length) upload(over.destination, Array.from(event.dataTransfer.files))
          return
        }
        if (!over || !from || event.dataTransfer.getData(dragType) !== from.token) return
        event.preventDefault()
        const source = from.source.side === 'local' ? local : remote
        source.select(from.entries.map(entry => entry.name))
        setPending({source:from.source, entries:from.entries, destination:over.destination})
      }
    }
  }
}

export function FileDropDialog({drop, server, close, confirm}: {
  drop:FileDrop; server:string; close():void; confirm():void
}) {
  const upload = drop.source.side === 'local'
  const computer = tr("내 컴퓨터")
  return <FileDialog title={upload ? tr("업로드 확인") : tr("다운로드 확인")} close={close}>
    <div className="glass-popup-body">
      <p>{tr("{0}개 항목", drop.entries.length)}</p>
      <div className="fr-transfer-context">
        <DialogTarget server={!upload} label={tr("보낼 항목 · {0}", upload ? computer : server)} entries={drop.entries}/>
        <DialogTarget server={upload} label={tr("받는 폴더 · {0}", upload ? server : computer)} path={drop.destination.path}/>
      </div>
    </div>
    <footer className="glass-popup-footer">
      <ActionButton className="workrail-control" onClick={close}>{tr("취소")}</ActionButton>
      <ActionButton variant="solid" className="workrail-control" onClick={confirm}>{upload ? tr("업로드") : tr("다운로드")}</ActionButton>
    </footer>
  </FileDialog>
}
