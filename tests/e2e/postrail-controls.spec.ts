import {expect,test} from './fixture'

test.use({initialTool:'home'})

test('creates a PUT request and edits its body using the saved method',async({desktop:{page}})=>{
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  await page.getByRole('button',{name:'추가 메뉴',exact:true}).click()
  await page.getByRole('menuitem',{name:'요청 추가',exact:true}).click()
  const form=page.getByRole('dialog',{name:'요청 추가'})
  await form.getByLabel('요청 이름').fill('항목 수정')
  await form.getByLabel('URL',{exact:true}).fill('https://example.test/items/1')
  await form.getByRole('combobox',{name:'HTTP 메서드'}).click()
  const last=form.getByRole('option',{name:'DELETE',exact:true})
  await expect(last).toBeVisible()
  await page.screenshot({path:test.info().outputPath('method-options.png')})
  expect(await last.evaluate(el=>{
    const bounds=el.getBoundingClientRect()
    return [bounds.top+2,bounds.bottom-2].every(y=>el.contains(document.elementFromPoint(bounds.left+20,y)))
  })).toBe(true)
  await page.getByRole('option',{name:'PUT',exact:true}).click()
  await form.getByRole('button',{name:'저장',exact:true}).click()
  await expect(form).toBeHidden()
  await expect(page.getByRole('combobox',{name:'HTTP 메서드'})).toContainText('PUT')
  await expect(page.getByText('반복 보내기',{exact:true})).toHaveCount(0)
  await page.getByLabel('본문 방식').click()
  await page.getByRole('option',{name:'raw'}).click()
  await page.getByLabel('raw 요청 본문').fill('updated')
  await page.getByLabel('raw 요청 본문').press('Control+s')
  await expect.poll(()=>page.evaluate(async()=>(await window.postRail!.read()).requests[0])).toMatchObject({
    method:'PUT', bodyMode:'raw', rawBody:'updated',
  })
})

test('keeps request controls compact and displays the send diagnostic above the editor',async({desktop:{page}})=>{
  await page.evaluate(async()=>{
    const api=window.postRail!
    await api.mutate({type:'env.save',environment:{id:'',name:'로컬',variables:{},apiOrigin:'',loginUrl:'',
      loginHeaders:{},loginBody:'',tokenPath:'',tokenHeader:'',tokenPrefix:''}})
    await api.mutate({type:'request.save',request:{id:'',name:'레이아웃 확인',groupId:null,method:'GET',
      url:'https://example.test',headers:{},body:'',useAuth:false,timeoutMs:null,favorite:false,nextIndex:'1'}})
  })
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  const row=page.locator('.pr-request-row').filter({hasText:'레이아웃 확인'})
  await expect(row).toBeVisible()
  expect((await row.boundingBox())!.height).toBeLessThanOrEqual(26)

  for (const name of ['실행 환경 선택','HTTP 메서드']) {
    const trigger=page.getByRole('combobox',{name})
    expect((await trigger.boundingBox())!.height).toBe(32)
    const methodColor=name==='HTTP 메서드' ? await trigger.getByText('GET',{exact:true}).evaluate(el=>getComputedStyle(el).color) : undefined
    await trigger.press('ArrowDown')
    const menu=page.getByRole('listbox',{name})
    await expect(menu).toBeVisible()
    expect((await menu.getByRole('option').first().boundingBox())!.height).toBe(30)
    if (methodColor) {
      const option=menu.getByRole('option',{name:'GET',exact:true}).getByText('GET',{exact:true})
      expect(await option.evaluate(el=>getComputedStyle(el).color)).toBe(methodColor)
    }
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
  }

  await page.getByLabel('요청 URL').fill('invalid-url')
  await page.getByRole('button',{name:'보내기',exact:true}).click()
  const diagnostic=page.getByRole('button',{name:'전송 오류 · console 열기'})
  await diagnostic.focus()
  const tooltip=page.locator('.pr-send-tooltip')
  await expect(tooltip).toBeVisible()
  for (const size of [{width:960,height:640},{width:790,height:490}]) {
    await page.setViewportSize(size)
    await expect.poll(()=>tooltip.evaluate(el=>{
      const rect=el.getBoundingClientRect()
      const atCenter=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
      return rect.top>=0 && rect.left>=0 && rect.bottom<=innerHeight && rect.right<=innerWidth && el.contains(atCenter)
    })).toBe(true)
  }
  await diagnostic.press('Escape')
  await expect(tooltip).toBeHidden()
  await diagnostic.hover()
  await expect(tooltip).toBeVisible()
  await diagnostic.click()
  await expect(page.getByLabel('console 로그')).toBeVisible()
})


