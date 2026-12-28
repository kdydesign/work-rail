export const docRailChannel = 'docrail:library'
export const markdownLimit = 2 * 1024 * 1024
export interface MarkdownFile { file: string; text: string; source?:string }
export interface Reading { index: number; heading: string; fraction: number; edge?: 'top'|'end' }
export interface Summary { id:string; file:string; title:string; savedAt:number }
export type Snapshot = Summary & MarkdownFile & {reading?: Reading}
export interface DocRailApi {
  open():Promise<MarkdownFile|null>
  drop(file:File):Promise<MarkdownFile>
  follow(source:string, link:number):Promise<MarkdownFile|Snapshot|null>
  images(source:string, kind:'local'|'web'):Promise<Record<number,string>>
  list():Promise<Summary[]>
  read(id:string):Promise<Snapshot>
  match(file:MarkdownFile):Promise<Snapshot|null>
  save(file:MarkdownFile, title:string, replace?:string):Promise<Snapshot>
  remember(id:string, position:Reading):Promise<void>
  remove(id:string):Promise<void>
}

export type DocumentReferences = {links:string[]; images:string[]}

export function webAddress(target:string) {
  if(!/^https?:\/\//i.test(target) || /[\s\\\u0000-\u001f]/.test(target))return
  try {
    const url=new URL(target)
    if(!url.username && !url.password)return url
  } catch { /* Invalid links remain plain text. */ }
}

export function localReference(target:string) {
  try {
    const file=decodeURIComponent(target.split(/[?#]/,1)[0]).replaceAll('\\','/')
    if(file && !file.startsWith('/') && !/[:\u0000-\u001f]/.test(file))return file
  } catch { /* Malformed percent encoding. */ }
}

export function fragmentOf(target:string){
  const hash=target.indexOf('#')
  return hash<0?'':target.slice(hash+1)
}
