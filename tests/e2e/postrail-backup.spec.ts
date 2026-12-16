import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {expect,test} from './fixture'

test.use({initialTool:'home'})

test('restores a protected PostRail backup only after unlocking and confirming the preview',async({desktop:{app,page,profile}})=>{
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
  await expect(modal.getByRole('checkbox',{name:'region'})).toBeVisible()
  await expect(modal.getByRole('checkbox',{name:/tenant|password/})).toHaveCount(0)
  await modal.getByRole('radio',{name:'전체 백업'}).check()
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
  await unlock.fill(password)
  await submit.click()
  await expect(modal).toContainText('복원 검증')
  await expect(modal).not.toContainText('protected-tenant')
  expect(await page.evaluate(async()=>(await window.postRail!.read()).environments)).toHaveLength(0)
  await submit.click()
  await expect(modal).toHaveCount(0)
  const restored=await page.evaluate(async()=>(await window.postRail!.read()).environments[0])
  expect(restored).toEqual(env)
  expect(await page.evaluate(id=>window.postRail!.revealSecret(id,'tenant'),env.id)).toBe('protected-tenant')
})
