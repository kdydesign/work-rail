import {createHash,randomUUID} from 'node:crypto'
import {realpath} from 'node:fs/promises'
import path from 'node:path'
import Database from 'better-sqlite3'
import {dialog,ipcMain,shell,type BrowserWindow} from 'electron'
import {docRailChannel,markdownLimit,webAddress,type DocumentReferences,type MarkdownFile,type Reading,type Snapshot} from '../shared/docrail'
import {pictures,readLimited,relativeTarget,resolveTarget,type Location,type Pictures} from './docrail-assets'
import {tr} from '../shared/locale'

function validFile(value:unknown):value is MarkdownFile {
  const item=value as MarkdownFile|null
  return !!item && typeof item.file==='string' && item.file.length<=1024 &&
    !/[/\\\0]/.test(item.file) && /\.(md|markdown)$/i.test(item.file) &&
    typeof item.text==='string' && !!item.text.trim() && !item.text.includes('\0') &&
    Buffer.byteLength(item.text)<=markdownLimit
}

function validReading(value:unknown):value is Reading {
  const p=value as Reading|null
  return !!p && Number.isSafeInteger(p.index) && p.index>=-1 && typeof p.heading==='string' &&
    p.heading.length<=512 && Number.isFinite(p.fraction) && p.fraction>=0 && p.fraction<=1 &&
    (p.edge===undefined || p.edge==='top' || p.edge==='end')
}

type Context=DocumentReferences & {location?:Location;id?:string;content:string}
const hash=(text:string)=>createHash('sha256').update(text).digest('hex')
const identity=(name:string)=>hash(process.platform==='win32'?name.toLowerCase():process.platform==='darwin'?name.normalize('NFC'):name)
const markdown=/\.(md|markdown)$/i

