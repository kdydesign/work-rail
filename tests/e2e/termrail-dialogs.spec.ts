import { expect, test } from './fixture'
import type { Locator } from 'playwright'
import { startFileRailServer } from '../fixtures/filerail-sftp'

test('server and layout editors use full-size controls beside a compact terminal sidebar', async ({ desktop }, info) => {
  const { page } = desktop
  await page.getByRole('navigation', { name: 'WorkRail 도구' }).getByRole('button', { name: 'TermRail' }).click()
  const sidebar = page.locator('.termrail-sidebar')
  await page.setViewportSize({width:1400, height:760})
  const split = page.getByRole('separator', {name:'서버 목록과 터미널 너비'})
  await expect(sidebar).toHaveCSS('width', '154px')
  const bounds = (await split.boundingBox())!
  expect(bounds.width).toBe(10)
  await page.mouse.move(bounds.x + 5, bounds.y + 30)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 85, bounds.y + 30, {steps:5})
  await page.mouse.up()
  await expect(sidebar).toHaveCSS('width', '234px')
  await split.press('ArrowLeft')
  await expect(sidebar).toHaveCSS('width', '222px')
  await split.dblclick()
  await expect(sidebar).toHaveCSS('width', '154px')
  const grip = sidebar.getByRole('separator', {name:'서버와 레이아웃 목록 높이'})
  const geometry = (await grip.boundingBox())!
  await page.mouse.move(geometry.x + geometry.width / 2, geometry.y + geometry.height / 2)
  await page.mouse.down()
  await page.mouse.move(geometry.x + geometry.width / 2, geometry.y - 60, {steps:6})
  await page.mouse.up()
  expect((await grip.boundingBox())!.y).toBeLessThan(geometry.y - 40)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.mouse.move(0,0)
  const appearance = (button:Locator) => button.evaluate(element => {
    const css = getComputedStyle(element)
    return [css.background, css.border, css.color, css.boxShadow, css.width, css.height]
  })
  const groupAdd = sidebar.getByRole('button', {name:'그룹 추가'})
  const normal = await appearance(groupAdd)
  await groupAdd.hover()
  const hovered = await appearance(groupAdd)
  for (const [name, field] of [['서버 추가', '서버 이름'], ['레이아웃 저장', '레이아웃 이름']]) {
    const trigger = sidebar.getByRole('button', { name })
    expect(await appearance(trigger)).toEqual(normal)
    await trigger.hover()
    expect(await appearance(trigger)).toEqual(hovered)
    expect(await trigger.textContent()).toBe('')
    await expect(trigger).toHaveAttribute('title', name)
    const row = (await sidebar.boundingBox())!
    const action = (await trigger.boundingBox())!
    expect(Math.abs(row.x + row.width - action.x - action.width - 9)).toBeLessThan(2)
    await trigger.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name })
    await expect(dialog).toBeVisible()
    expect((await dialog.boundingBox())!.width).toBeGreaterThanOrEqual(400)
    expect((await dialog.getByLabel(field).boundingBox())!.height).toBeGreaterThanOrEqual(32)
    if (name === '서버 추가') await dialog.screenshot({ path: info.outputPath('termrail-server-help.png') })
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await expect(trigger.locator('svg')).toBeVisible()
  }
  await page.setViewportSize({ width: 760, height: 520 })
  await page.evaluate(() => { document.documentElement.dataset.theme = 'light' })
  await expect(sidebar).toHaveCSS('width', '106px')
  const add = sidebar.getByRole('button', { name: '서버 추가' })
  await expect(add.locator('svg')).toBeVisible()
  await add.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: '서버 추가' })
  await expect(dialog.getByLabel('서버 이름')).toBeFocused()
  await expect(dialog).toHaveCSS('backdrop-filter', 'blur(10px)')
  await expect(dialog).toHaveCSS('border-radius', '14px')
  await page.setViewportSize({ width: 760, height: 360 })
  const save = dialog.getByRole('button', { name: '저장', exact: true })
  await expect(save).toBeInViewport({ ratio: 1 })
  const saveBeforeScroll = await save.boundingBox()
  await dialog.getByText(/UTF-8로 저장하세요/).scrollIntoViewIfNeeded()
  expect(await dialog.locator('.glass-popup-body').evaluate(body => body.scrollTop)).toBeGreaterThan(0)
  await expect(save).toBeInViewport({ ratio: 1 })
  expect(await save.boundingBox()).toEqual(saveBeforeScroll)
  await page.keyboard.press('Escape')
  await expect(add).toBeFocused()
})

async function formGeometry(dialog: Locator) {
  const bounds = (await dialog.boundingBox())!
  const controls = [
    dialog.getByRole('heading'), dialog.getByLabel('서버 이름'), dialog.getByLabel('호스트'),
    dialog.getByLabel('포트'), dialog.getByRole('group', { name: '시작 파일' }),
    dialog.getByRole('button', { name: '취소' }), dialog.getByRole('button', { name: '저장', exact: true }),
  ]
  return {
    width: bounds.width,
    controls: await Promise.all(controls.map(async control => {
      const box = (await control.boundingBox())!
      return { x: box.x - bounds.x, y: box.y - bounds.y, width: box.width, height: box.height }
    })),
  }
}

