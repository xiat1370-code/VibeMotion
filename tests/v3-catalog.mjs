// Functional stock library and keyboard/mouse input tests. Run under tests/v3-run.py.
import {testStudio} from './v2-browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {at,pretty,json} from '../packages/core/paths.mjs'
import {registry} from '../packages/registry/index.mjs'
import {categories} from '../packages/registry/search.mjs'
import {arrivals,isArrival} from '../packages/registry/arrivals.mjs'

await testStudio('v3-catalog',async({page,field,fill,button,canvas,click,step,seek,hash,wait,snap,resize,badLayout,http})=>{
  const reg=registry(),all=reg.current,pins=json(at('packages','registry','builtin.json'))
  const count=new Set(pins.map(p=>p.key.split('@')[0])).size
  assert.equal(all.length,count);assert.ok(count>=42)
  assert.equal((await http('collection')).items.length,0)
  const chips=page.locator('.library .preset-pick')
  await click('全部组件')
  assert.equal(+await page.locator('.library-heading .count').innerText(),count)
  assert.equal(await chips.count(),count)
  assert.equal(new Set(all.map(m=>m.name)).size,count)
  assert.equal(new Set(all.map(m=>reg.resolve(m.id).hash)).size,count)
  assert.deepEqual(await badLayout(),[])
  const log={ids:count,versions:pins.length,counts:{},rows:[],input:[]}
  const store=()=>fs.writeFileSync(at('reports','catalog-ui.json'),pretty(log))
  for(const [key,name] of Object.entries(categories)){
    await click(name,page.locator('.library'))
    const n=all.filter(m=>m.category===key).length
    assert.equal(await chips.count(),n)
    log.counts[key]=n
  }
  await click('全部',page.locator('.library'))
  for(const q of ['翻页字牌','day-switch','极光','镜面扭结']){
    await fill('搜索组件',q)
    assert.equal(await chips.count(),reg.search(q).length)
    assert(await chips.count()>0)
    await click('清空搜索')
  }
  step('核对内置清单、分类、中文名和 ID 搜索、缩略图分组')
  await snap('open')
  await click('上新')
  assert.equal(await chips.count(),arrivals.size)
  assert.equal(+await page.locator('.library-heading .count').innerText(),arrivals.size)
  assert.deepEqual(reg.search('上新').map(m=>m.id),all.filter(isArrival).map(m=>m.id))
  assert.equal(reg.search('上新').length,arrivals.size)
  await snap('new')
  await click('光效',page.locator('.library'))
  assert.equal(await chips.count(),all.filter(m=>isArrival(m)&&m.category==='fx').length)
  await fill('搜索组件','极光')
  assert.equal(await chips.count(),1)
  await resize(1024,720)
  assert.deepEqual(await badLayout(),[])
  await snap('narrow')
  await resize(1440,900)
  await click('全部组件')
  assert.equal(await chips.count(),count)
  step('上新清单、分类和关键词组合筛选、返回全部组件通过')
  page.setDefaultTimeout(20000)
  const choose=async m=>{
    const b=button('预览 '+m.name)
    await b.click()
    await page.locator('.active-name').filter({hasText:m.name}).waitFor()
    await wait(140)
    assert.equal(await page.locator('.frame-alert').count(),0,m.id)
  }
  for(const m of all){
    await choose(m)
    const img=button('预览 '+m.name).locator('img')
    const wh=await img.evaluate(async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]})
    assert.deepEqual(wh,[400,250],m.id)
    const frames=[]
    for(const f of [.055,.37,.71,.055]){
      await seek(f*m.defaultDuration)
      frames.push(await hash())
    }
    assert(new Set(frames).size>1,m.id+' failed to move')
    assert.equal(frames[0],frames.at(-1),m.id+' did not seek back exactly')
    assert.deepEqual(await badLayout(),[],m.id)
    log.rows.push({id:m.id,version:m.version,thumbnail:wh,frames})
    if(['text.marker-swipe','ui.hover-dock','fx.liquid-pearl','scene.vinyl-sleeve','scene.chrome-knot','scene.product-window'].includes(m.id)){
      await seek(m.preview.time)
      await snap(m.id)
    }
    store()
  }
  step('每张组件卡片真实加载和预览，时间线前进、回帧与版面检查通过')
  for(const m of all.filter(m=>m.supportedTriggers.some(k=>k!=='time'))){
    await choose(m);await seek(.49*m.defaultDuration)
    const rect=await canvas.boundingBox()
    const move=async(dx,dy)=>{await page.mouse.move(rect.x+rect.width*dx,rect.y+rect.height*dy);await wait(105)}
    const modes=m.supportedTriggers
    if(modes.includes('hover')){
      await move(.22,.29);const a=await hash();await move(.76,.68)
      assert.notEqual(await hash(),a,m.id+' hover')
      log.input.push(m.id+' hover')
    }
    await move(.5,.5)
    if(modes.includes('click')){
      const a=await hash()
      await page.mouse.down();await wait(130)
      const during=await hash()
      await page.mouse.up()
      assert.notEqual(during,a,m.id+' press')
      await canvas.focus();await page.keyboard.down('Enter');await wait(90)
      const key=await hash();await page.keyboard.up('Enter')
      assert.notEqual(key,a,m.id+' keyboard')
      log.input.push(m.id+' press + keyboard')
    }
    if(modes.includes('scroll')){
      const a=await hash()
      await page.mouse.wheel(0,409);await wait(180)
      assert.notEqual(await hash(),a,m.id+' scroll')
      log.input.push(m.id+' scroll')
    }
    await page.mouse.move(4,4);store()
  }
  step('交互预设指针、按下、键盘、滚动触发通过')
  await choose(reg.manifest('text.marker-swipe'))
  await seek(2);const before=await hash()
  await fill('文字','今天试试 VibeMotion');await wait(175)
  assert.notEqual(before,await hash())
  await snap('edited')
  await resize(390,844)
  assert.deepEqual(await badLayout(),[])
  await snap('mobile')
  step('修改中英混排文字和窄屏版面检查通过')
})
