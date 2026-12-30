import fs from 'node:fs'
import assert from 'node:assert/strict'
import {at,ensure,pretty} from '../packages/core/paths.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {inspect} from '../packages/registry/index.mjs'
import {validateParams} from '../packages/registry/schema.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {bundle,auditPackage} from '../packages/exporter/source.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'

const report=ensure(at('reports/v2'))
const rows=['glyph-reveal','particle-deconstruct','kinetic-typeset','numeric-counter'].map(id=>inspect('packages/presets/text.'+id+'@1.1.0'))
const browser=await browserSession()
const results=[]
try{
 const view=await openSurface(await bundle(rows),{browser})
 try{
 for(const row of rows){
  const m=row.manifest
  const audit=await auditPackage(row,browser,thumb=>{
    if(process.argv.includes('--thumbnails')){
      const file=at('packages/thumbnails',row.hash+'.png')
      if(!fs.existsSync(file))fs.writeFileSync(file,thumb,{flag:'wx'})
    }
  })
  const p=projectOf(m)
  const isCounter=m.id.endsWith('counter')
  const time=m.id.includes('kinetic')?.72:m.id.includes('particle')?0:1.5
  await view.load(p,896,504)
  if(m.id==='text.glyph-reveal'){
    p.backgroundMode='color'
    await view.load(p,896,504)
    for(const t of [.45,1.5])fs.writeFileSync(at('reports/v2/glyph-new-'+t+'.png'),await view.capture(t))
    p.backgroundMode='transparent'
    await view.load(p,896,504)
    // Intercept Canvas methods only on this disposable test surface.
    const stats=await view.page.evaluate(()=>{
      const ctx=framePlayer.renderFrame(0).getContext('2d')
      const clip=ctx.clip.bind(ctx),fill=ctx.fillText.bind(ctx)
      const s={clip:0,glyphs:[]}
      ctx.clip=(...a)=>{s.clip++;clip(...a)}
      ctx.fillText=(...a)=>{s.glyphs.push(a[0]);fill(...a)}
      framePlayer.renderFrame(.45)
      ctx.clip=clip;ctx.fillText=fill
      return s
    })
    assert.equal(stats.clip,0)
    assert.ok(stats.glyphs.join('').includes('Reveal.'))
    const full=await view.capture(1.5)
    await view.page.evaluate(()=>framePlayer.setParams({mask:true}))
    assert.deepEqual(await view.capture(1.5),full)
  }
  const resultsFor=[]
  for(const [i,font] of m.parameterSchema.font.options.entries()){
   for(const text of isCounter?['AB','万元']:['你好，動效!','Agj QÉç‡f.','e\u0301🌌 42\n全新篇章','超长段落'.repeat(12)]){
     const params=validateParams(m,{...(isCounter?{prefix:text,suffix:'%'}:{text}),
       size:m.parameterSchema.size.max,font:font.value,weight:i%2?300:700,tracking:i%2?m.parameterSchema.tracking.min:21,outline:3,glow:4,shadow:5})
     p.layers[0].params=params
     await view.load(p,640,360)
     const corners=await view.page.evaluate(t=>{
       const el=framePlayer.renderFrame(t),ctx=el.getContext('2d')
       const data=ctx.getImageData(0,0,el.width,el.height).data
       let minX=el.width,minY=el.height,maxX=0,maxY=0,lit=0
       for(let i=3;i<data.length;i+=4)if(data[i]>=160){
         const x=(i>>>2)%el.width,y=Math.floor((i>>>2)/el.width)
         minX=Math.min(minX,x);minY=Math.min(minY,y)
         maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);lit++
       }
       return {minX,minY,maxX,maxY,lit}
     },time)
     assert.ok(corners.lit>20,JSON.stringify({text,corners,key:row.key}))
     if(!m.id.includes('particle'))assert.ok(corners.minX>1&&corners.maxX<638&&corners.minY>1&&corners.maxY<358,JSON.stringify({text,corners,key:row.key}))
     resultsFor.push({text,font:font.value,...corners})
     if(i===0&&text.includes('全新'))fs.writeFileSync(at('reports/v2/'+m.id+'-multiline.png'),await view.capture(time))
   }
  }
  console.log(m.id,resultsFor.length,'passed')
  results.push({audit,metrics:resultsFor})
 }
 }finally{await view.close()}
 fs.writeFileSync(at('reports/v2/text.json'),pretty(results))
}finally{await browser.close()}
