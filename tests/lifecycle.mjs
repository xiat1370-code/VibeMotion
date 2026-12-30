// Switch 4 GPU layers to an all-Canvas scene repeatedly. Keep the same window
// mounted across the test and take post-GC readings after the UI settles.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {start} from '../packages/server/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {at,ensure,pretty} from '../packages/core/paths.mjs'
const server=await start(0),url='http://127.0.0.1:'+server.address().port
const browser=await browserSession(),page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
const data={chrome:browser.version(),rounds:[],errors:[]}
page.on('pageerror',e=>data.errors.push(e.message))
page.setDefaultTimeout(85000)
const session=await page.context().newCDPSession(page)
await session.send('Performance.enable')
async function sample(){
  await page.waitForTimeout(100)
  await session.send('HeapProfiler.collectGarbage')
  const rows=(await session.send('Performance.getMetrics')).metrics
  const m=Object.fromEntries(rows.map(r=>[r.name,r.value]))
  return {nodes:m.Nodes,listeners:m.JSEventListeners,heapMiB:+(m.JSHeapUsedSize/1024**2).toFixed(2),contexts:await page.evaluate(()=>window.ctxChecks)}
}
async function action(name){
  await page.getByRole('button',{name,exact:true}).click()
  await page.waitForTimeout(75)
  assert.equal(await page.locator('.frame-alert').count(),0)
}
await page.addInitScript(()=>{
  const prev=HTMLCanvasElement.prototype.getContext,seen=new WeakSet()
  window.ctxChecks={obtained:0,lost:0}
  HTMLCanvasElement.prototype.getContext=function(...argv){
    const ctx=prev.apply(this,argv)
    if(argv[0]==='webgl2'&&ctx&&!seen.has(ctx)){
      window.ctxChecks.obtained++;seen.add(ctx)
      this.addEventListener('webglcontextlost',()=>window.ctxChecks.lost++,{once:true})
    }
    return ctx
  }
})
try{
  await page.goto(url,{timeout:120000,waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>Number(document.querySelector('.ruler input')?.value)>0)
  await page.getByLabel('预览画质').selectOption('360')
  for(let i=1;i<=10;i++){
    await action('预览 产品环绕')
    for(const n of ['发光轨道','液态玻璃','空间悬浮卡'])await action('叠加 '+n)
    assert.equal(await page.locator('.layer-row').count(),4)
    const during=await sample()
    assert.deepEqual(during.contexts,{obtained:i,lost:i-1})
    await action('预览 粒子解构')
    const immediate=await sample()
    assert.deepEqual(immediate.contexts,{obtained:i,lost:i})
    // Two following commits leave the prior layers panel outside the React
    // alternate tree. The final toast also has a finite life.
    await action('预览 逐字揭示');await action('预览 粒子解构')
    const idle=await sample()
    data.rounds.push({i,during,immediate,idle})
    console.log('cycle',i,immediate.listeners,idle.listeners,idle.nodes,idle.heapMiB)
  }
  await page.locator('.toast').waitFor({state:'detached'})
  data.idle=await sample()
  assert.deepEqual(data.idle.contexts,{obtained:10,lost:10})
  assert.ok(data.rounds.at(-1).idle.listeners<=data.rounds[0].idle.listeners+5)
  assert.ok(data.rounds.at(-1).idle.nodes<=data.rounds[0].idle.nodes+10)
  assert.deepEqual(data.errors,[])
  data.passed=true
  ensure(at('reports'))
  fs.writeFileSync(at('reports/lifecycle.json'),pretty(data))
  console.log('All 10 groups released',data.idle)
}finally{await browser.close();server.closeAllConnections();server.close()}
