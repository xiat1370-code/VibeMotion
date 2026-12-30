import {testStudio} from './v2-browser.mjs'
import assert from 'node:assert/strict'
import {projectInput} from '../packages/core/projects.mjs'
import {makeSource} from '../packages/exporter/source.mjs'
import {freezeJob} from '../packages/exporter/render.mjs'
import {openWorkspace} from '../packages/core/workspace.mjs'
import {isolated} from './isolated.mjs'
isolated()
const w=openWorkspace()
const project=projectInput('text.glyph-reveal@1.1.0')
try{
  const initial=w.action({op:'store',project})
  const changed=w.action({op:'store',target:initial,project:{...project,name:'新名称'}})
  assert.equal(changed.id,initial.id)
  assert.throws(()=>w.action({op:'store',target:initial,project}),/别处更新/)
  assert.equal(w.action({op:'open',...initial}).project.name,project.name)
  console.log('✓ old revision retained and conflicting writes refused')
}finally{w.close()}
await testStudio('v3-save',async({page,click,button,field,fill,step,snap,http,visit,wait})=>{
  const press=key=>page.keyboard.press(key)
  await press('Space');await button('暂停').waitFor();await press('Space');await button('播放').waitFor()
  await click('预览 液态玻璃');await field('卡片标题').waitFor()
  await press('Space');await button('暂停').waitFor();await press('Space');await button('播放').waitFor()
  await field('卡片标题').fill('Desk');await press('End');await press('Space');await press('A')
  assert.match(await field('卡片标题').inputValue(),/^Desk [aA]$/)
  await fill('卡片标题','桌面测试')
  step('首次空格、点选卡片后播放和文字空格')
  await wait(900)
  assert((await http('workspace',{op:'drafts'})).length===1)
  await click('预览 能量光束');await button('返回原项目').waitFor()
  await snap('preview')
  await click('返回原项目');await field('卡片标题').waitFor()
  assert.equal(await field('卡片标题').inputValue(),'桌面测试')
  await visit();await click('继续编辑')
  assert.equal(await field('卡片标题').inputValue(),'桌面测试')
  step('试用后返回，重新载入恢复草稿')
  await press('Control+s');await fill('保存名称','中文名称 01');await click('确认保存')
  await button('保存项目').waitFor()
  await fill('卡片标题','第二版')
  await press('Control+s')
  await page.waitForFunction(()=>document.querySelector('.document-title small')?.textContent==='已保存')
  const list=(await http('projects')).filter(p=>p.name==='中文名称 01')
  assert.equal(list.length,1)
  assert.equal(list[0].versions,1);assert.ok(list[0].thumb)
  await click('我的项目');await click('历史版本 中文名称 01 (1)');await snap('versions')
  await page.locator('.old-versions button').click()
  await page.locator('dialog').waitFor({state:'detached'})
  assert.equal(await field('卡片标题').inputValue(),'桌面测试')
  step('反复 Ctrl+S 仍为一份项目，旧版可读，带封面')
  for(const [edge,dx,dy] of [['bottom',0,-142],['left',56,0],['right',-61,0]]){
    const handle=page.locator('.split-'+edge),r=await handle.boundingBox(),start=Number(await handle.getAttribute('aria-valuenow'))
    const x=r.x+r.width/2,y=r.y+r.height/2
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up()
    const end=Number(await handle.getAttribute('aria-valuenow'))
    assert.equal(end-start,Math.abs(dx+dy))
    await handle.focus();await press('Enter')
    assert.equal(Number(await handle.getAttribute('aria-valuenow')),start)
  }
  await click('工作区布局');await click('收起组件库');await press('Escape')
  assert(!(await page.locator('.library').isVisible()))
  await click('工作区布局');await click('恢复默认布局')
  await page.locator('.split-bottom').focus();await press('ArrowUp')
  const value=await page.locator('.split-bottom').getAttribute('aria-valuenow')
  await wait(250);await visit()
  assert.equal(await page.locator('.split-bottom').getAttribute('aria-valuenow'),value)
  step('三面板拖动和复位，收起与展开、键盘与布局持久化')
  const asset=await page.evaluate(async()=>{
    const c=document.createElement('canvas');c.width=34;c.height=17
    return {uri:c.toDataURL(),name:'private-hidden-key.png',license:'user-supplied'}
  })
  const inactive={...project,assets:{backdrop:asset}}
  const copy=await makeSource(inactive)
  assert(!copy.html.includes(asset.uri)&&!copy.html.includes(asset.name))
  const alpha=freezeJob({...inactive,backgroundMode:'image'},{format:'png'})
  assert(!JSON.stringify(alpha).includes(asset.uri));assert.equal(alpha.scene.backgroundMode,'transparent')
  const opaque=freezeJob({...inactive,backgroundMode:'image'},{format:'mp4'})
  assert.equal(opaque.scene.assets.backdrop.uri,asset.uri)
  step('隐藏底图未进入源码和透明渲染快照，MP4 保留主动选择的底图')
})
