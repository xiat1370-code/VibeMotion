import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {testStudio} from './v2-browser.mjs'

await testStudio('v3-starter',async({page,button,click,fill,field,seek,hash,step,output,http,wait,snap})=>{
  page.setDefaultTimeout(50000)
  await click('预览 液态玻璃')
  await click('加载折射试片')
  await fill('卡片标题','Aurora')
  await fill('副标题','GLASS   /   01')
  await fill('折射位移',91)
  await fill('圆角',89)
  await fill('卡片宽度',814)
  await fill('卡片高度',472)
  await click('时长与帧率')
  await fill('方案时长',12)
  assert.equal(await field('时长调整方式').inputValue(),'loop')
  await click('应用设置')
  await page.mouse.move(1,1)
  await seek(1.25)
  await wait(450)
  const original=await hash()
  await click('我的项目')
  await click('分享项目包')
  // Only the authored glass preset and its generated local backdrop are used.
  await page.getByText(/内含素材.*棱镜试片.png/).waitFor()
  await field('确认项目授权').check()
  const [dl]=await Promise.all([page.waitForEvent('download'),click('下载项目包')])
  const downloaded=JSON.parse(fs.readFileSync(await dl.path(),'utf8'))
  assert.deepEqual(downloaded.packages,[])
  assert.deepEqual(Object.keys(downloaded.versions),['ui.liquid-glass-card@1.1.0'])
  const doc=downloaded.project
  doc.name='Aurora · 液态玻璃练习'
  assert.equal(doc.assets.backdrop.license,'generated')
  assert.equal(doc.backgroundMode,'image')
  assert.equal(doc.timeline.duration,12)
  const layer=doc.layers[0]
  for(const [k,v] of Object.entries({text:'Aurora',speed:1,radius:89,width:814,height:472,refract:91}))assert.equal(layer.params[k],v,k)
  const file=await http('collection',{op:'share',project:doc})
  const bytes=JSON.stringify(file,null,2)+'\n'
  await click('预览 粒子解构')
  await page.evaluate(data=>{
    const drop=new DataTransfer()
    drop.items.add(new File([data],'Aurora.vibemotion',{type:'application/octet-stream'}))
    document.querySelector('.app').dispatchEvent(new DragEvent('drop',{dataTransfer:drop,bubbles:true,cancelable:true}))
  },bytes)
  await field('确认项目授权').check()
  await click('另存并打开');await button('保存项目').waitFor()
  assert.equal(await field('卡片标题').inputValue(),'Aurora')
  await page.mouse.move(1,1);await wait(500)
  for (const t of [1.25,5.25,9.25]){await seek(t);assert.equal(await hash(),original)}
  await seek(1.25)
  await snap('glass')
  await fill('折射位移',0);await wait(400)
  assert.notEqual(await hash(),original)
  fs.writeFileSync(path.join(output,'Aurora.vibemotion'),bytes)
  step('液态玻璃练习工程，拖放另存，三轮同一时刻帧相同，修改折射可见差异')
},{width:1536,height:944})
