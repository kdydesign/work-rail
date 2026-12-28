import {afterEach, expect, it, vi} from 'vitest'
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react'
import DocRail from '../../src/renderer/docrail/DocRail'
import {parseDocument} from '../../src/renderer/docrail/markdown'
import {CodeBlock} from '../../src/renderer/docrail/CodeBlock'

afterEach(()=>vi.unstubAllGlobals())

it('normalizes headings without executing HTML or fetching linked images',()=>{
  const {html,title} = parseDocument('demo.md','# Title\n\n## Repeat\n\n## Repeat\n\n~~~ts\n# ignored\n~~~\n\n<img src="https://example.test" onerror="bad()">\n\n![diagram](https://example.test/logo.png)')
  const root=document.createElement('article')
  root.innerHTML=html
  expect(title).toBe('Title')
  expect(root.querySelectorAll('h1,h2')).toHaveLength(3)
  expect(root.querySelector('img,script,iframe,[onerror]')).toBeNull()
  expect(root.textContent).toContain('diagram')
})

it('opens without saving, switches layout in place, and saves a snapshot explicitly',async()=>{
  const file = {file:'test.md',text:'# 테스트 문서\n\n## 상세\n\n한 줄'}
  const save=vi.fn(async()=>({id:'x',title:'테스트 문서',...file,savedAt:Date.now()}))
  vi.stubGlobal('docRail',{list:async()=>[], open:async()=>file, save, remember:vi.fn(async()=>{})})
  const view=render(<DocRail active/>)
  fireEvent.click(screen.getByRole('button',{name:'파일 열기'}))
  const heading=await screen.findByRole('heading',{name:'테스트 문서'})
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'문서함 접기'}))
  expect(screen.queryByRole('searchbox')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'문서함 펼치기'}))
  expect(view.container.querySelector('article h1')).toBe(heading)
  expect(view.container.querySelectorAll('.dr-ticks i')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button',{name:'저장'}))
  await waitFor(()=>expect(save).toHaveBeenCalledOnce())
  expect(await screen.findByText('저장됨')).toBeVisible()
})

it('unloads distant diagram frames and remembers the chosen code view',()=>{
  let intersect!:(inside:boolean)=>void
  vi.stubGlobal('IntersectionObserver',class {
    constructor(notify:IntersectionObserverCallback){
      intersect=inside=>notify([{isIntersecting:inside} as IntersectionObserverEntry],this as unknown as IntersectionObserver)
    }
    observe(){}
    disconnect(){}
  })
  const view=render(<CodeBlock source="graph LR; A-->B" language="mermaid"/>)
  act(()=>intersect(true))
  expect(view.container.querySelector('iframe')).toBeTruthy()
  act(()=>intersect(false))
  expect(view.container.querySelector('iframe')).toBeNull()
  act(()=>intersect(true))
  fireEvent.click(screen.getByRole('button',{name:'코드 보기'}))
  act(()=>intersect(false));act(()=>intersect(true))
  expect(view.container.querySelector('pre')).toHaveTextContent('graph LR')
  expect(view.container.querySelector('iframe')).toBeNull()
})

it('zooms the active document with Ctrl+wheel using the same limits as the toolbar',async()=>{
  vi.stubGlobal('docRail',{list:async()=>[],open:async()=>({file:'zoom.md',text:'# 읽기'})})
  const view=render(<DocRail active/>)
  fireEvent.click(screen.getByRole('button',{name:'파일 열기'}))
  const text=await screen.findByRole('heading',{name:'읽기'})
  const wheel=(deltaY:number,ctrlKey=true)=>fireEvent.wheel(text,{deltaY,ctrlKey,cancelable:true})
  expect(wheel(-100,false)).toBe(true)
  expect(screen.getByText('100%')).toBeVisible()
  expect(wheel(-100)).toBe(false)
  expect(screen.getByText('110%')).toBeVisible()
  expect(view.container.querySelector('article')).toHaveStyle({fontSize:'17.6px'})
  for(let n=0;n<10;n++)wheel(-100)
  expect(screen.getByRole('button',{name:'글자 크게'})).toBeDisabled()
  expect(screen.getByText('180%')).toBeVisible()
  for(let n=0;n<12;n++)wheel(100)
  expect(screen.getByText('80%')).toBeVisible()
  fireEvent.click(screen.getByText('80%'))
  expect(screen.getByText('100%')).toBeVisible()
  view.rerender(<DocRail active={false}/>)
  expect(wheel(100)).toBe(true)
})