test('keeps environment actions fixed while scrolling a long login form in a small window',async({desktop:{page}})=>{
  await page.evaluate(async()=>{
    const entries=Object.fromEntries(Array.from({length:18},(_,i)=>['Field-'+i,'value']))
    await window.postRail!.mutate({type:'env.save',environment:{id:'',name:'QA',variables:{},apiOrigin:'',
      loginUrl:'https://qa.test/login',loginHeaders:entries,loginBody:JSON.stringify(entries),tokenPath:'token',
      tokenHeader:'Authorization',tokenPrefix:'Bearer '}})
  })
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  await page.setViewportSize({width:700,height:410})
  await page.getByRole('button',{name:'환경 관리',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'환경 관리'})
  await dialog.getByRole('tab',{name:'로그인 설정'}).click()
  const body=dialog.getByRole('tabpanel',{name:'로그인 설정'})
  const title=dialog.getByRole('heading',{name:'환경 관리'})
  const save=dialog.getByRole('button',{name:'저장',exact:true})
  const initialTitle=await title.boundingBox()
  const initialSave=await save.boundingBox()
  await dialog.getByText('고급 헤더 설정').click()
  const prefix=dialog.getByLabel('토큰 접두어',{exact:true})
  await prefix.scrollIntoViewIfNeeded()
  await expect(prefix).toBeInViewport()
  const input=await prefix.boundingBox()
  expect(input!.y+input!.height).toBeLessThanOrEqual(initialSave!.y)
  expect(await body.evaluate(el=>el.scrollTop)).toBeGreaterThan(0)
  expect(await title.boundingBox()).toEqual(initialTitle)
  expect(await save.boundingBox()).toEqual(initialSave)
  await save.click()
  await expect(dialog).toBeHidden()
})

test('shows the value of the hovered reference and completes URLs inside the environment dialog',async({desktop:{page}})=>{
  await page.evaluate(async()=>{
    const api=window.postRail!
    await api.mutate({type:'env.save',environment:{id:'',name:'검증',variables:{BASE_URL:'https://example.test',password:'test-only',sample:'demo'},
      apiOrigin:'',loginUrl:'',loginHeaders:{},loginBody:'{}',tokenPath:'',tokenHeader:'',tokenPrefix:''}})
    await api.mutate({type:'request.save',request:{id:'',name:'변수',method:'POST',groupId:null,
      url:'${BASE_URL}/${sample}',body:'{"name":"QA_${sample}","password":"${password}"}',headers:{},useAuth:false,timeoutMs:null,
      nextIndex:'1',repeatVariables:[{name:'index',next:'1'},{name:'sample',next:'10'}],favorite:false}})
  })
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  for (const [field,key,tip] of [['요청 URL','sample','환경 변수 · demo'],['JSON 요청 본문','sample','요청 반복 변수 · 다음 값 10'],
    ['JSON 요청 본문','password','환경 변수 · ••••••••']]) {
    const input=page.getByLabel(field,{exact:true})
    const reference=input.locator('..').locator('[data-variable="'+key+'"]')
    const box=await reference.boundingBox()
    expect(box).toBeTruthy()
    await page.mouse.move(box!.x+box!.width/2,box!.y+box!.height/2)
    await expect(page.getByRole('tooltip')).toHaveText(tip)
    await page.mouse.click(box!.x+box!.width/2,box!.y+box!.height/2)
    await expect(input).toBeFocused()
  }
  await page.getByRole('button',{name:'환경 관리',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'환경 관리'})
  const password=dialog.getByLabel('변수 값',{exact:true}).nth(1)
  await expect(password).toHaveAttribute('type','password')
  await expect(password).toHaveValue('')
  await dialog.getByRole('button',{name:/password.*10초/}).click()
  await expect(password).toHaveValue('test-only')
  await dialog.getByRole('button',{name:/password.*숨기기/}).click()
  await expect(password).toHaveValue('')
  await dialog.getByRole('button',{name:'변수 추가'}).click()
  await dialog.getByLabel('변수 이름',{exact:true}).last().fill('DRAFT_USER')
  await dialog.getByLabel('변수 값',{exact:true}).last().fill('qa')
  await dialog.getByRole('tab',{name:'로그인 설정'}).click()
  const loginUrl=dialog.getByLabel('로그인 URL',{exact:true})
  await loginUrl.fill('/login?q=1')
  await loginUrl.press('Home')
  await loginUrl.pressSequentially('${BA')
  await dialog.getByRole('option',{name:'BASE_URL'}).click()
  await expect(loginUrl).toHaveValue('${BASE_URL}/login?q=1')
  await expect(loginUrl).toBeFocused()
  await page.setViewportSize({width:660,height:430})
  const bodyValue=dialog.getByLabel('로그인 본문 1행 값')
  await bodyValue.fill('/account')
  await bodyValue.press('Home')
  await bodyValue.pressSequentially('${dra')
  await dialog.getByRole('option',{name:'DRAFT_USER'}).click()
  await expect(bodyValue).toHaveValue('${DRAFT_USER}/account')
  await expect(bodyValue).toBeFocused()
})

