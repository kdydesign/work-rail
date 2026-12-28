import {mkdtemp,mkdir,realpath,rm,symlink,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {afterEach,beforeEach,expect,it} from 'vitest'
import {pictures,resolveTarget,type Location} from '../../src/main/docrail-assets'
import {webAddress} from '../../src/shared/docrail'

let base:string
let page:Location
beforeEach(async()=>{
  base=await realpath(await mkdtemp(join(tmpdir(),'docrail-links-')))
  const root=join(base,'book')
  await mkdir(join(root,'chapters'),{recursive:true})
  page={root,filePath:join(root,'chapters','one.md')}
})
afterEach(async()=>rm(base,{recursive:true,force:true}))

it('resolves Unicode, spaces and fragments inside the opened folder only',async()=>{
  const chapter=join(page.root,'다음 장.md')
  const outside=join(base,'elsewhere.md')
  await writeFile(chapter,'# 다음')
  await writeFile(outside,'# 밖')
  const md=/\.md$/i
  const next=await resolveTarget(page,'../'+encodeURIComponent('다음 장.md')+'#section',md)
  expect(next.normalize()).toBe(chapter.normalize())
  for(const ref of ['../../elsewhere.md','..%2F..%2Felsewhere.md','..\\..\\elsewhere.md',outside,'//server/any.md','file:///elsewhere.md','%00.md']){
    await expect(resolveTarget(page,ref,md)).rejects.toThrow()
  }
  expect(webAddress('javascript:alert(1)')).toBeUndefined()
  expect(webAddress('https://id:password@example.test/')).toBeUndefined()
})

it('does not follow a directory link outside the book',async()=>{
  const other=join(base,'other')
  await mkdir(other)
  await writeFile(join(other,'extra.md'),'# extra')
  await symlink(other,join(page.root,'linked'),process.platform==='win32'?'junction':'dir')
  await expect(resolveTarget(page,'../linked/extra.md',/\.md$/i)).rejects.toThrow()
})

it('only decodes supported local images, skipping errors, disguises and unrelated files',async()=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>'
  await writeFile(join(page.root,'figure.svg'),svg)
  await writeFile(join(page.root,'wrong.png'),'plain text')
  await writeFile(join(base,'outside.svg'),svg)
  const results=await pictures(['../gone.jpg','../wrong.png','../../outside.svg','../figure.svg'],page)
  expect(results).toEqual({3:'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')})
})
