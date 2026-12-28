import {constants} from 'node:fs'
import {open,realpath,stat} from 'node:fs/promises'
import path from 'node:path'
import {localReference,webAddress} from '../shared/docrail'

const maxImageBytes=8*1024*1024
const maxBatchBytes=24*1024*1024
export type Location={filePath:string;root:string}
export type Pictures=Record<number,string>

export async function readLimited(filePath:string,limit:number) {
  if(!(await stat(filePath)).isFile())throw Error()
  const handle=await open(filePath,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW)
  try{
    const info=await handle.stat()
    if(!info.isFile() || !info.size || info.size>limit)throw Error()
    const bytes=Buffer.alloc(info.size)
    let offset=0
    while(offset<bytes.length){
      const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset)
      if(!bytesRead)throw Error()
      offset+=bytesRead
    }
    return bytes
  }finally{await handle.close()}
}

function inside(root:string,target:string) {
  const rel=path.relative(root,target)
  return rel && !path.isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+path.sep)
}

export function relativeTarget(location:Location,target:string) {
  const relative=localReference(target)
  if(!relative)return
  const file=path.resolve(path.dirname(location.filePath),relative)
  if(inside(location.root,file))return file
}

export async function resolveTarget(location:Location,target:string,allowed:RegExp){
  const file=relativeTarget(location,target)
  if(!file || !allowed.test(file))throw Error()
  const resolved=await realpath(file)
  if(!inside(location.root,resolved) || !allowed.test(resolved))throw Error()
  return resolved
}

function mime(bytes:Buffer) {
  if(bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'png'
  if(bytes[0]===255 && bytes[1]===216 && bytes[2]===255)return 'jpeg'
  if(/^GIF8[79]a/.test(bytes.toString('latin1',0,6)))return 'gif'
  if(bytes.toString('latin1',0,4)==='RIFF' && bytes.toString('latin1',8,12)==='WEBP')return 'webp'
  if(/^ftypavi[fs]/.test(bytes.toString('latin1',4,12)))return 'avif'
  if(bytes.toString('latin1',0,2)==='BM')return 'bmp'
  if(bytes.toString('hex',0,4)==='00000100')return 'x-icon'
  // SVGs may only be decoded as a static image, never inserted into the page.
  if(/^\s*(?:<\?xml[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(bytes.toString('utf8',0,2048)))return 'svg+xml'
}

async function remoteImage(url:URL,limit:number,signal:AbortSignal) {
  const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
  const stream=response.body
  if(!response.ok || !stream || Number(response.headers.get('content-length'))>limit){
    await stream?.cancel()
    throw Error()
  }
  const parts:Uint8Array[]=[]
  let size=0
  for await(const part of stream){
    size+=part.length
    if(size>limit)throw Error()
    parts.push(part)
  }
  return Buffer.concat(parts,size)
}

// A broken file should not prevent the rest of the document from opening.
export async function pictures(refs:string[],location?:Location,web=false):Promise<Pictures>{
  const result:Pictures={}
  let remaining=maxBatchBytes
  const deadline=web?AbortSignal.timeout(15000):undefined
  let count=0
  for(const [index,ref] of refs.entries()){
    const url=webAddress(ref)
    if(!!url!==web || /^data:/i.test(ref))continue
    if(!remaining || deadline?.aborted || ++count>(web?32:128))break
    try{
      const limit=Math.min(remaining,maxImageBytes)
      const bytes=url?await remoteImage(url,limit,deadline!)
        :await readLimited(await resolveTarget(location!,ref,/\.(png|jpe?g|gif|webp|bmp|ico|avif|svg)$/i),limit)
      remaining-=bytes.length
      const format=mime(bytes)
      if(format)result[index]='data:image/'+format+';base64,'+bytes.toString('base64')
    }catch{ /* The reader retains the alt text. */ }
  }
  return result
}
