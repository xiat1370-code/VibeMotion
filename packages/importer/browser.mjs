import fs from 'node:fs'
import {at,check,digest} from '../core/paths.mjs'
import {browserSession} from '../core/environment.mjs'
import {readURL,target,localPermission,originLabel} from './net.mjs'
import {bootPicker} from './probe.mjs'
import {mountSnippet} from './snippet.mjs'
export const view={width:960,height:560}
const placeholder='https://vibemotion.invalid/'
const demo=fs.readFileSync(at('packages','importer','demo.html'))
const esc=o=>JSON.stringify(o).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')
const timeout=(p,m=8000)=>{let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('页面响应超时，请尝试更小的选区或本地源码')),m)})]).finally(()=>clearTimeout(t))}
const quiet=fn=>fn().catch(()=>{})
export async function openPicker({url,local=false,studio,scripts=false,snippet,signal,pool,read=readURL,inventory=false}={}) {
  const remote=!!url
  const start=remote?target(url).href:placeholder
  const onlyOrigin=remote?localPermission(start,local,studio):undefined
  const js=!!(remote&&scripts)
  const offline=!remote&&pool?await pool.lease():undefined
  const browser=offline?.browser||await browserSession({picker:true,cpu:!js})
  let context,closing
  const abort=new AbortController()
  const close=()=>closing??=(async()=>{
    abort.abort()
    if(!offline)return quiet(()=>browser.close())
    if(context)await quiet(()=>context.close())
    offline.release()
  })()
  if(signal?.aborted){await close();throw Error('已取消')}
  signal?.addEventListener('abort',close,{once:true})
  try{
    context=await browser.newContext({viewport:view,deviceScaleFactor:1,permissions:[],acceptDownloads:false,
      locale:'zh-CN',serviceWorkers:'block',ignoreHTTPSErrors:false,bypassCSP:false,javaScriptEnabled:js,
      extraHTTPHeaders:{'DNT':'1'},reducedMotion:'no-preference'})
    if(abort.signal.aborted){await quiet(()=>context.close());throw Error('已取消')}
    const page=await context.newPage()
    page.setDefaultTimeout(6000)
    context.on('page',p=>{if(p!==page)void quiet(()=>p.close())})
    page.on('dialog',d=>void quiet(()=>d.dismiss()))
    page.on('download',d=>void quiet(()=>d.cancel()))
    await context.routeWebSocket('**/*',s=>s.close().catch(()=>{}))
    const kinds=new Set(['document','stylesheet','image','font',...(js?['script','fetch','xhr']:[])])
    let used=0,requests=0,mainError,skipped=0,fingerprint,handoff
    const ready=new Map()
    const keyOf=address=>new URL(address).href.split('#')[0]
    const scriptPolicy=js?"'self' https: 'unsafe-inline'":"'none'"
    const policy=["default-src 'none'","base-uri 'none'","form-action 'none'","frame-src 'none'","object-src 'none'","worker-src 'none'",
      "style-src 'self' 'unsafe-inline' https:","img-src 'self' data: https:","font-src 'self' data: https:","media-src 'none'",
      "script-src "+scriptPolicy,js?"connect-src 'self' https:":"connect-src 'none'","frame-ancestors 'none'"].join('; ')
    const headers={'content-security-policy':policy,'referrer-policy':'no-referrer','permissions-policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=(), display-capture=(), clipboard-read=(), clipboard-write=()'}
    await context.route('**/*',async route=>{
      const req=route.request()
      const doc=req.resourceType()==='document'
      try{
        check(req.method()==='GET'&&kinds.has(req.resourceType())&&req.frame()===page.mainFrame(),'不允许的资源')
        if(!remote){
          check(doc&&req.url()===placeholder&&requests++===0,'离线预览阻止外部资源')
          return await route.fulfill({status:200,headers,contentType:'text/html; charset=utf-8',body:snippet?'<!doctype html><meta charset=utf-8><body></body>':demo})
        }
        check(++requests<=200&&used<24*1024*1024,'本次网页读取已超过 200 个资源或 24 MiB')
        const key=keyOf(req.url())
        const prefetched=doc&&ready.get(key)
        if(prefetched)ready.delete(key)
        const data=prefetched||await read(req.url(),{local:onlyOrigin,signal:abort.signal,timeout:doc?18000:9000,max:doc?3*1024*1024:2*1024*1024,
          account:n=>{used+=n;check(used<=24*1024*1024,'超出网页读取上限')}})
        if(doc){
          check(/^(?:text\/html|application\/xhtml\+xml|image\/svg\+xml)\b/i.test(data.contentType),'需要 HTML 或 SVG 网页，其他内容请改用文件导入')
          mainError=undefined
          if(keyOf(data.url)!==key){
            // Chromium follows a fulfilled HTTP redirect outside this route.
            // A new top-level navigation keeps DNS and every URL check in Node.
            handoff=data.url
            ready.clear()
            ready.set(keyOf(data.url),data)
            return await route.fulfill({status:200,headers,contentType:'text/html',body:'<!doctype html><title>Redirect</title>'})
          }
          fingerprint=digest(data.body)
        }
        // Preserve a publisher's restrictions as a second policy. Neither
        // the remote document nor a redirect can relax the local limits.
        const extra=doc&&data.csp?{'content-security-policy':policy+', '+data.csp}:!doc?{'access-control-allow-origin':'*'}:{}
        await route.fulfill({status:data.status,headers:{...headers,...extra},contentType:data.contentType,body:data.body})
      }catch(e){
        if(doc)mainError=e
        skipped++
        await quiet(()=>route.abort('blockedbyclient'))
      }
    })
    const navigate=async first=>{
      let address=first
      for(let i=0;i<5;i++){
        handoff=undefined
        await page.goto(address,{waitUntil:'domcontentloaded',timeout:32000}).catch(()=>{throw mainError||Error('网页打开失败，请检查地址或改用源码。')})
        if(!handoff)return
        address=handoff
      }
      throw Error('重定向次数过多')
    }
    await navigate(start)
    const session=await context.newCDPSession(page)
    let world
    const create=async()=>{
      const {frameTree}=await session.send('Page.getFrameTree')
      world=(await session.send('Page.createIsolatedWorld',{frameId:frameTree.frame.id,worldName:'VibeMotion Picker'})).executionContextId
    }
    const evaluate=async expression=>{
      const {result,exceptionDetails}=await timeout(session.send('Runtime.evaluate',{expression,contextId:world,
        returnByValue:true,awaitPromise:false,timeout:5500,allowUnsafeEvalBlockedByCSP:false}))
      if(exceptionDetails)throw Error(String(exceptionDetails.exception?.description||exceptionDetails.text).split('\n')[0].slice(0,250))
      return result?.value
    }
    async function init(){await create();await evaluate('('+bootPicker.toString()+')()')}
    await init()
    const notes=snippet?await evaluate('('+mountSnippet.toString()+')('+esc(snippet)+')'):[]
    await page.waitForLoadState('load',{timeout:2800}).catch(()=>{})
    const locationInfo=()=>remote?{address:originLabel(page.url()),fingerprint}:{}
    const scan=async()=>({...await evaluate(inventory?'vmPick.scan(true)':'vmPick.scan()'),...locationInfo(),skipped,notes,view})
    const frame=async()=>({image:'data:image/jpeg;base64,'+(await page.screenshot({type:'jpeg',quality:80,timeout:5000,animations:'allow'})).toString('base64')})
    const action=async op=>{
      const {x,y}=op
      if(op.kind==='frame')return frame()
      if(op.kind==='pick'){
        // Restore the rest state before measuring CSS :hover/:active deltas.
        // Use the chosen handle, as layout may shift after moving the pointer.
        await page.mouse.move(-5,-5)
        const sample=await evaluate('vmPick.pick('+Number(op.id)+')')
        return {...sample,...locationInfo()}
      }
      if(op.kind==='scan')return scan()
      if(op.kind==='scroll'){
        await page.mouse.move(x,y);await page.mouse.wheel(0,op.delta)
        await page.waitForTimeout(110)
      }else if(op.kind==='hover'){await page.mouse.move(x,y);return {}}
      else if(op.kind==='click'){
        await page.mouse.click(x,y)
        await page.waitForTimeout(190)
        if(mainError)throw mainError
        if(handoff)await navigate(handoff)
      }else if(op.kind==='hit')return {hit:await evaluate('vmPick.hit('+x+','+y+')')}
      else if(op.kind==='freeze'||op.kind==='play'){
        const stop=op.kind==='freeze'
        await evaluate('document.getAnimations().slice(0,500).forEach(a=>a.'+(stop?'pause':'play')+'())')
        await evaluate('[...document.querySelectorAll("svg")].forEach(s=>s.'+(stop?'pauseAnimations':'unpauseAnimations')+'())')
      }else throw Error('未知的拾取操作')
      try{return {...await scan(),...await frame()}}
      catch(e){
        if(op.kind!=='click')throw e
        await init()
        return {...await scan(),...await frame()}
      }
    }
    return {close,action,start:async()=>({...await scan(),...await frame()})}
  }catch(e){await close();throw e}
}
