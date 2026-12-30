// An editable, self-contained example for the new library. No downloaded artwork.
import {testStudio} from './v2-browser.mjs'
import {registry} from '../packages/registry/index.mjs'
import {makeLayer,projectOf} from '../packages/renderer/project.mjs'
import {sampleCurve} from '../packages/renderer/math.mjs'
import {at,pretty} from '../packages/core/paths.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {isolated} from './isolated.mjs'
isolated()
const lib=registry()
const make=(id,uid,start,end,params,options={})=>({
  ...makeLayer(lib.manifest(id+'@1.0.0'),uid,end-start,params),start,end,...options
})
const project=projectOf(lib.manifest('scene.sunset-pass@1.0.0'))
project.name='山野日记 · 落日片头'
project.timeline={duration:8,fps:30}
const zoom=1.44
const sun=Array.from({length:41},(_,i)=>{
  const t=i/40
  const k=sampleCurve('scroll',t).scroll
  return {t,x:(133-264*k)*zoom/(92*4.55),y:(-148+210*k)*zoom/(92*2.56),press:0,scroll:0}
})
project.layers=[
  make('scene.sunset-pass','landscape',0,8,{birds:6,trees:37,radius:72,sky:'#68488C',near:'#191729'},{scale:zoom,motion:{trigger:'timeline'}}),
  make('fx.lens-flare','sunlight',0,8,{range:92,twist:-7,gain:75,hue:'#FFAE66',echo:'#FE9F5C',halo:113,streak:514,ghosts:5},
    {triggerCurve:sun,motion:{trigger:'timeline'},tracks:{opacity:[{at:0,value:.26,ease:'smooth'},{at:.28,value:.65,ease:'smooth'},{at:.56,value:.44,ease:'smooth'},{at:.79,value:0}]}}),
  make('text.name-strap','location',4,8,{text:'暮色山径',subtitle:'DAY 01    /    18:42',size:76,subsize:31,width:512,panel:'#241C32',ink:'#FFF7DD',tag:'#FF9559',round:7},
    {position:{x:-29,y:26},scale:.72}),
  make('text.marker-swipe','title',.38,4.25,{text:'追着落日跑',size:176,paper:'#FFEDB8',ink:'#2B1C31',stroke:'#FF7B4A',angle:-5,sketch:47},
    {position:{x:0,y:8},scale:.83,motion:{exit:'up',release:.52},tracks:{scale:[{at:0,value:.76,ease:'out'},{at:.65,value:.86,ease:'smooth'},{at:1,value:.87}]}})
]
await testStudio('v3-arrival-project',async({page,field,click,fill,hash,seek,http,snap,wait,button,step,canvas})=>{
  const file=await http('collection',{op:'share',project})
  assert.deepEqual(file.packages,[])
  assert.equal(Object.keys(file.versions).length,4)
  assert.deepEqual(file.project.assets,{})
  await page.evaluate(bytes=>{
    const drop=new DataTransfer()
    drop.items.add(new File([bytes],'Sunset.vibemotion',{type:'application/octet-stream'}))
    document.querySelector('.app').dispatchEvent(new DragEvent('drop',{dataTransfer:drop,bubbles:true,cancelable:true}))
  },pretty(file))
  await button('另存并打开').waitFor()
  // This fixture has only built-in version references and no external assets.
  assert.equal(await field('确认项目授权').count(),0)
  await click('另存并打开')
  await button('保存项目').waitFor()
  await page.mouse.move(2,2)
  await wait(360)
  const frames=[]
  for(const t of [.14,1.68,3,4.9,6.3,7.8]){
    await seek(t)
    await wait(80)
    frames.push(await hash())
    if([3,6.3].includes(t)){
      fs.writeFileSync(at('reports',t===3?'Sunset-title.png':'Sunset-caption.png'),Buffer.from(await canvas.evaluate(c=>c.toDataURL().split(',')[1]),'base64'))
    }
  }
  assert.equal(new Set(frames).size,frames.length)
  await seek(3);assert.equal(await hash(),frames[2])
  await click('图层')
  assert.equal(await page.locator('.layer-row').count(),4)
  await page.locator('.layer-label').filter({hasText:'手绘划重点'}).first().click()
  await click('参数')
  await seek(3);await wait(250)
  assert.equal(await field('文字').inputValue(),'追着落日跑')
  await snap('title')
  const original=await hash()
  await fill('文字','改成你的标题');await wait(220)
  assert.notEqual(await hash(),original)
  await page.keyboard.press('Control+z');await wait(220)
  assert.equal(await hash(),original)
  assert.equal(await page.locator('.frame-alert').count(),0)
  fs.writeFileSync(at('reports','Sunset.vibemotion'),pretty(file))
  step('四个新组件组合、八秒时间线、离线光源路径、关键帧、另存、回拖、中文改字与撤销通过')
},{width:1536,height:960})
