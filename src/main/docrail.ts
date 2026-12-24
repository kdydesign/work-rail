import {randomUUID} from 'node:crypto'
import {open} from 'node:fs/promises'
import path from 'node:path'
import Database from 'better-sqlite3'
import {dialog, ipcMain, type BrowserWindow} from 'electron'
import {docRailChannel, markdownLimit, type MarkdownFile, type Reading, type Snapshot} from '../shared/docrail'
import {tr} from '../shared/locale'

function validFile(value: unknown): value is MarkdownFile {
  const item = value as MarkdownFile | null
  return !!item && typeof item.file === 'string' && item.file.length <= 1024 &&
    !/[/\\\0]/.test(item.file) && /\.(md|markdown)$/i.test(item.file) &&
    typeof item.text === 'string' && !!item.text.trim() && !item.text.includes('\0') &&
    Buffer.byteLength(item.text) <= markdownLimit
}

async function load(filePath: string): Promise<MarkdownFile> {
  const file = path.basename(filePath)
  if (!/\.(md|markdown)$/i.test(file)) throw Error()
  const handle = await open(filePath, 'r')
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size > markdownLimit) throw Error()
    const bytes = Buffer.alloc(stat.size)
    let offset = 0
    while (offset < bytes.length) {
      const {bytesRead} = await handle.read(bytes, offset, bytes.length-offset, offset)
      if (!bytesRead) throw Error()
      offset += bytesRead
    }
    const result = {file, text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    if (!validFile(result)) throw Error()
    return result
  } finally { await handle.close() }
}

function validReading(value: unknown): value is Reading {
  const p = value as Reading | null
  return !!p && Number.isSafeInteger(p.index) && p.index >= -1 && typeof p.heading === 'string' &&
    p.heading.length <= 512 && Number.isFinite(p.fraction) && p.fraction >= 0 && p.fraction <= 1 &&
    (p.edge === undefined || p.edge === 'top' || p.edge === 'end')
}

export function registerDocRail(win: BrowserWindow, url:string, profile:string, blocked:()=>boolean) {
  let db: Database.Database | undefined
  function library() {
    if (!db) {
      const opened = new Database(path.join(profile, 'docrail.sqlite'))
      try {
        opened.exec(`CREATE TABLE IF NOT EXISTS documents(
          id TEXT PRIMARY KEY, file TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL,
          savedAt INTEGER NOT NULL, reading TEXT
        ); CREATE INDEX IF NOT EXISTS documentNames ON documents(file)`)
        db = opened
      } catch (error) { opened.close(); throw error }
    }
    return db
  }
  function snapshot(row: unknown) {
    if (!row) throw Error()
    const {reading, ...item} = row as Omit<Snapshot,'reading'> & {reading:string|null}
    const position = reading && JSON.parse(reading)
    return validReading(position) ? {...item,reading:position} : item
  }
  function dispatch(method:string, a:unknown, b:unknown, c:unknown) {
    const store = library()
    if (method === 'list') return store.prepare('SELECT id,file,title,savedAt FROM documents ORDER BY savedAt DESC,rowid DESC').all()
    if (method === 'save' || method === 'match') {
      if (!validFile(a)) throw Error()
      const existing = store.prepare('SELECT * FROM documents WHERE file=? AND text=? LIMIT 1').get(a.file,a.text)
      if (existing) return snapshot(existing)
      if (method === 'match') return null
      if (typeof b !== 'string' || !b.trim() || b.length > 1024) throw Error()
      const savedAt = Date.now()
      const id = c === undefined ? randomUUID() : c
      if (typeof id !== 'string') throw Error()
      if (c === undefined) {
        store.prepare('INSERT INTO documents(id,file,title,text,savedAt) VALUES(?,?,?,?,?)').run(id,a.file,b,a.text,savedAt)
      } else if (!store.prepare('UPDATE documents SET title=?,text=?,savedAt=?,reading=NULL WHERE id=? AND file=?')
        .run(b,a.text,savedAt,id,a.file).changes) throw Error()
      return {id,file:a.file,title:b,text:a.text,savedAt}
    }
    if (typeof a !== 'string') throw Error()
    if (method === 'read') return snapshot(store.prepare('SELECT * FROM documents WHERE id=?').get(a))
    if (method === 'remove' && store.prepare('DELETE FROM documents WHERE id=?').run(a).changes) return
    if (method === 'remember' && validReading(b)) {
      const {index,heading,fraction,edge} = b
      store.prepare('UPDATE documents SET reading=? WHERE id=?').run(JSON.stringify({index,heading,fraction,edge}),a)
      return
    }
    throw Error()
  }
  ipcMain.handle(docRailChannel, async (event,method,a,b,c) => {
    const allowed = () => !blocked() && !win.isDestroyed() && !win.webContents.isDestroyed() &&
      event.sender === win.webContents && event.senderFrame === win.webContents.mainFrame && event.senderFrame?.url === url
    try {
      if (!allowed()) throw Error()
      if (method === 'open' || method === 'drop') {
        let filePath = a
        if (method === 'open') {
          const selection = await dialog.showOpenDialog(win, {properties:['openFile'],filters:[{name:'Markdown',extensions:['md','markdown']}]})
          if (selection.canceled) return {ok:true,value:null}
          filePath = selection.filePaths[0]
        }
        if (!allowed() || typeof filePath !== 'string' || !path.isAbsolute(filePath)) throw Error()
        const value = await load(filePath)
        if (!allowed()) throw Error()
        return {ok:true,value}
      }
      return {ok:true,value:dispatch(method,a,b,c)}
    } catch {
      return {ok:false,message:method === 'open' || method === 'drop'
        ? tr('2MB 이하의 비어 있지 않은 UTF-8 Markdown 파일을 선택하세요.')
        : tr('문서함 작업을 완료하지 못했습니다. 다시 시도하세요.')}
    }
  })
  return () => {ipcMain.removeHandler(docRailChannel); db?.close()}
}