test('keeps the environment manager open on backdrop clicks and centers the discard prompt', async ({desktop:{page}}) => {
  await page.getByRole('navigation', {name:'WorkRail 도구'}).getByRole('button', {name:'PostRail', exact:true}).click()
  const launcher = page.getByRole('button', {name:'환경 관리', exact:true})
  await launcher.click()
  const editor = page.getByRole('dialog', {name:'환경 관리', exact:true})
  await expect(editor).toBeVisible()
  await page.setViewportSize({width:1080,height:740})
  await expect(editor).toHaveCSS('width','840px')
  await expect(editor.locator('.pr-environment-list')).toHaveCSS('width','220px')
  await page.mouse.click(2, 2)
  await expect(editor).toBeVisible()

  await editor.getByLabel('환경 이름').fill('배송 연동 사전 검증 및 부하 테스트')
  const longName=editor.locator('.pr-environment-name').filter({hasText:'배송 연동 사전 검증 및 부하 테스트'})
  await expect(longName).toBeVisible()
  expect(await longName.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1)).toBe(true)
  await page.screenshot({path:test.info().outputPath('environment-width.png')})
  await editor.getByLabel('환경 이름').fill('QA draft')
  await page.mouse.click(2, 2)
  await expect(editor.getByLabel('환경 이름')).toHaveValue('QA draft')
  await editor.getByRole('button', {name:'닫기', exact:true}).click()
  const prompt = page.getByRole('dialog', {name:'변경 사항 폐기'})
  await expect(prompt.getByRole('button', {name:'계속 편집'})).toBeFocused()
  await page.screenshot({path:test.info().outputPath('environment-discard.png')})
  for (const size of [{width:1000,height:700},{width:600,height:480}]) {
    await page.setViewportSize(size)
    await expect.poll(()=>prompt.evaluate(el=>{
      const buttons=el.querySelectorAll('.editor-actions button')
      const edit=buttons[0].getBoundingClientRect()
      const discard=buttons[1].getBoundingClientRect()
      return edit.right <= discard.left && el.getBoundingClientRect().right-discard.right < 30
    })).toBe(true)
    await expect.poll(() => prompt.evaluate(el => {
      const {left, right, top, bottom} = el.getBoundingClientRect()
      return Math.max(Math.abs(left + right - innerWidth), Math.abs(top + bottom - innerHeight))
    })).toBeLessThanOrEqual(2)
  }
  await page.mouse.click(2, 2)
  await expect(prompt).toBeVisible()
  await prompt.getByRole('button', {name:'계속 편집'}).click()
  await expect(editor.getByLabel('환경 이름')).toHaveValue('QA draft')
  await editor.press('Escape')
  await prompt.getByRole('button', {name:'폐기', exact:true}).click()
  await expect(launcher).toBeFocused()
})

