// Timeline replay, aspect ratios, parameter extremes and mixed font fallback.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {at,digest,ensure,json,pretty} from '../packages/core/paths.mjs'
import {registry} from '../packages/registry/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {bundle} from '../packages/exporter/source.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {validateParams} from '../packages/registry/schema.mjs'
import {isArrival} from '../packages/registry/arrivals.mjs'
import {isolated} from './isolated.mjs'
isolated()
const index=registry()
const ids=new Set(json(at('packages/registry/builtin.json')).map(row=>row.key.split('@')[0]))
const fresh=index.current.filter(m=>ids.has(m.id)&&isArrival(m))
assert(fresh.length>=30)
const browser=await browserSession()
const surface=await openSurface(await bundle(fresh.map(m=>index.resolve(m.id))),{browser})
const results=[],faults=[]
ensure(at('reports','typography'))
try{
  for(const m of fresh){
    const proj=projectOf(m)
    try{
      await surface.load(proj,480,270)
      const varied=await surface.page.evaluate(async({d,mid})=>{
        const player=globalThis.framePlayer
        const render=s=>player.renderFrame(s*d).toDataURL()
        const points=[.125,.392,.637,.893]
        const normal=points.map(t=>render(t*.1))
        await player.setParams({speed:.1})
        const slow=points.map(render)
        await player.setParams({speed:1})
        const src=Array.from({length:25},(_,i)=>(i+.113)/25)
        const sequence=src.map(render)
        const reverse=src.slice().reverse().map(render).reverse()
        return {tenPercent:slow.every((v,i)=>v===normal[i]),reverse:sequence.every((v,i)=>v===reverse[i]),distinct:new Set(sequence).size}
      },{d:m.defaultDuration,mid:m.preview.time})
      assert(varied.reverse&&varied.distinct>1,'reverse seek or motion')
      assert(varied.tenPercent,'0.1x frame differs from the corresponding point at normal speed')
      const mixed={}
      for(const [k,p] of Object.entries(m.parameterSchema)){
        if(p.type==='text'&&k!=='values'){
          const v=k==='labels'?'邮件/Audio/镜头/画笔/点亮':'南京 2026，New Wave · 风与云'
          mixed[k]=Array.from(v).slice(0,p.maxLength||32).join('').trim()
        }
      }
      const sizes=[]
      for(const [w,h] of [[432,432],[360,640],[768,432]]){
        const scene=projectOf(m,validateParams(m,mixed))
        scene.canvasSize={width:w,height:h}
        await surface.load(scene,w,h)
        const ink=await surface.capture(m.preview.time)
        const stats=await surface.page.evaluate(()=>{
          const c=document.querySelector('canvas'),w=c.width,h=c.height
          const data=c.getContext('2d').getImageData(0,0,w,h).data
          let visible=0,edges=0
          for(let j=0;j<w*h;j++){
            if(data[4*j+3]<20)continue
            visible++
            if(j%w===0||j%w===w-1||j<w||j>=w*(h-1))edges++
          }
          return {visible,edges}
        })
        assert(stats.visible>0,'empty aspect-ratio preview')
        if(m.category==='text')assert.equal(stats.edges,0,'text touches canvas boundary')
        if(w===768&&Object.keys(mixed).length)fs.writeFileSync(at('reports','typography',m.id+'.png'),ink)
        sizes.push({w,h,...stats,sha256:digest(ink)})
      }
      for(const bound of ['min','max']){
        const args=Object.fromEntries(Object.entries(m.parameterSchema).filter(([k,p])=>p.type==='number'&&k!=='speed').map(([k,p])=>[k,p[bound]]))
        await surface.load(projectOf(m,validateParams(m,args)),480,270)
        for(const t of [0,.43,.862,1])await surface.capture(t*m.defaultDuration)
      }
      results.push({key:m.id,...varied,mixed:Object.keys(mixed).length,sizes})
      console.log(m.id,varied.distinct,varied.tenPercent?'slow OK':'check slow frame')
    }catch(e){
      faults.push({id:m.id,error:e.message.slice(0,350)})
      console.log('FAIL',m.id,e.message.slice(0,200))
    }
    fs.writeFileSync(at('reports','v3-frames.json'),pretty({results,faults}))
  }
  assert.deepEqual(faults,[])
}finally{await surface.close();await browser.close()}
