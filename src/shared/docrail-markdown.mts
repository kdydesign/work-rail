import {Marked} from 'marked'
import {parseFragment,type DefaultTreeAdapterTypes} from 'parse5'
import {localReference,webAddress} from './docrail.ts'

function escape(text:string){
  return text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}

// Main and reader derive the same ordered references from the original file.
// Only opaque indices cross the bridge. No untrusted URL becomes a DOM source.
export function renderMarkdown(text:string){
  const links:string[]=[], images:string[]=[]
  const ids=new Map<string,number>()
  function image(href:string,alt:string,width?:string){
    let i=ids.get(href)
    if(i===undefined){i=images.length;ids.set(href,i);images.push(href)}
    const size=width && /^[1-9]\d{0,3}$/.test(width)?' data-dr-width="'+width+'"':''
    return '<span data-dr-image="'+i+'"'+size+'>'+escape(alt)+'</span>'
  }
  function linkStart(href:string){
    if(!href.startsWith('#') && !webAddress(href) && !/\.(md|markdown)$/i.test(localReference(href)??''))return ''
    return '<a data-dr-link="'+(links.push(href)-1)+'">'
  }

  // Read common README wrappers with an inert parser. Rebuild just the text,
  // bookmarks, links and image slots, never the original elements or attributes.
  type Node=DefaultTreeAdapterTypes.ChildNode
  const attr=(node:DefaultTreeAdapterTypes.Element,key:string)=>node.attrs.find(a=>a.name===key)?.value
  function renderNode(node:Node,depth:number,inline:boolean):string{
    if(depth>32)return ''
    if('value' in node)return escape(node.value)
    if(!('tagName' in node))return ''
    const name=node.tagName
    if(name==='img'){
      const src=attr(node,'src')
      if(!src)return ''
      return image(src,attr(node,'alt')??'',attr(node,'width'))
    }
    if(name==='picture'){
      const elements=node.childNodes.filter(child=>'tagName' in child)
      const fallback=elements.find(child=>child.tagName==='img')
      const dark=elements.find(child=>child.tagName==='source' && /prefers-color-scheme:\s*dark/i.test(attr(child,'media')??''))
      const src=dark && attr(dark,'srcset')?.trim().split(/[\s,]/)[0]
      if(!fallback)return ''
      return src?image(src,attr(fallback,'alt')??'',attr(fallback,'width')):renderNode(fallback,depth+1,false)
    }
    if(!/^(a|p|h[1-6]|span|div|strong|b|em|i|br)$/.test(name))return ''
    const id=attr(node,'id') || (name==='a' && attr(node,'name'))
    const mark=id?'<span data-dr-anchor="'+escape(id)+'"></span>':''
    const content=node.childNodes.map(child=>renderNode(child,depth+1,false)).join('')
    if(name==='a'){
      const start=linkStart(attr(node,'href')??'')
      return mark+start+content+(start && !inline?'</a>':'')
    }
    if(name==='br')return '<br>'
    if(inline || name==='div' || name==='span')return mark+content
    const align=attr(node,'align')==='center'?' class="dr-centered"':''
    return mark+'<'+name+align+'>'+content+'</'+name+'>'
  }
  const parser=new Marked({gfm:true,renderer:{
    html({text,block}){
      if(!block && /^<\/a\s*>$/i.test(text))return '</a>'
      if(!/<(?:a|img|picture|h[1-6])\s/i.test(text))return ''
      return parseFragment(text).childNodes.map(node=>renderNode(node,0,!block)).join('')
    },
    image({href,text}){return image(href,text)},
    link({href,tokens}){
      const label=this.parser.parseInline(tokens)
      const start=linkStart(href)
      return start?start+label+'</a>':label
    },
  }})
  return {html:parser.parse(text,{async:false}),links,images}
}
