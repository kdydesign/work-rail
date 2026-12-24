export const docRailChannel = 'docrail:library'
export const markdownLimit = 2 * 1024 * 1024
export interface MarkdownFile { file: string; text: string }
export interface Reading { index: number; heading: string; fraction: number; edge?: 'top'|'end' }
export interface Summary { id:string; file:string; title:string; savedAt:number }
export type Snapshot = Summary & MarkdownFile & {reading?: Reading}
export interface DocRailApi {
  open():Promise<MarkdownFile|null>
  drop(file:File):Promise<MarkdownFile>
  list():Promise<Summary[]>
  read(id:string):Promise<Snapshot>
  match(file:MarkdownFile):Promise<Snapshot|null>
  save(file:MarkdownFile, title:string, replace?:string):Promise<Snapshot>
  remember(id:string, position:Reading):Promise<void>
  remove(id:string):Promise<void>
}
