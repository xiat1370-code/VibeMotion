import assert from 'node:assert/strict'
import {start} from '../packages/server/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {at,ensure,pretty,digest} from '../packages/core/paths.mjs'
import {isolated} from './isolated.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'

export async function testStudio(tag,run,{width=1440,height=900}={}){
  isolated()
  const output=ensure(at('reports'))
  const service=await start(0)
  const origin='http://127.0.0.1:'+service.address().port
  const errors=[]
  const browser=await browserSession()
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',locale:'zh-CN',acceptDownloads:true})
  page.setDefaultTimeout(12000)
  const button=(name,w=page)=>w.getByRole('button',{name,exact:true})
  const field=(name,w=page)=>w.getByLabel(name,{exact:true})
  const click=async (n,w)=>button(n,w).click()
  const fill=async (name,text,w)=>{const el=field(name,w);await el.fill(String(text));await el.blur()}
  const canvas=page.locator('.canvas-wrap canvas')
  const hash=async()=>digest(await canvas.evaluate(el=>el.toDataURL()))
  const steps=[]
  const step=x=>{console.log('✓',x);steps.push(x)}
  const snap=async name=>{await wait(100);await page.screenshot({path:path.join(output,tag+'-'+name+'.png')})}
  const dialog=page.locator('dialog')
  const seek=async s=>{await field('时间轴定位').evaluate((el,time)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,time)
      el.dispatchEvent(new Event('input',{bubbles:true}))
    },s);await wait(70)}
  const data=async()=>page.evaluate(()=>globalThis.__testPlayer?.project)
  const resize=async(width,height)=>{await page.setViewportSize({width,height});await wait(180)}
  const badLayout=async()=>page.evaluate(()=>[...document.querySelectorAll('.stage-toolbar,.topbar,.inspector,.library,.timeline,.transport,.dialog-body,.dialog-frame,.viewport,.fields,.field-row,main,.import-shell')]
      .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
  const visit=async()=>{
    await page.goto(origin,{timeout:90000,waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>document.querySelector('.canvas-wrap canvas')&&Number(document.querySelector('.ruler input')?.value)>0,undefined,{timeout:45000})
    await page.waitForTimeout(150)
  }
  page.on('pageerror',e=>errors.push(String(e.message)))
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource:'))errors.push(m.text().slice(0,300))})
  const http=async(route,body)=>{
    const response=await fetch(origin+'/api/'+route,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-VibeMotion':'studio'},body:JSON.stringify(body)})
    const value=await response.json()
    if(!response.ok)throw Error(value.error||'HTTP '+response.status)
    return value
  }
  try {
    await visit()
    await run({page,origin,button,field,click,fill,hash,canvas,step,snap,dialog,seek,data,resize,badLayout,visit,http,browser,output,wait})
    assert.deepEqual(errors,[])
    fs.writeFileSync(path.join(output,tag+'.json'),pretty({passed:true,version:browser.version(),steps,errors}))
  }catch(e){
    console.error(errors)
    await snap('error').catch(()=>{})
    throw e
  }finally{await browser.close();service.closeAllConnections();service.close()}
}
