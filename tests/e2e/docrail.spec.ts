import {writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import type {Page} from 'playwright'
import {test,expect} from './fixture'

test.use({initialTool:'home'})
async function open(page:Page) {
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'DocRail'}).click()
  const main=page.getByRole('main',{name:'DocRail'})
  await expect(main).toBeVisible()
  return main
}
async function drop(page:Page,path:string) {
  const input=await page.evaluateHandle(()=>document.createElement('input'))
  await input.evaluate(node=>{node.type='file';node.hidden=true;document.body.append(node)})
  await input.setInputFiles(path)
  await page.locator('.docrail').evaluate((element,field)=>{
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(field.files![0])
    element.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer}))
    field.remove()
  },input)
}
test('previews isolated diagrams, switches views in place and reads the saved copy after restart',async({desktop})=>{
  const file=join(desktop.profile,'flow.md')
  const source='# 배포 승인 설계\n\n변경을 검토합니다.\n\n## 흐름\n\n~~~mermaid\nflowchart LR\nA[검증] --> B[배포]\n~~~\n\n'+
    Array.from({length:10},(_,n)=>'## 확인 '+n+'\n\n배포 전 확인 사항입니다.\n\n').join('')
  await writeFile(file,source)
  const main=await open(desktop.page)
  await drop(desktop.page,file)
  await expect(main.getByText('미리보기',{exact:true})).toBeVisible()
  const frame=main.frameLocator('iframe')
  await expect(frame.locator('main svg')).toBeVisible({timeout:12000})
  expect(await frame.locator('body').evaluate(()=>typeof window.docRail)).toBe('undefined')
  await main.getByRole('button',{name:'코드 보기'}).click()
  await expect(main.locator('pre')).toContainText('flowchart LR')
  await main.getByRole('button',{name:'문서함 접기'}).click()
  await expect(main.locator('.dr-library')).toBeHidden()
  await main.getByRole('button',{name:'문서함 펼치기'}).click()
  await expect(main.locator('pre')).toBeVisible()
  await main.locator('.dr-ticks').hover()
  await main.getByRole('button',{name:'확인 6',exact:true}).click()
  await expect(main.locator('.dr-foot span')).toHaveText('확인 6')
  await desktop.page.keyboard.press('ControlOrMeta+s')
  await expect(main.getByText('저장됨',{exact:true})).toBeVisible()
  await desktop.page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'Home'}).click()
  await rm(file)
  await desktop.restart()
  const reader=await open(desktop.page)
  await reader.locator('.dr-select').click()
  await expect(reader.locator('h1')).toHaveText('배포 승인 설계')
  await expect(reader.locator('.dr-foot span')).toHaveText('확인 6')
  await reader.locator('.dr-entry').hover()
  await reader.getByRole('button',{name:'배포 승인 설계 삭제'}).click()
  await desktop.page.getByRole('alertdialog').getByRole('button',{name:'삭제',exact:true}).click()
  await expect(reader.locator('article')).toHaveCount(0)
})

test('handles duplicate files, full text search, replacement and a separate copy',async({desktop})=>{
  const file=join(desktop.profile,'review.markdown')
  const {page}=desktop
  const main=await open(page)
  async function save(text:string){
    await writeFile(file,text)
    await drop(page,file)
    await main.getByRole('button',{name:'저장',exact:true}).click()
  }
  await save('# 원본\n\n본문 검색 테스트')
  await expect(main.locator('.dr-select')).toHaveCount(1)
  await save('# 원본\n\n본문 검색 테스트')
  await expect(main.getByText('저장됨')).toBeVisible()
  await expect(main.locator('.dr-select')).toHaveCount(1)
  await save('# 수정본\n\n본문 검색 테스트')
  await page.getByRole('button',{name:'기존 문서 갱신'}).click()
  await expect(main.locator('.dr-select')).toHaveCount(1)
  await expect(main.locator('.dr-select')).toContainText('수정본')
  await save('# 새 사본\n\n테스트 테스트')
  await page.getByRole('button',{name:'새 문서로 저장'}).click()
  await expect(main.locator('.dr-select')).toHaveCount(2)
  await page.keyboard.press('ControlOrMeta+f')
  await main.getByRole('searchbox',{name:'본문에서 찾기'}).fill('테스트')
  await expect(main.locator('.dr-find small')).toHaveText('1 / 2')
  await main.getByRole('button',{name:'다음 검색 결과'}).click()
  await expect(main.locator('.dr-find small')).toHaveText('2 / 2')
})

test('keeps previews temporary and falls back to readable text for an invalid diagram or file',async({desktop})=>{
  const main=await open(desktop.page)
  const file=join(desktop.profile,'preview.md')
  await writeFile(file,'# 미리 보기 문서\n\n~~~mermaid\ninvalid-diagram\n~~~\n\n다음 문단')
  await drop(desktop.page,file)
  await expect(main.locator('pre')).toContainText('invalid-diagram',{timeout:12000})
  await expect(main.locator('article')).toContainText('다음 문단')
  await writeFile(file,Buffer.from([0xff,0xff,0xff]))
  await drop(desktop.page,file)
  await expect(main.getByRole('alert')).toContainText('UTF-8')
  await expect(main.locator('h1')).toHaveText('미리 보기 문서')
  await desktop.restart()
  await expect((await open(desktop.page)).getByText('저장한 문서가 없습니다.')).toBeVisible()
})
