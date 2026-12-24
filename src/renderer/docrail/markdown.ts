import DOMPurify from 'dompurify'
import {Marked} from 'marked'
import {tr} from '../../shared/locale'

// Strip raw HTML and resource URLs before the browser parses any markup.
const markdown = new Marked({gfm:true, renderer:{
  html:()=>'',
  image({text}) {
    const label = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return '<em>[' + tr('이미지 표시 안 됨') + (label ? ' · '+label : '') + ']</em>'
  },
  link({tokens}) { return this.parser.parseInline(tokens) },
}})
export function parseDocument(file:string, source:string) {
  const output = markdown.parse(source,{async:false})
  const fragment = DOMPurify.sanitize(output,{
    ALLOWED_TAGS:['p','br','hr','strong','em','del','h1','h2','h3','h4','h5','h6','pre','code','blockquote','ul','ol','li','table','thead','tbody','tr','td','th','input'],
    ALLOWED_ATTR:['class','align','start','type','checked','disabled'], ALLOW_DATA_ATTR:false, RETURN_DOM_FRAGMENT:true,
  })
  if (!fragment) throw Error(tr('문서함을 열 수 없습니다.'))
  for (const input of fragment.querySelectorAll('input')) {
    input.replaceWith(document.createTextNode(input.checked ? '☑ ' : '☐ '))
  }
  const title = fragment.querySelector('h1')?.textContent.trim() || file.replace(/\.(md|markdown)$/i,'') || file
  const root = document.createElement('div')
  root.append(fragment)
  return {html:root.innerHTML, title:title.slice(0,1024)}
}