test('server edit matches the add form in both themes and window sizes and restores focus after Escape', async ({ desktop }, info) => {
  const { page } = desktop
  await page.getByRole('navigation', { name: 'WorkRail 도구' }).getByRole('button', { name: 'TermRail' }).click()
  const add = page.getByRole('button', { name: '서버 추가' })
  const create = page.getByRole('dialog', { name: '서버 추가' })
  await add.click()
  await create.getByLabel('서버 이름').fill('편집 확인')
  await create.getByLabel('호스트').fill('shell.test')
  await create.getByRole('button', { name: '저장', exact: true }).click()
  const server = page.getByRole('button', { name: '편집 확인', exact:true })
  await server.click({button:'right'})
  await page.getByRole('menuitem', { name: '복제', exact:true }).click()
  const copy = page.getByRole('button', { name:'편집 확인 복사본', exact:true })
  await expect(copy).toBeFocused()
  await expect(page.getByRole('tab')).toHaveCount(0)
  await expect(create).toBeHidden()
  await page.locator('.termrail-sidebar').screenshot({path:info.outputPath('termrail-panel.png')})
  const edit = page.getByRole('dialog', { name: '서버 수정' })
  for (const width of [1100, 420]) {
    await page.setViewportSize({ width, height: 600 })
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme }, theme)
      await add.press('Enter')
      const standard = await formGeometry(create)
      expect(standard.width).toBeLessThanOrEqual(Math.min(460, width - 28))
      expect(standard.width).toBeGreaterThanOrEqual(Math.min(460, width - 56))
      await create.press('Escape')
      await server.press('Shift+F10')
      await page.getByRole('menuitem', { name: '서버 수정…' }).press('Enter')
      await expect(edit.getByLabel('서버 이름')).toBeFocused()
      await expect(edit.getByLabel('호스트')).toHaveValue('shell.test')
      await expect(edit.getByLabel('포트')).toHaveCSS('height', '36px')
      await expect(edit.getByRole('button', { name: '저장', exact: true })).toBeInViewport()
      expect(await formGeometry(edit)).toEqual(standard)
      await edit.getByLabel('호스트').fill('unsaved.test')
      await edit.press('Escape')
      await expect(server).toBeFocused()
    }
  }
})

test('layout and work-tab prompts match the workspace dialog across viewport sizes', async ({ desktop }, info) => {
  const { page } = desktop
  const layoutName = '교대 근무 중 서버 상태를 확인하는 작업 배치'
  const server = await startFileRailServer(desktop.profile)
  try {
    await page.evaluate(({name, host, port}) => {
      localStorage.setItem('workrail.termrail.v1', JSON.stringify({
        profiles: [{id: 'loopback', name: '연결 확인', host, port}],
        layouts: [{name, layout: {tabs: [], selected: -1, windows: []}}],
      }))
    }, {name: layoutName, host: server.host, port: server.port})
    await page.getByRole('navigation', {name: 'WorkRail 도구'}).getByRole('button', {name: 'TermRail'}).click()
    await page.getByRole('button', {name: '연결 확인', exact: true}).press('Enter')
    const saved = page.getByRole('button', {name: layoutName, exact: true})
    const add = page.getByRole('button', {name: '서버 추가'})
    const editor = page.getByRole('dialog', {name: '서버 추가'})
    for (const [width, theme] of [[1100, 'dark'], [390, 'light']] as const) {
      await page.setViewportSize({width, height: 360})
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme }, theme)
      await add.press('Enter')
      const reference = (await editor.boundingBox())!
      await editor.press('Escape')
      await saved.press('Enter')
      const prompt = page.getByRole('dialog', {name: '레이아웃 열기'})
      await expect(prompt.getByRole('heading')).toBeVisible()
      expect((await prompt.boundingBox())!.width).toBe(reference.width)
      await expect(prompt.getByText(layoutName, {exact: false})).toBeInViewport({ratio: 1})
      await expect(prompt.getByRole('button', {name: '취소'})).toBeFocused()
      await expect(prompt.getByRole('button', {name: '열기', exact: true})).toBeInViewport({ratio: 1})
      await prompt.screenshot({path: info.outputPath('termrail-layout-open-' + theme + '.png')})
      await prompt.press('Escape')
      await expect(saved).toBeFocused()
    }
    const workTab = page.getByRole('tab', {name: '연결 확인'})
    await workTab.press('Shift+F10')
    await page.getByRole('menuitem', {name: '작업 이름 변경…'}).press('Enter')
    const rename = page.getByRole('dialog', {name: '작업 이름 변경'})
    await expect(rename.getByRole('textbox')).toBeFocused()
    await expect(rename.getByRole('textbox')).toHaveCSS('height', '36px')
    await rename.press('Escape')
    await page.setViewportSize({width: 420, height: 360})
    await add.press('Enter')
    const standardWidth = (await editor.boundingBox())!.width
    await editor.press('Escape')
    await page.getByRole('tab', {name: '연결 확인'}).press('Shift+F10')
    const floating = page.waitForEvent('popup')
    await page.getByRole('menuitem', {name: '별도 창으로 열기'}).press('Enter')
    const child = await floating
    await child.setViewportSize({width: 420, height: 360})
    const closeTab = child.getByRole('button', {name: '연결 확인 작업 탭 닫기'})
    await closeTab.click()
    const close = child.getByRole('dialog', {name: '작업 탭 닫기'})
    expect((await close.boundingBox())!.width).toBe(standardWidth)
    await expect(close).toHaveCSS('font-size', '13px')
    await expect(close.getByRole('button', {name: '취소'})).toBeFocused()
    await close.press('Escape')
    await expect(closeTab).toBeFocused()
  } finally {
    await server.stop()
  }
})

