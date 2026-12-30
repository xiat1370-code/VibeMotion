import {browserSession} from '../core/environment.mjs'
import { check } from '../core/paths.mjs'
const html='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:"><canvas></canvas>'
export async function openSurface(code,{cpu=false,browser:provided}={}) {
  const browser=provided||await browserSession({cpu})
  const context=await browser.newContext({viewport:{width:960,height:540},deviceScaleFactor:1,
    permissions:[],serviceWorkers:'block',acceptDownloads:false,offline:true})
  try {
    const faults=[]
    const page=await context.newPage()
    page.on('pageerror',err=>faults.push(err.message))
    page.on('console',msg=>{if(msg.type()==='error')faults.push(msg.text())})
    await context.route('**/*',route=>route.abort())
    await page.setContent(html)
    await page.addScriptTag({content:code})
    const assertClean=()=>check(!faults.length,faults.join(' · ').slice(0,1200),'FRAME_ERROR')
    assertClean()
    return {
      page,
      async load(scene,w=scene.canvasSize.width,h=scene.canvasSize.height) {
        await page.evaluate(async({scene,w,h})=>{
          const c=document.querySelector('canvas')
          globalThis.framePlayer?.dispose()
          c.width=w;c.height=h
          globalThis.framePlayer=await globalThis.VibeMotion.mount(c,scene,{offline:true})
        },{scene,w,h})
        assertClean()
      },
      async capture(time) {
        const data=await page.evaluate(t=>{
          const c=globalThis.framePlayer.renderFrame(t)
          return c.toDataURL('image/png').slice(22)
        },time)
        assertClean()
        const bytes=Buffer.from(data,'base64')
        check(bytes.length>30&&bytes[25]===6,'未收到有效的 RGBA PNG','FRAME_ERROR')
        return bytes
      },
      async close(){await context.close().catch(()=>{});if(!provided)await browser.close().catch(()=>{})}
    }
  } catch(e){await context.close().catch(()=>{});if(!provided)await browser.close().catch(()=>{});throw e}
}

