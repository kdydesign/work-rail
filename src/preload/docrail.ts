import {contextBridge,ipcRenderer,webUtils} from 'electron'
import {docRailChannel, type DocRailApi} from '../shared/docrail'

async function invoke(method: keyof DocRailApi, ...args:unknown[]) {
  const reply = await ipcRenderer.invoke(docRailChannel,method,...args)
  if (!reply.ok) throw new Error(reply.message)
  return reply.value
}
contextBridge.exposeInMainWorld('docRail',{
  list:()=>invoke('list'), open:()=>invoke('open'),
  drop:file=>invoke('drop',webUtils.getPathForFile(file)),
  read:id=>invoke('read',id), remove:id=>invoke('remove',id),
  match:file=>invoke('match',file),
  save:(file,title,replace)=>invoke('save',file,title,replace),
  remember:(id,position)=>invoke('remember',id,position),
} satisfies DocRailApi)
