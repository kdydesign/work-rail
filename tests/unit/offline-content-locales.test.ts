import {describe,expect,it} from 'vitest'
import {getLocale,setLocale,tr} from '../../src/shared/locale'
import type {AppLocale} from '../../src/shared/locale-preference'
import {helpArticles,searchHelp,validateHelpContent} from '../../src/shared/help-content'
import {helpSectionIds} from '../../src/shared/help'
import {releaseNotes,validateReleaseNotes} from '../../src/shared/release-content'
import {localizedHelpArticles} from '../../src/renderer/help/localized-content'
import {localizedReleaseNote} from '../../src/renderer/release-notes/localized-content'

describe.each(['ko','en','ja','zh-CN'] as AppLocale[])('offline content in %s',locale=>{
  it('keeps topic links, ordered steps, examples, notes and image descriptions in the selected language',()=>{
    for(const mac of [false,true]){
      const articles=localizedHelpArticles(locale,mac)
      expect(validateHelpContent(articles)).toEqual([])
      for(const [i,article] of articles.entries()){
        const source=helpArticles[i]
        expect(article.steps).toHaveLength(source.steps.length)
        expect(article.related).toEqual(source.related)
        expect(Boolean(article.note)).toBe(Boolean(source.note))
        const display=[article.title,article.intro,article.note,article.image?.alt,article.image?.caption,article.steps]
        if(locale!=='ko')expect(JSON.stringify(display)).not.toMatch(/[가-힣]/)
        expect(searchHelp(article.title,articles).some(result=>result.article.id===article.id)).toBe(true)
      }
      const node=articles.find(article=>article.id==='node-environments')!
      expect(JSON.stringify(node)).toContain(mac?'nvm-sh':'WSL2')
      if(mac)expect(JSON.stringify(node)).not.toMatch(/WSL|Windows/)
      const repeat=articles.find(article=>article.id==='postrail-repeat')!
      expect(JSON.parse(repeat.steps[1].code!)).toEqual({name:'QA_${sampleName}'})
      expect(repeat.steps[2].table!.rows.map(row=>row[1])).toEqual(['QA_10','QA_11','QA_12'])
      const listExample=repeat.steps.find(step=>step.code?.includes('${name}'))
      expect(JSON.parse(listExample!.code!)).toEqual({name:'${name}'})
      const editList={ko:'값 목록 편집',en:'Edit value list',ja:'値リストを編集','zh-CN':'编辑值列表'}[locale]
      expect(searchHelp(editList,articles).map(result=>result.article.id)).toContain('postrail-repeat')
    }
  })
  it('finds server, macro and formatting instructions by the localized control names',()=>{
    const previous=getLocale()
    try {
      setLocale(locale)
      for(const mac of [false,true]){
        const articles=localizedHelpArticles(locale,mac)
        const topics=(query:string)=>searchHelp(query,articles).map(result=>result.article.id)
        expect(topics(tr('복제'))).toEqual(expect.arrayContaining(['ssh-terminal','file-servers']))
        for(const label of ['그룹 추가','미분류','서버 목록과 터미널 너비']){
          expect(topics(tr(label))).toContain('ssh-terminal')
        }
        expect(topics(tr('매크로 복제'))).toContain('device-macros')
        expect(topics(tr('요청 본문 포맷 정렬'))).toContain('postrail-body')
        expect(topics(tr('응답 본문 포맷 정렬'))).toContain('postrail-results')
      }
    } finally {setLocale(previous)}
  })
  it('documents protected variables and each backup option in help and the 2.4.0 release',()=>{
    const previous=getLocale()
    try {
      setLocale(locale)
      const articles=localizedHelpArticles(locale,false)
      const topics=(query:string)=>searchHelp(query,articles).map(result=>result.article.id)
      const {menus}=localizedReleaseNote(releaseNotes.find(note=>note.version==='2.4.0')!,locale)
      const post=menus.postrail!.map(item=>item.text).join(' ')
      const device=menus.devicerail!.map(item=>item.text).join(' ')
      const duration={ko:'10초',en:'10 seconds',ja:'10 秒','zh-CN':'10 秒'}[locale]
      expect(topics(duration)).toContain('postrail-environments')
      expect(post).toContain(duration)
      for(const label of ['팀 공유용','전체 백업']){
        expect(topics(tr(label))).toContain('postrail-transfer')
        expect(post).toContain(tr(label))
      }
      for(const label of ['암호화 백업','구버전용 평문']){
        expect(topics(tr(label))).toContain('device-transfer')
        expect(device).toContain(tr(label))
      }
      for(const query of [tr('백업 암호'),'1024']){
        expect(topics(query)).toEqual(expect.arrayContaining(['postrail-transfer','device-transfer']))
      }
    } finally {setLocale(previous)}
  })
  it('finds the area capture instructions by shortcut and connects them to Home',()=>{
    for(const mac of [false,true]){
      const articles=localizedHelpArticles(locale,mac)
      const home=articles.find(article=>article.id==='workrail-home')!
      expect(home.related).toContain('home-area-capture')
      const capture=articles.find(article=>article.id==='home-area-capture')!
      expect(capture.image?.file).toBe('home-area-capture.png')
      expect(capture.image?.alt).toBeTruthy()
      expect(capture.image?.caption).toBeTruthy()
      for(const term of ['Ctrl+Shift+G','Ctrl+Shift+S','PNG','GIF','MP4']){
        const hits=searchHelp(term,articles).map(result=>result.article.id)
        expect(hits).toContain('home-area-capture')
      }
    }
  })
  it('preserves every historical release and type without falling back to another language',()=>{
    const localized=releaseNotes.map(note=>localizedReleaseNote(note,locale))
    expect(validateReleaseNotes(localized,helpSectionIds)).toEqual([])
    for(const [i,note] of localized.entries()){
      const source=releaseNotes[i]
      expect(note.version).toBe(source.version)
      expect(Object.keys(note.menus)).toEqual(Object.keys(source.menus))
      for(const menu of helpSectionIds){
        expect(note.menus[menu]?.map(item=>item.type)).toEqual(source.menus[menu]?.map(item=>item.type))
      }
      if(locale!=='ko')expect(JSON.stringify(note)).not.toMatch(/[가-힣]/)
    }
  })
})
