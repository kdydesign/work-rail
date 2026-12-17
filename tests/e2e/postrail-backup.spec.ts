import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {expect,test} from './fixture'

test.use({initialTool:'home'})

test('restores a protected PostRail backup on unlock without selecting individual records',async({desktop:{app,page,profile}})=>{
  const file=join(profile,'sample-backup.json')
  await app.evaluate(({dialog},path)=>{
    dialog.showSaveDialog=async()=>({canceled:false,filePath:path})
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]})
  },file)
  const env=await page.evaluate(async()=>{
    const saved=await window.postRail!.mutate({type:'env.save',environment:{
      id:'',name:'복원 검증',variables:{tenant:'protected-tenant',password:'protected-password',region:'public-example'},
      secretNames:['tenant'],apiOrigin:'',loginUrl:'',loginBody:'',loginHeaders:{},tokenPrefix:'',tokenPath:'',tokenHeader:'',
    }})
    return saved.environments[0]
  })
  expect(env.variables).toEqual({tenant:'',password:'',region:'public-example'})
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'PostRail',exact:true}).click()
  await page.getByRole('button',{name:'JSON 내보내기',exact:true}).click()
  const modal=page.getByRole('dialog')
  const password='isolated test backup'
  const submit=modal.locator('button[type=submit]')
  await expect(modal.getByRole('checkbox')).toHaveCount(0)
  await expect(modal.getByRole('radio')).toHaveCount(0)
  await modal.getByLabel('백업 암호',{exact:true}).fill(password)
  await expect(submit).toBeDisabled()
  await modal.getByLabel('백업 암호 확인',{exact:true}).fill(password)
  await submit.click()
  await expect(modal).toHaveCount(0)
  const json=await readFile(file,'utf8')
  expect(JSON.parse(json)).toMatchObject({format:'WorkRailBackup',kind:'PostRail'})
  expect(json).not.toMatch(/protected-tenant|protected-password|public-example|isolated test backup/)
  await page.evaluate(id=>window.postRail!.mutate({type:'env.delete',id}),env.id)
  await page.getByRole('button',{name:'JSON 가져오기',exact:true}).click()
  const unlock=modal.getByLabel('백업 암호',{exact:true})
  await unlock.fill('incorrect password')
  await submit.click()
  await expect(modal.getByRole('alert')).toContainText('암호')
  expect(await page.evaluate(async()=>(await window.postRail!.read()).environments)).toHaveLength(0)
  await unlock.fill(password)
  await modal.getByRole('button',{name:'전체 가져오기'}).click()
  await expect(modal).toHaveCount(0)
  const restored=await page.evaluate(async()=>(await window.postRail!.read()).environments[0])
  expect(restored).toEqual(env)
  expect(await page.evaluate(id=>window.postRail!.revealSecret(id,'tenant'),env.id)).toBe('protected-tenant')
})

test('DeviceRail backs up every device and restores a changed and missing server without deleting local entries',async({desktop:{app,page,profile}})=>{
  const file=join(profile,'devices.json')
  await app.evaluate(({dialog},path)=>{
    dialog.showSaveDialog=async()=>({canceled:false,filePath:path})
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]})
  },file)
  await page.evaluate(async()=>{
    const rail=window.deviceRail!
    const definition={id:'',host:'127.0.0.1',description:'',location:'',favorite:false,service:{kind:'none' as const},
      macros:[{id:'',name:'example',commands:'echo example'}]}
    await rail.save({...definition,name:'Server B',port:12001})
    await rail.save({...definition,name:'Server C',port:12002})
  })
  await page.getByRole('navigation',{name:'WorkRail 도구'}).getByRole('button',{name:'DeviceRail',exact:true}).click()
  const modal=page.getByRole('dialog')
  const password='isolated device backup'
  await page.getByRole('button',{name:'JSON 내보내기',exact:true}).click()
  await expect(modal.getByRole('checkbox')).toHaveCount(0)
  await expect(modal.getByRole('radio')).toHaveCount(0)
  await modal.getByLabel('백업 암호',{exact:true}).fill(password)
  await modal.getByLabel('백업 암호 확인',{exact:true}).fill(password)
  await modal.locator('button[type=submit]').click()
  await expect(modal).toHaveCount(0)
  const json=await readFile(file,'utf8')
  expect(JSON.parse(json)).toMatchObject({format:'WorkRailBackup',kind:'DeviceRail'})
  expect(json).not.toMatch(/Server B|Server C|echo example|isolated device backup/)
  await page.evaluate(async()=>{
    const rail=window.deviceRail!
    const [b,c]=(await rail.snapshot()).devices
    await rail.remove(c.id)
    await rail.save({...b,name:'Renamed',macros:[]})
    await rail.save({...c,id:'',name:'Server A',port:12003,macros:[]})
  })
  await page.getByRole('button',{name:'JSON 가져오기',exact:true}).click()
  const unlock=modal.getByLabel('백업 암호',{exact:true})
  await unlock.fill(password)
  await page.mouse.click(4,4)
  await expect(unlock).toHaveValue(password)
  await page.screenshot({path:test.info().outputPath('unlock-backup.png')})
  await modal.getByRole('button',{name:'전체 가져오기'}).click()
  await expect(modal).toHaveCount(0)
  await expect(page.getByText('추가 1건 · 갱신 1건')).toBeVisible()
  const devices=await page.evaluate(async()=>(await window.deviceRail!.snapshot()).devices)
  expect(devices).toMatchObject([{name:'Server B',macros:[{name:'example'}]},{name:'Server A'},{name:'Server C'}])
})