test('resizes the sidebar, creates a POST in a centered dialog and formats a draft without changing its values', async ({desktop:{page}}) => {
  await page.setViewportSize({width:1100,height:750})
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  const divider = page.getByRole('separator',{name:'환경과 요청 영역 크기'})
  const between = page.getByRole('separator',{name:'요청과 응답 영역 크기'})
  const sidebar = page.getByRole('complementary',{name:'PostRail 요청 목록'})
  await expect(divider).toBeVisible()
  const area = (await divider.boundingBox())!
  expect(area.width).toEqual((await between.boundingBox())!.height)
  await expect(sidebar).toHaveCSS('width','268px')
  const start = (await sidebar.boundingBox())!.width
  await page.mouse.move(area.x + area.width/2, area.y + 30)
  await page.mouse.down()
  await page.mouse.move(area.x + 75, area.y + 30)
  await page.mouse.up()
  expect((await sidebar.boundingBox())!.width).toBeGreaterThan(start + 60)
  await divider.dblclick()
  await expect(sidebar).toHaveCSS('width', start+'px')

  await page.getByRole('button',{name:'추가 메뉴',exact:true}).click()
  await page.getByRole('menuitem',{name:'요청 추가',exact:true}).click()
  const dialog = page.getByRole('dialog',{name:'요청 추가'})
  const bounds = (await dialog.boundingBox())!
  expect(Math.abs(bounds.x + bounds.width/2 - 550)).toBeLessThan(2)
  expect(Math.abs(bounds.y + bounds.height/2 - 375)).toBeLessThan(2)
  await dialog.getByLabel('요청 이름').fill('Sample')
  await dialog.getByRole('combobox',{name:'그룹'}).click()
  await expect(page.getByRole('option',{name:'미분류'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('combobox',{name:'HTTP 메서드'}).click()
  await page.getByRole('option',{name:'POST',exact:true}).click()
  await dialog.getByLabel('URL',{exact:true}).fill('https://example.test')
  await dialog.getByRole('button',{name:'저장',exact:true}).click()
  const body = page.getByLabel('JSON 요청 본문')
  const requestFormat = page.getByRole('button',{name:'요청 본문 포맷 정렬'})
  const responseFormat = page.getByRole('button',{name:'응답 본문 포맷 정렬'})
  const responseCopy = page.getByRole('button',{name:'응답 본문 복사'})
  const appearance = (el:Element) => {
    const {height,gap,color,border,background,opacity} = getComputedStyle(el)
    return {height,gap,color,border,background,opacity,icon:el.querySelector('svg')?.getBoundingClientRect().width}
  }
  await expect(requestFormat).toBeDisabled()
  await expect(responseFormat).toBeDisabled()
  const style = await responseCopy.evaluate(appearance)
  expect(style.icon).toBe(14)
  expect(await requestFormat.evaluate(appearance)).toEqual(style)
  expect(await responseFormat.evaluate(appearance)).toEqual(style)
  await body.fill('{"name":"${index}","id":9007199254740993}')
  await requestFormat.click()
  await expect(body).toHaveValue('{\n  "name": "${index}",\n  "id": 9007199254740993\n}')
  await expect(page.getByRole('button',{name:'변경 저장'})).toBeEnabled()
})

test('resets the narrow sidebar and keeps group creation centered with validation visible', async ({desktop:{page}}) => {
  await page.setViewportSize({width:740,height:650})
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  const sidebar = page.getByRole('complementary',{name:'PostRail 요청 목록'})
  const divider = page.getByRole('separator',{name:'환경과 요청 영역 크기'})
  await expect(sidebar).toHaveCSS('width','226px')
  const area = (await divider.boundingBox())!
  await page.mouse.move(area.x+area.width/2,area.y+30)
  await page.mouse.down()
  await page.mouse.move(area.x+area.width/2+40,area.y+30)
  await page.mouse.up()
  await expect(sidebar).toHaveCSS('width','266px')
  await page.setViewportSize({width:1100,height:650})
  await expect(sidebar).toHaveCSS('width','266px')
  await page.setViewportSize({width:740,height:650})
  await divider.dblclick()
  await expect(sidebar).toHaveCSS('width','226px')
  await divider.press('ArrowRight')
  await expect(sidebar).toHaveCSS('width','238px')

  await page.getByRole('button',{name:'추가 메뉴',exact:true}).click()
  await page.getByRole('menuitem',{name:'그룹 추가',exact:true}).click()
  const dialog = page.getByRole('dialog',{name:'그룹 추가'})
  const field = dialog.getByLabel('그룹 이름')
  const save = dialog.getByRole('button',{name:'저장',exact:true})
  const centered = () => expect.poll(() => dialog.evaluate(el => {
    const box = el.getBoundingClientRect()
    return Math.max(Math.abs(box.left+box.right-innerWidth),Math.abs(box.top+box.bottom-innerHeight),
      Math.abs(box.width-Math.min(480,innerWidth-24)))
  })).toBeLessThanOrEqual(2)
  await expect(field).toBeFocused()
  await centered()
  await save.click()
  await expect(dialog.getByRole('alert')).toHaveText('그룹 이름을 입력하세요.')
  await centered()
  await page.setViewportSize({width:460,height:410})
  await centered()
  await expect(dialog.getByRole('button',{name:'닫기',exact:true})).toBeInViewport()
  await expect(save).toBeInViewport()
  await field.fill('QA')
  await save.click()
  await expect(dialog).toBeHidden()
  await expect(divider).toBeHidden()
  await expect(sidebar.getByRole('combobox',{name:'실행 환경 선택'})).toBeInViewport()
  await expect(sidebar.getByRole('searchbox',{name:'요청 이름 검색'})).toBeInViewport()
})

test('opens an existing value list, keeps actions fixed and scrolls to the last added row', async ({desktop:{page}},info)=>{
  await page.evaluate(async()=>{
    const api=window.postRail!
    await api.mutate({type:'env.save',environment:{id:'',name:'QA',variables:{BASE_URL:'https://example.test'},apiOrigin:'',loginUrl:'',
      loginHeaders:{},loginBody:'',tokenPath:'',tokenHeader:'',tokenPrefix:''}})
    await api.mutate({type:'request.save',request:{id:'',name:'샘플 등록',groupId:null,method:'POST',
      url:'${BASE_URL}/api/samples',headers:{},body:'{"name":"${name}"}',useAuth:false,timeoutMs:null,nextIndex:'1',favorite:false,
      repeatVariables:[{name:'index',next:'1'},{name:'name',next:'1',values:['test','service']}],savedRepeatCount:'1'}})
  })
  await page.setViewportSize({width:1120,height:740})
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  const edit=page.getByRole('button',{name:'2행 값 목록 편집'})
  const send=page.getByRole('button',{name:'2회 보내기'})
  await expect(send).toBeVisible()
  await page.locator('.pr-compose').screenshot({path:info.outputPath('repeat-panel.png')})
  await edit.click()
  const dialog=page.getByRole('dialog',{name:'값 목록 편집 · name'})
  const add=dialog.getByRole('button',{name:'값 추가'})
  const apply=dialog.getByRole('button',{name:'적용',exact:true})
  await expect(dialog.getByLabel('2회차 전송할 값')).toHaveValue('service')
  await add.click()
  await dialog.getByLabel('3회차 전송할 값').fill('preview')
  await dialog.screenshot({path:info.outputPath('repeat-dialog.png')})
  await page.setViewportSize({width:460,height:410})
  for(let i=0;i<8;i++) await add.click()
  const last=dialog.getByLabel('11회차 전송할 값')
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport()
  expect(await dialog.locator('.pr-value-rows').evaluate(el=>el.scrollTop)).toBeGreaterThan(0)
  await expect(add).toBeInViewport()
  await expect(apply).toBeInViewport()
  await page.mouse.click(2,2)
  await expect(dialog).toBeVisible()
  await apply.click()
  await expect(dialog.getByLabel('4회차 전송할 값')).toBeFocused()
  await dialog.getByRole('button',{name:'닫기',exact:true}).click()
  await expect(send).toBeVisible()
})

test('anchors POST suggestions beside the typed text after scrolling and saves the active request',async({desktop:{page}})=>{
  await page.evaluate(async()=>{
    const api=window.postRail!
    await api.mutate({type:'env.save',environment:{id:'',name:'QA',variables:{siteName:'QA'},apiOrigin:'',loginUrl:'',
      loginHeaders:{},loginBody:'',tokenPath:'',tokenHeader:'',tokenPrefix:''}})
    await api.mutate({type:'request.save',request:{id:'',name:'입력',groupId:null,method:'POST',
      url:'https://example.test',headers:{},body:'',useAuth:false,timeoutMs:null,favorite:false,nextIndex:'1'}})
  })
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  const body=page.getByLabel('JSON 요청 본문')
  for (const lines of [0,25]) {
    await body.fill('{'+ '\n'.repeat(lines)+'  "long property name": "테스트 ${site')
    const menu=page.getByRole('listbox',{name:'본문 변수 자동완성'})
    await expect(menu).toBeVisible()
    await page.screenshot({path:test.info().outputPath('suggestions-'+lines+'.png')})
    await expect.poll(async()=>body.evaluate(el=>{
      const mirror=el.nextElementSibling!
      const walker=document.createTreeWalker(mirror,NodeFilter.SHOW_TEXT)
      for(let node=walker.nextNode();node;node=walker.nextNode()) {
        const pos=node.textContent?.indexOf('site') ?? -1
        if(pos<0) continue
        const r=document.createRange()
        r.setStart(node,pos)
        r.setEnd(node,pos+4)
        const rect=r.getBoundingClientRect()
        const popup=document.querySelector('.pr-variable-options')!.getBoundingClientRect()
        return Math.max(Math.abs(rect.right-popup.left),Math.abs(rect.bottom-popup.top))
      }
      return 999
    })).toBeLessThan(10)
    await page.getByRole('option',{name:'siteName'}).click()
  }
  await body.pressSequentially('"}')
  await body.press('Control+s')
  await expect(page.getByRole('button',{name:'변경 저장'})).toHaveCount(0)
  await expect.poll(()=>page.evaluate(async()=>(await window.postRail!.read()).requests[0].body)).toContain('${siteName}')
})
