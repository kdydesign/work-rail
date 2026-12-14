import {expect,test} from './fixture'

test.use({initialTool:'home'})

test('drags a PostRail group independently of its requests and keeps the order after restart', async ({desktop})=>{
  async function openSidebar() {
    const {page} = desktop
    await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
    return page.getByRole('complementary',{name:'PostRail 요청 목록'})
  }
  await desktop.page.evaluate(async()=>{
    const api = window.postRail!
    await api.mutate({type:'group.save',name:'개발'})
    const {groups} = await api.mutate({type:'group.save',name:'검증'})
    await api.mutate({type:'request.save',request:{id:'',name:'진단',groupId:groups[1].id,method:'GET',
      url:'https://example.test',headers:{},body:'',useAuth:false,timeoutMs:null,favorite:false,nextIndex:'1'}})
  })
  const sidebar = await openSidebar()
  const development = sidebar.getByRole('button',{name:'개발',exact:true})
  const verification = sidebar.getByRole('button',{name:'검증',exact:true})
  await verification.getByText('검증').dragTo(development)
  await expect(verification).toHaveAttribute('aria-expanded','true')
  await expect(sidebar.locator('.pr-group-heading span')).toHaveText(['검증','개발','미분류'])
  const request = sidebar.getByRole('button',{name:'GET 진단'})
  const methodGap = await request.evaluate(button=>{
    const method = document.createRange()
    method.selectNodeContents(button.querySelector('b')!)
    return button.querySelector('span')!.getBoundingClientRect().left - method.getBoundingClientRect().right
  })
  expect(methodGap).toBeCloseTo(5,0)
  await expect(sidebar.locator('.pr-group').first()).toContainText('진단')
  await request.dragTo(development)
  await expect(sidebar.locator('.pr-group').nth(1)).toContainText('진단')
  await desktop.restart()
  const saved = await openSidebar()
  await expect(saved.locator('.pr-group-heading span')).toHaveText(['검증','개발','미분류'])
  await expect(saved.locator('.pr-group').nth(1)).toContainText('진단')
})
