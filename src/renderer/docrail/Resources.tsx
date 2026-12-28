import {memo,useEffect,useState,type RefObject} from 'react'
import {ImageDown,LoaderCircle} from 'lucide-react'
import {webAddress} from '../../shared/docrail'
import {tr} from '../../shared/locale'
import {ActionButton} from '../components/ActionButton'

function embedded(url:string){
  return /^data:image\/(?:png|gif|jpeg|webp|bmp|x-icon|avif|svg\+xml)(?:;charset=[\w-]+)?(?:;base64)?,/i.test(url)
}

function display(node:HTMLElement,url?:string){
  const alt=node.dataset.alt??node.textContent??''
  node.dataset.alt=alt
  const fallback=()=>{
    node.className='dr-image-missing'
    node.textContent=alt?tr('이미지 표시 안 됨')+' · '+alt:tr('이미지 표시 안 됨')
  }
  if(!url || !embedded(url)){fallback();return}
  const image=new Image()
  image.draggable=false
  image.alt=alt
  if(node.dataset.drWidth)image.width=Number(node.dataset.drWidth)
  image.decoding='async'
  image.onerror=()=>{if(node.contains(image))fallback()}
  node.className=''
  node.replaceChildren(image)
  image.src=url
}

type Props={article:RefObject<HTMLElement|null>;images:string[];source?:string}
export const Resources=memo(function Resources({article,images,source}:Props){
  const [state,setState]=useState<'off'|'loading'|'shown'>('off')
  const sites=new Set(images.map(ref=>webAddress(ref)?.host).filter(Boolean))
  useEffect(()=>{
    const root=article.current
    if(!root || !images.length)return
    let live=true
    const local:HTMLElement[]=[]
    root.querySelectorAll<HTMLElement>('[data-dr-image]').forEach(node=>{
      const ref=images[Number(node.dataset.drImage)]
      if(embedded(ref))display(node,ref)
      else if(webAddress(ref)){
        node.className='dr-image-missing'
        node.dataset.alt=node.textContent??''
        if(!node.textContent)node.textContent=tr('외부 이미지')
      }else local.push(node)
    })
    if(local.length){
      const apply=(data:Record<number,string>)=>{
        if(live)for(const node of local)display(node,data[Number(node.dataset.drImage)])
      }
      if(source)void window.docRail!.images(source,'local').then(apply,()=>apply({}))
      else apply({})
    }
    return ()=>{live=false}
  },[article,images,source])
  async function show(){
    if(!source || state==='loading')return
    setState('loading')
    const data:Record<number,string>=await window.docRail!.images(source,'web').catch(()=>({}))
    let missing=false
    article.current?.querySelectorAll<HTMLElement>('[data-dr-image]').forEach(node=>{
      const index=Number(node.dataset.drImage)
      if(!webAddress(images[index]))return
      if(!data[index])missing=true
      display(node,data[index])
    })
    setState(missing?'off':'shown')
  }
  if(!source || !sites.size || state==='shown')return null
  return <div className="dr-remote">
    <span title={Array.from(sites).join(', ')}>{tr('외부 이미지')} · {Array.from(sites).join(', ')}</span>
    <ActionButton size="compact" variant="soft" disabled={state==='loading'} onClick={()=>void show()}>
      {state==='loading'?<LoaderCircle/>:<ImageDown/>}{tr('외부 이미지 보기')}
    </ActionButton>
  </div>
})