it('colors JSON and code tokens without changing copy text or treating code as HTML',async()=>{
  const source='{"name":"<img src=x>","count":12,"enabled":true}'
  const writeText=vi.fn(async(_:string)=>{})
  vi.stubGlobal('navigator',{clipboard:{writeText}})
  const view=render(<CodeBlock language="json" source={source}/>)
  const code=view.container.querySelector('code')!
  expect(code.textContent).toBe(source)
  expect(code.querySelector('img')).toBeNull()
  const tokens=()=>Array.from(code.querySelectorAll('span'),node=>node.textContent)
  expect(tokens()).toEqual(expect.arrayContaining(['"name"','"<img src=x>"','12','true']))
  fireEvent.click(screen.getByRole('button',{name:'코드 복사'}))
  await waitFor(()=>expect(writeText).toHaveBeenCalledWith(source))
  view.rerender(<CodeBlock language="" source={source}/>)
  expect(tokens()).toContain('"count"')
  view.rerender(<CodeBlock language="ts" source={'const word = "한글" // comment'}/>)
  expect(tokens()).toEqual(expect.arrayContaining(['const','"한글"','// comment']))
})

it('keeps safe Markdown links, repeated Unicode headings and inert image placeholders',()=>{
  const doc=parseDocument('demo.md','# Demo\n\n[절](#상세-설명-1) [문서][next] [웹](https://example.test) [위험](javascript:alert) [파일](file:///root.txt)\n\n[next]: guide.md#part\n\n## 상세 설명\n\n## 상세 설명\n\n![그림](images/p.png)')
  const root=document.createElement('article')
  root.innerHTML=doc.html
  expect(Array.from(root.querySelectorAll('a'),a=>a.textContent)).toEqual(['절','문서','웹'])
  expect(root.querySelector('img,script,[src],[onerror]')).toBeNull()
  expect(root.textContent).toContain('그림')
})

it('shows a web image only after opting in and resets permission for a different preview',async()=>{
  const open=vi.fn().mockResolvedValueOnce({file:'a.md',text:'# A\n\n![A](https://example.test/a.png)',source:'a'})
    .mockResolvedValueOnce({file:'b.md',text:'# B\n\n![B](https://example.test/b.png)',source:'b'})
  const images=vi.fn(async()=>({0:'data:image/png;base64,iVBORw0KGgo='}))
  vi.stubGlobal('docRail',{list:async()=>[],open,images})
  render(<DocRail active/>)
  fireEvent.click(screen.getByRole('button',{name:'파일 열기'}))
  await screen.findByRole('heading',{name:'A'})
  expect(images).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'외부 이미지 보기'}))
  await screen.findByRole('img',{name:'A'})
  expect(images).toHaveBeenCalledWith('a','web')
  fireEvent.click(screen.getByRole('button',{name:'파일 열기'}))
  await screen.findByRole('heading',{name:'B'})
  expect(screen.queryByRole('img',{name:'B'})).toBeNull()
  expect(screen.getByRole('button',{name:'외부 이미지 보기'})).toBeVisible()
  expect(images).toHaveBeenCalledTimes(1)
})

it('recognizes README pictures and linked badges without passing HTML through',()=>{
  const doc=parseDocument('README.md','<p><picture><source media="(prefers-color-scheme: dark)" srcset="dark.svg"><img alt="Logo" src="light.svg" width="460" onerror="bad()"></picture></p>\n\n<p><a href="guide.md"><img src="badge.svg" alt="Guide"></a><script>alert(1)</script></p>\n\n<a id="usage"></a>')
  const root=document.createElement('article')
  root.innerHTML=doc.html
  expect(doc.references.images).toEqual(['dark.svg','badge.svg'])
  expect(doc.references.links).toEqual(['guide.md'])
  expect(root.querySelector('a')?.textContent).toBe('Guide')
  expect(root.querySelector('img,script,[onerror],[src],[srcset]')).toBeNull()
  expect(root.textContent).not.toContain('alert(1)')
})