export function registerDocRail(win:BrowserWindow,url:string,profile:string,blocked:()=>boolean){
  let db:Database.Database|undefined
  const contexts=new Map<string,Context>()
  let cached:{context:Context;images:Promise<Pictures>}|undefined
  function library(){
    if(!db){
      const opened=new Database(path.join(profile,'docrail.sqlite'))
      try{
        opened.exec(`PRAGMA foreign_keys=ON;
          CREATE TABLE IF NOT EXISTS documents(
            id TEXT PRIMARY KEY, file TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL,
            savedAt INTEGER NOT NULL, reading TEXT
          );
          CREATE INDEX IF NOT EXISTS documentNames ON documents(file);
          CREATE TABLE IF NOT EXISTS documentResources(
            id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
            origin TEXT NOT NULL, targets TEXT NOT NULL, pictures TEXT NOT NULL
          );
          CREATE INDEX IF NOT EXISTS documentOrigins ON documentResources(origin)`)
        db=opened
      }catch(error){opened.close();throw error}
    }
    return db
  }

  // A renderer receives only an opaque handle to a parsed document, never its path.
  async function attach<T extends MarkdownFile>(file:T,location?:Location,id?:string){
    const {renderMarkdown}=await import('../shared/docrail-markdown.mts')
    const {links,images}=renderMarkdown(file.text)
    const source=randomUUID()
    if(contexts.size>=16)contexts.delete(contexts.keys().next().value!)
    contexts.set(source,{location,id,links,images,content:hash(file.file+'\0'+file.text)})
    return {...file,source}
  }
  function context(source:unknown){
    const entry=typeof source==='string' && contexts.get(source)
    if(!entry)throw Error()
    return entry
  }
  async function load(filePath:string,root?:string){
    if(!markdown.test(filePath))throw Error()
    const resolved=await realpath(filePath)
    if(!markdown.test(resolved))throw Error()
    const bytes=await readLimited(resolved,markdownLimit)
    const file={file:path.basename(filePath),text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
    if(!validFile(file))throw Error()
    return attach(file,{filePath:resolved,root:root??path.dirname(resolved)})
  }
  function snapshot(row:unknown){
    if(!row)throw Error()
    const {reading,...item}=row as Omit<Snapshot,'reading'> & {reading:string|null}
    const position=reading && JSON.parse(reading)
    return attach(validReading(position)?{...item,reading:position}:item,undefined,item.id)
  }
  function localPictures(entry:Context):Promise<Pictures>{
    if(entry.location && !entry.id){
      if(cached?.context!==entry)cached={context:entry,images:pictures(entry.images,entry.location)}
      return cached.images
    }
    const row=library().prepare('SELECT pictures FROM documentResources WHERE id=?').get(entry.id) as {pictures:string}|undefined
    return Promise.resolve(row?JSON.parse(row.pictures):{})
  }
  async function follow(entry:Context,index:unknown){
    if(typeof index!=='number' || !Number.isSafeInteger(index))throw Error()
    const ref=entry.links[index]
    if(!ref || ref.startsWith('#'))throw Error()
    const web=webAddress(ref)
    if(web){
      await shell.openExternal(web.href)
      return null
    }
    if(entry.location){
      try{
        const target=await resolveTarget(entry.location,ref,markdown)
        return await load(target,entry.location.root)
      }catch{
        if(!entry.id)throw Error()
      }
    }
    // Saved copies only follow a matching, explicitly saved destination.
    // Two unrelated directories often both contain a README.md.
    const store=library()
    const row=store.prepare('SELECT targets FROM documentResources WHERE id=?').get(entry.id) as {targets:string}|undefined
    const key=row && JSON.parse(row.targets)[index]
    if(!key)throw Error()
    return snapshot(store.prepare(`SELECT d.* FROM documents d JOIN documentResources r ON d.id=r.id
      WHERE r.origin=? ORDER BY d.savedAt DESC LIMIT 1`).get(key))
  }

  async function save(file:MarkdownFile,title:unknown,replace:unknown,allowed:()=>boolean){
    if(typeof title!=='string' || !title.trim() || title.length>1024 || (replace!==undefined && typeof replace!=='string'))throw Error()
    const entry=file.source===undefined?undefined:context(file.source)
    if(entry && (!entry.location || entry.content!==hash(file.file+'\0'+file.text)))throw Error()
    const images=entry?await localPictures(entry):{}
    if(!allowed())throw Error()
    const store=library()
    const result=store.transaction(()=>{
      const same=store.prepare('SELECT * FROM documents WHERE file=? AND text=? LIMIT 1').get(file.file,file.text) as Snapshot|undefined
      const id=same?.id??replace??randomUUID()
      const savedAt=Date.now()
      if(!same){
        if(replace===undefined){
          store.prepare('INSERT INTO documents(id,file,title,text,savedAt) VALUES(?,?,?,?,?)').run(id,file.file,title,file.text,savedAt)
        }else if(!store.prepare('UPDATE documents SET title=?,text=?,savedAt=?,reading=NULL WHERE id=? AND file=?')
          .run(title,file.text,savedAt,id,file.file).changes)throw Error()
        store.prepare('DELETE FROM documentResources WHERE id=?').run(id)
      }
      if(entry?.location){
        const location=entry.location
        const targets:Record<number,string>={}
        entry.links.forEach((ref,i)=>{
          const filePath=relativeTarget(location,ref)
          if(filePath && markdown.test(filePath))targets[i]=identity(filePath)
        })
        store.prepare('INSERT OR REPLACE INTO documentResources (id,origin,targets,pictures) VALUES(?,?,?,?)')
          .run(id,identity(location.filePath),JSON.stringify(targets),JSON.stringify(images))
      }
      return {id,file:file.file,title:same?.title??title,text:file.text,savedAt:same?.savedAt??savedAt,source:file.source}
    })()
    if(entry)entry.id=result.id
    return result
  }
  async function dispatch(method:string,a:unknown,b:unknown,c:unknown,allowed:()=>boolean){
    if(method==='open' || method==='drop'){
      let filePath=a
      if(method==='open'){
        const selection=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Markdown',extensions:['md','markdown']}]})
        if(selection.canceled)return null
        filePath=selection.filePaths[0]
      }
      if(!allowed() || typeof filePath!=='string' || !path.isAbsolute(filePath))throw Error()
      return load(filePath)
    }
    if(method==='follow')return follow(context(a),b)
    if(method==='images'){
      const entry=context(a)
      if(b==='web')return pictures(entry.images,undefined,true)
      if(b==='local')return localPictures(entry)
      throw Error()
    }
    const store=library()
    if(method==='list')return store.prepare('SELECT id,file,title,savedAt FROM documents ORDER BY savedAt DESC,rowid DESC').all()
    if(method==='save' || method==='match'){
      if(!validFile(a))throw Error()
      if(method==='save')return save(a,b,c,allowed)
      const existing=store.prepare('SELECT * FROM documents WHERE file=? AND text=? LIMIT 1').get(a.file,a.text)
      return existing?snapshot(existing):null
    }
    if(typeof a!=='string')throw Error()
    if(method==='read')return snapshot(store.prepare('SELECT * FROM documents WHERE id=?').get(a))
    if(method==='remove' && store.prepare('DELETE FROM documents WHERE id=?').run(a).changes)return
    if(method==='remember' && validReading(b)){
      const {index,heading,fraction,edge}=b
      store.prepare('UPDATE documents SET reading=? WHERE id=?').run(JSON.stringify({index,heading,fraction,edge}),a)
      return
    }
    throw Error()
  }
  ipcMain.handle(docRailChannel,async(event,method,a,b,c)=>{
    const allowed=()=>!blocked() && !win.isDestroyed() && !win.webContents.isDestroyed() &&
      event.sender===win.webContents && event.senderFrame===win.webContents.mainFrame && event.senderFrame?.url===url
    try{
      if(!allowed())throw Error()
      const value=await dispatch(method,a,b,c,allowed)
      if(!allowed())throw Error()
      return {ok:true,value}
    }catch{
      return {ok:false,message:method==='open'||method==='drop'
        ?tr('2MB 이하의 비어 있지 않은 UTF-8 Markdown 파일을 선택하세요.')
        :method==='follow'?tr('링크를 열 수 없습니다. 대상 파일이나 저장한 사본을 확인하세요.')
        :tr('문서함 작업을 완료하지 못했습니다. 다시 시도하세요.')}
    }
  })
  return ()=>{ipcMain.removeHandler(docRailChannel);contexts.clear();cached=undefined;db?.close()}
}
