function slug(title:string){
  return title.normalize('NFC').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu,'').replace(/\s/g,'-')
}

export function documentAnchors(root:HTMLElement,headings:HTMLElement[]){
  const anchors=new Map<string,HTMLElement>()
  const counts=new Map<string,number>()
  for(const node of headings){
    const base=slug(node.textContent)
    let n=counts.get(base)??0
    let key=base
    while(anchors.has(key))key=base+'-'+(++n)
    counts.set(base,n)
    anchors.set(key,node)
  }
  for(const mark of root.querySelectorAll<HTMLElement>('[data-dr-anchor]')){
    anchors.set(mark.dataset.drAnchor!.normalize('NFC'),mark)
  }
  return (fragment:string)=>{
    if(!fragment)return root
    try{
      const name=decodeURIComponent(fragment).normalize('NFC')
      return anchors.get(name)??anchors.get(slug(name))??anchors.get(name.replace(/^user-content-/,''))??
        (name==='top'?root:undefined)
    }catch{return undefined}
  }
}

// Syntax highlighting splits one code line into many text nodes. Search the
// visible run as a whole and place the Range endpoints back in the spans.
export function findRanges(root:HTMLElement,query:string){
  const matches:Range[]=[]
  const pattern=new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'giu')
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  let node:Node|null
  let code:Element|null=null
  let run:Node[]=[]
  function scan(){
    if(!run.length)return
    const text=run.map(n=>n.textContent).join('')
    let i=0,base=0
    function locate(offset:number){
      while(i<run.length-1 && base+run[i].textContent!.length<offset){
        base+=run[i++].textContent!.length
      }
      return [run[i],offset-base] as const
    }
    for(const m of text.matchAll(pattern)){
      const range=new Range()
      range.setStart(...locate(m.index))
      range.setEnd(...locate(m.index+m[0].length))
      matches.push(range)
      if(matches.length>=5000)break
    }
    run=[]
  }
  while((node=walker.nextNode())){
    if(node.parentElement?.closest('button,.dr-block-head'))continue
    const parent=node.parentElement?.closest('pre code')??null
    if(!parent || parent!==code)scan()
    if(matches.length>=5000)return matches
    code=parent
    run.push(node)
  }
  scan()
  return matches
}