test('moves servers between groups by dragging and editing without opening a connection', async ({desktop}, info) => {
  const {page} = desktop
  await page.getByRole('navigation', {name:'WorkRail 도구'}).getByRole('button', {name:'TermRail'}).click()
  const sidebar = page.locator('.termrail-sidebar')
  for (const name of ['QA','Development']) {
    await sidebar.getByRole('button', {name:'그룹 추가'}).click()
    await page.getByLabel('그룹 이름').fill(name)
    await page.getByRole('dialog').getByRole('button', {name:'저장', exact:true}).click()
  }
  await sidebar.getByRole('button', {name:'QA 그룹 메뉴'}).click()
  await page.getByRole('menuitem', {name:'서버 추가'}).click()
  const form = page.getByRole('dialog')
  await expect(form.getByRole('combobox')).toHaveText('QA')
  await form.getByLabel('서버 이름').fill('Build')
  await form.getByLabel('호스트').fill('build.test')
  await form.getByRole('button', {name:'저장',exact:true}).click()
  const server = sidebar.getByRole('button', {name:'Build',exact:true})
  const group = (name: string) => sidebar.getByRole('button', {name,exact:true})
  await server.dragTo(group('Development'))
  await expect(sidebar.getByRole('group',{name:'Development'})).toContainText('Build')
  await group('Development').dragTo(group('QA'))
  await expect(sidebar.getByRole('group').first()).toHaveAccessibleName('Development')
  await server.click({button:'right'})
  await page.getByRole('menuitem', {name:'복제'}).click()
  await group('Build 복사본').dragTo(server)
  await expect(sidebar.locator('.workrail-order-grip')).toHaveCount(0)
  const names = sidebar.locator('.termrail-server-row > button[title]')
  await expect(names).toHaveText(['Build 복사본', 'Build'])
  await sidebar.screenshot({path:info.outputPath('termrail-groups.png')})
  await server.click({button:'right'})
  await page.getByRole('menuitem', {name:'서버 수정…'}).click()
  await form.getByRole('combobox').click()
  await page.getByRole('option',{name:'미분류'}).click()
  await form.getByRole('button', {name:'저장',exact:true}).click()
  await expect(sidebar.getByRole('group',{name:'미분류'})).toContainText('Build')
  await expect(page.getByRole('tab')).toHaveCount(0)
})


test('server names can be sorted, dropped into a terminal and used to split it without reordering again', async ({desktop}) => {
  const {page} = desktop
  const fixture = await startFileRailServer(desktop.profile)
  try {
    await page.evaluate(({host,port}) => {
      const profiles=['First','Second'].map(name=>({id:name,name,host,port,groupId:'qa'}))
      localStorage.setItem('workrail.termrail.v1',JSON.stringify({profiles,groups:[{id:'qa',name:'QA'}],layouts:[]}))
    },{host:fixture.host,port:fixture.port})
    await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'TermRail'}).click()
    const list=page.locator('.termrail-servers')
    const first=list.getByRole('button',{name:'First'})
    const second=list.getByRole('button',{name:'Second'})
    const names=list.locator('.termrail-server-row button')
    await second.dragTo(first)
    await expect(names).toHaveText(['Second','First'])
    await expect(page.getByRole('tab')).toHaveCount(0)
    await first.dragTo(page.locator('.termrail-leaf'))
    await expect(page.getByRole('tab',{name:'First'})).toBeVisible()
    const panel=page.getByRole('tabpanel')
    const leaf=panel.locator('.termrail-leaf')
    const bounds=(await leaf.boundingBox())!
    await second.dragTo(leaf,{targetPosition:{x:bounds.width-6,y:bounds.height/2}})
    await expect(panel.locator('.termrail-caption span')).toHaveText(['First','Second'])
    await expect(page.getByRole('tab')).toHaveCount(1)
    await expect(names).toHaveText(['Second','First'])
  } finally {await fixture.stop()}
})
