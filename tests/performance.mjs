import fs from 'node:fs'
import assert from 'node:assert/strict'
import {start} from '../packages/server/index.mjs'
import {registry} from '../packages/registry/index.mjs'
import {at,ensure,pretty,digest,json} from '../packages/core/paths.mjs'
import {browserSession,run} from '../packages/core/environment.mjs'
const server=await start(0),url='http://127.0.0.1:'+server.address().port
const catalog=registry()
const ids=new Set(json(at('packages/registry/builtin.json')).map(r=>r.key.split('@')[0]))
const rows=catalog.current.filter(m=>ids.has(m.id))
assert.equal(rows.length,ids.size)
assert.ok(rows.length>=42)
const report={started:new Date().toISOString(),measurements:[],memory:[],errors:[],warnings:[]}
const mb=v=>+(v/1048576).toFixed(2)
const gpu=()=>{
  try{
    const [vram,gpuPercent]=run('nvidia-smi',['--query-gpu=memory.used,utilization.gpu','--format=csv,noheader,nounits']).toString().split('\n')[0].split(',').map(Number)
    return {vramMiB:vram,gpuPercent}
  }catch{return null}
}
report.gpuBeforeChrome=gpu()
report.method='Chrome headless. Count changes to the timeline aria-valuetext after each full stage draw. JS heap from CDP Performance, GPU readings for the whole adapter via nvidia-smi. Explicit GC only outside timing windows.'
ensure(at('reports','screenshots'))
let browser
try {
  browser=await browserSession()
  report.chrome=browser.version()
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  page.setDefaultTimeout(12000)
  const session=await page.context().newCDPSession(page)
  await session.send('Performance.enable')
  await page.addInitScript(()=>{
    const stats=globalThis.contextStats={created:0,lost:0,peak:0}
    const original=HTMLCanvasElement.prototype.getContext
    const seen=new WeakSet()
    HTMLCanvasElement.prototype.getContext=function(...args){
      const ctx=original.apply(this,args)
      if(args[0]==='webgl2'&&ctx&&!seen.has(ctx)){
        seen.add(ctx);stats.created++;stats.peak=Math.max(stats.peak,stats.created-stats.lost)
        this.addEventListener('webglcontextlost',()=>stats.lost++,{once:true})
      }
      return ctx
    }
  })
  const metrics=async()=>{
    const data=Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]))
    return {heapMiB:mb(data.JSHeapUsedSize),nodes:data.Nodes,listeners:data.JSEventListeners}
  }
  const active=async()=>await page.evaluate(()=>globalThis.contextStats)
  const snap=async label=>{
    await page.waitForTimeout(240)
    await session.send('HeapProfiler.collectGarbage')
    const details={label,...await metrics(),contexts:await active(),gpu:gpu()}
    console.log(label,details.heapMiB,'MiB heap',details.contexts)
    report.memory.push(details)
    return details
  }
  const button=name=>page.getByRole('button',{name,exact:true})
  const select=async m=>{
    await button('预览 '+m.name).click()
    await page.locator('.active-name').filter({hasText:m.name}).waitFor()
    await page.waitForTimeout(95)
    assert.equal(await page.locator('.frame-alert').count(),0,(await page.locator('.frame-alert').allTextContents()).join())
  }
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text());if(e.type()==='warning'&&/WebGL|context lost/i.test(e.text()))report.warnings.push(e.text().slice(0,180))})
  await page.goto(url,{timeout:120000,waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>Number(document.querySelector('.ruler input')?.value)>0)
  await page.getByLabel('预览画质').selectOption('full')
  await page.waitForFunction(()=>document.querySelector('.canvas-wrap canvas')?.width===1920)
  await snap('initial')
  const measure=async(m,quality)=>{
    await select(m)
    await button('暂停').waitFor()
    await page.waitForTimeout(440)
    const reading=page.evaluate(duration=>new Promise(resolve=>{
      const times=[]
      const ruler=document.querySelector('.ruler input'),c=document.querySelector('.canvas-wrap canvas')
      const watch=new MutationObserver(()=>{times.push(performance.now())})
      watch.observe(ruler,{attributes:true,attributeFilter:['aria-valuetext']})
      const start=performance.now()
      setTimeout(()=>{
        watch.disconnect()
        const elapsed=performance.now()-start
        const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
        resolve({width:c.width,height:c.height,frames:times.length,ms:+elapsed.toFixed(2),
          fps:+(times.length*1000/elapsed).toFixed(2),p95ms:+(gaps[Math.floor(gaps.length*.95)]||0).toFixed(2)})
      },duration)
    }),2200)
    await page.waitForTimeout(1150)
    const adapter=gpu()
    const timing=await reading
    const entry={id:m.id,quality,...timing,...await metrics(),gpu:adapter}
    assert.equal(entry.height,quality==='full'?1080:+quality)
    assert.equal(entry.width,quality==='full'?1920:640)
    assert.ok(entry.frames>1)
    report.measurements.push(entry)
    console.log(entry.id,entry.height+'p',entry.fps,'fps')
    await button('暂停').click()
  }
  for(const m of rows)await measure(m,'full')
  await page.getByLabel('预览画质').selectOption('360')
  for(const m of rows.filter(m=>['fx.energy-beam','fx.particle-flow','text.particle-deconstruct','ui.liquid-glass-card','scene.product-orbit'].includes(m.id)))await measure(m,'360')
  if(await button('关闭自动预览').isVisible())await button('关闭自动预览').click()
  await select(rows[0])
  let previous=await snap('warm')
  // Adjacent WebGL presets swap leases on a single existing context.
  const groups=rows.filter((r,i)=>r.renderer!=='canvas2d'&&(!i||rows[i-1].renderer==='canvas2d')).length
  assert.ok(groups>0)
  for(let i=0;i<3;i++){
    for(const m of rows)await select(m)
    await select(rows[0])
    const cycle=await snap('cycle-'+(i+1))
    assert.equal(cycle.contexts.created,cycle.contexts.lost)
    assert.equal(cycle.contexts.created-previous.contexts.created,groups)
    previous=cycle
  }
  await select(rows.find(r=>r.id==='scene.product-orbit'))
  for(const name of ['发光轨道','液态玻璃','空间悬浮卡']){
    await button('叠加 '+name).click();await page.waitForTimeout(185)
  }
  assert.equal(await page.locator('.layer-row').count(),4)
  assert.equal(await page.locator('.frame-alert').count(),0)
  const mixed=await snap('four-gpu-layers')
  assert.equal(mixed.contexts.created-mixed.contexts.lost,1)
  await select(rows[0])
  const end=await snap('returned-to-canvas')
  assert.equal(end.contexts.created,end.contexts.lost)
  assert.equal(end.contexts.created,previous.contexts.created+1)
  assert.equal(end.contexts.peak,1)
  assert.deepEqual(report.errors,[])
  await browser.close()
  report.gpuAfterChrome=gpu()
  browser=await browserSession({cpu:true})
  const fallback=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
  fallback.setDefaultTimeout(85000)
  fallback.on('pageerror',e=>report.errors.push(e.message))
  await fallback.goto(url,{timeout:120000,waitUntil:'domcontentloaded'})
  await fallback.waitForFunction(()=>Number(document.querySelector('.ruler input')?.value)>0)
  const pick=name=>fallback.getByRole('button',{name:'预览 '+name,exact:true}).click()
  await pick('液态玻璃')
  const err=fallback.locator('.frame-alert.error')
  await err.waitFor()
  report.noWebGL=await err.innerText()
  assert.match(report.noWebGL,/WebGL 2/)
  await fallback.screenshot({path:at('reports/screenshots/no-webgl.png')})
  await pick('逐字揭示')
  await err.waitFor({state:'detached'})
  const picture=async()=>digest(await fallback.locator('.canvas-wrap canvas').evaluate(c=>c.toDataURL()))
  const initial=await picture()
  await fallback.getByRole('button',{name:'重播',exact:true}).click()
  await fallback.waitForTimeout(340)
  assert.notEqual(initial,await picture())
  report.canvasRecovered=true
  assert.deepEqual(report.errors,[])
  report.passed=true
  fs.writeFileSync(at('reports','performance.json'),pretty(report))
  console.log('resource release and CPU recovery OK')
}finally{
  await browser?.close()
  server.closeAllConnections();server.close()
}
