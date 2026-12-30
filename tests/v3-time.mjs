import assert from 'node:assert/strict'
import {testStudio} from './v2-browser.mjs'
import {projectOf,resizeDuration,outputSelection,makeLayer} from '../packages/renderer/project.mjs'
import {registry} from '../packages/registry/index.mjs'
import {writeKey,evaluate,sourceTime,timeOfKey} from '../packages/renderer/motion.mjs'
import {bundle,makeSource} from '../packages/exporter/source.mjs'
import {freezeJob} from '../packages/exporter/render.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'
import {digest} from '../packages/core/paths.mjs'
await testStudio('v3-time',async({page,hash,field,click,fill,step,seek,snap,wait,browser,dialog})=>{
  const lib=registry(),glass=lib.resolve('ui.liquid-glass-card@1.1.0'),project=projectOf(glass.manifest)
  assert.equal(project.timeline.duration,4)
  let l=project.layers[0]
  l=writeKey(writeKey(l,'rotation',0,-10), 'rotation',.8,30,'smooth')
  project.layers=[l]
  const sample=(layer,t)=>evaluate(layer,t,glass.manifest.parameterSchema)
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
  const extended=resizeDuration(project,12),loop=extended.layers[0]
  for(let i=0;i<360;i++){
    const time=i/30,base=(i%120)/30
    const orig=sample(l,base),copy=sample(loop,time)
    close(orig.phase,copy.phase);close(orig.t,copy.t);close(orig.layer.rotation,copy.layer.rotation)
  }
  close(timeOfKey(loop,.3,9),9.2)
  close(sourceTime(resizeDuration(project,12,'hold').layers[0],7.5),1)
  close(sourceTime(resizeDuration(project,12,'pingpong').layers[0],7.5),.125)
  close(sourceTime(resizeDuration(project,12,'stretch').layers[0],7.5),.625)
  const short=resizeDuration(project,1.5)
  assert.deepEqual(resizeDuration(short,4).layers,project.layers)
  step('360 帧时间、指针相位和旋转关键帧，四种延长方式，缩短后恢复')
  await click('预览 液态玻璃');await click('加载折射试片');await wait(350)
  await page.mouse.move(1,1)
  await seek(1.25);const orig=await hash()
  await click('时长与帧率');await fill('方案时长',12)
  assert.equal(await field('时长调整方式').inputValue(),'loop')
  await snap('duration');await click('应用设置')
  await page.locator('.cycle-mark').first().waitFor()
  assert.equal(await page.locator('.cycle-mark').count(),2)
  for(const t of [1.25,5.25,9.25]){await seek(t);assert.equal(await hash(),orig)}
  await snap('loop')
  step('实际工作台 4 秒改 12 秒，三轮同一时刻液态玻璃像素完全一致')
  await click('区间循环');await fill('区间起点',4.5);await fill('区间终点',6)
  await page.keyboard.press('Escape')
  await click('叠加 能量光束');await click('单独预览');await click('导出')
  assert.equal(await field('导出图层').inputValue(),'one')
  await field('导出时间范围').selectOption('range')
  assert.match(await dialog.innerText(),/45 帧/)
  await snap('export');await click('取消')
  await click('源码')
  assert.equal(await field('源码图层范围').inputValue(),'one')
  await field('源码时间范围').selectOption('area');await field('代码内容').selectOption('config')
  const config=await page.locator('.code-panel pre').innerText()
  assert.ok(config.includes('fx.energy-beam')&&!config.includes('ui.liquid-glass-card'));assert.match(config,/"duration": 1\.5/)
  step('独览导出默认只选当前层，工作区 1.5 秒 45 帧，独立源码范围一致')
  extended.layers.push(makeLayer(lib.manifest('text.numeric-counter@1.1.0'),'other',12))
  const job=freezeJob(extended,{range:[3.75,6],layerUid:l.uid,width:320,height:180,format:'png'})
  assert.equal(job.scene.layers.length,1);assert.equal(job.settings.duration,2.25)
  const clip=outputSelection(extended,l.uid,[3.75,6])
  const code=await makeSource(clip)
  assert.equal(code.rows.length,1)
  const surface=await openSurface(await bundle([glass]),{browser})
  try{
    await surface.load({...extended,layers:[loop]},320,180)
    const frames=[]
    for(let n=0;n<35;n++)frames.push(digest(await surface.capture(3.75+n/16)))
    await surface.load(job.scene)
    for(let n=0;n<35;n++)assert.equal(digest(await surface.capture(n/16)),frames[n])
  }finally{await surface.close()}
  step('跨越循环边界的选区，离线逐帧比对 35 张玻璃 PNG 一致')
})
