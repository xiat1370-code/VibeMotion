// Compare a paused interactive player (the whole Studio bundle) with individual
// exports from another process. All effects use the exact same timeline samples.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {PNG} from 'pngjs'
import {at,json,pretty,digest,uid,ensure} from '../packages/core/paths.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {registry} from '../packages/registry/index.mjs'
import {studioBundle} from '../packages/exporter/source.mjs'
import {alphaStats,decodeFrame} from '../packages/exporter/encoder.mjs'
import {diffAlpha,edgeError} from '../packages/exporter/verify.mjs'
import {enqueue,waitJob} from '../packages/exporter/queue.mjs'
import {projectOf,makeLayer} from '../packages/renderer/project.mjs'
import {plate,uri,modelUri} from './fixtures.mjs'
const reg=registry(),run=uid().slice(0,8)
const browser=await browserSession()
const page=await browser.newPage({offline:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const format={width:640,height:360,fps:25,duration:.4}
const result={run,started:new Date().toISOString(),chrome:browser.version(),settings:format,pairs:[],special:[]}
ensure(at('reports'))
const schedule=(title,scene,type,options={})=>enqueue(scene,{...format,format:type,...options},'local/exports/media-'+run+'/'+title+'-'+type)
async function submit(title,scene,type,options={},ticket=schedule(title,scene,type,options)){
  const job=await waitJob(ticket.id)
  assert.equal(job.status,'completed',JSON.stringify(job))
  const report=json(path.join(job.output,'report.json'))
  assert.equal(report.actual.frames,ticket.total)
  assert.equal(report.actual.width,format.width)
  assert.equal(report.actual.height,format.height)
  if(type!=='mp4'){
    assert.ok(report.samples.some(f=>f.alpha.clear&&f.alpha.partial&&f.alpha.solid),title+' alpha coverage')
    assert.ok(report.samples.every(f=>f.alphaDelta.max<=2))
  }
  return {job,report,scene:json(path.join(job.output,'project.json'))}
}
async function mount(project){
  await page.evaluate(async project=>{
    globalThis.preview?.dispose()
    const c=document.querySelector('canvas')
    c.width=project.canvasSize.width;c.height=project.canvasSize.height
    globalThis.preview=await window.VibeMotion.mount(c,project)
    preview.pause()
  },project)
}
async function capture(t){
  const frame=await page.evaluate(t=>{
    preview.setTime(t)
    return document.querySelector('canvas').toDataURL().slice(22)
  },t)
  return PNG.sync.read(Buffer.from(frame,'base64')).data
}
const raw=(dir,n)=>PNG.sync.read(fs.readFileSync(path.join(dir,'frame_'+String(n).padStart(6,'0')+'.png'))).data
const shorten=({job,report})=>({file:job.file,actual:job.actual,seconds:job.timings.total,sha256:report.sha256,warnings:report.warnings})
function differences(a,b){
  let changed=0,max=0,total=0
  for(let i=0;i<a.length;i+=4){
    let pixel=0
    for(let c=0;c<3;c++)pixel=Math.max(pixel,Math.abs(a[i+c]-b[i+c]))
    if(pixel>8)changed++
    max=Math.max(max,pixel);total+=pixel
  }
  return {over8:changed,max,meanMax:total/(a.length/4)}
}
try{
  await page.setContent('<!doctype html><canvas></canvas>')
  await page.addScriptTag({content:await studioBundle(reg)})
  const pins=json(at('packages/registry/builtin.json'))
  assert.ok(pins.length>=54)
  assert.ok(new Set(pins.map(v=>v.key.split('@')[0])).size>=42)
  assert.equal(new Set(pins.map(v=>v.key)).size,pins.length)
  assert.deepEqual(new Set(pins.map(v=>v.key)),new Set(reg.rows.keys()))
  const pending=pins.map(({key})=>{
    const m=reg.manifest(key),scene=projectOf(m),title=m.id+'-'+m.version
    return {key,scene,title,png:schedule(title,scene,'png'),mov:schedule(title,scene,'prores4444')}
  })
  for(const {key,scene,title,png,mov} of pending){
    const seq=await submit(title,scene,'png',{},png)
    const movie=await submit(title,scene,'prores4444',{},mov)
    assert.deepEqual(seq.scene,movie.scene)
    assert.equal(seq.report.sha256,movie.report.sha256)
    const test={key,png:shorten(seq),mov:shorten(movie),frames:[],comparison:[]}
    await mount(seq.scene)
    // Scrub from the end. No asset should require playing every preceding frame.
    for(let n=seq.job.total-1;n>=0;n--){
      const t=n/format.fps
      const live=await capture(t)
      const png=raw(seq.job.file,n)
      const equal=png.equals(live)
      assert.equal(equal,true,key+' #'+n+' live/export mismatch '+JSON.stringify(differences(live,png)))
      test.frames.push({n,t,rgba:digest(png),identical:equal})
      const decoded=decodeFrame(movie.job.file,n)
      const delta=diffAlpha(png,decoded)
      assert.ok(delta.max<=2)
      const edges=[[0,0,0],[255,255,255],[28,132,209]].map(bg=>edgeError(png,decoded,bg))
      assert.ok(edges.every(s=>s.mean<3))
      test.comparison.push({n,delta,edges,alpha:alphaStats(decoded)})
    }
    assert.ok(new Set(test.frames.map(f=>f.rgba)).size>1)
    result.pairs.push(test)
    console.log(key,seq.job.total,'RGBA frames exact, ProRes alpha max',Math.max(...test.comparison.map(c=>c.delta.max)))
    fs.writeFileSync(at('reports','media-progress.json'),pretty(result))
  }
  const glass=projectOf(reg.manifest('ui.liquid-glass-card'))
  glass.assets.backdrop={name:'plate.png',license:'generated',uri:uri('image/png',plate())}
  glass.backgroundMode='image'
  const transparent=await submit('glass-plate-removed',glass,'png')
  const bare=result.pairs.find(row=>row.key===reg.resolve('ui.liquid-glass-card').key).png.file
  assert.equal(transparent.scene.backgroundMode,'transparent')
  for(let n=0;n<transparent.job.total;n++)assert.ok(raw(bare,n).equals(raw(transparent.job.file,n)))
  const refraction=await submit('glass-plate',glass,'mp4')
  assert.equal(refraction.scene.backgroundMode,'image')
  glass.layers[0].params.refract=0
  const flat=await submit('glass-flat',glass,'mp4')
  const differencesWithPlate=differences(decodeFrame(refraction.job.file,5),decodeFrame(flat.job.file,5))
  assert.ok(differencesWithPlate.over8>2500)
  const plateRemoved=structuredClone(transparent.scene)
  plateRemoved.layers[0].params.refract=0
  await mount(plateRemoved)
  assert.ok((await capture(5/format.fps)).equals(raw(bare,5)))
  result.glass={removed:shorten(transparent),transparentAllFramesEqual:true,refraction:shorten(refraction),flat:shorten(flat),differencesWithPlate}
  console.log('glass',differencesWithPlate)
  const object=projectOf(reg.manifest('scene.product-orbit'))
  object.assets.model={name:'octahedron.glb',license:'generated',uri:modelUri()}
  object.layers.push(makeLayer(reg.manifest('fx.luminous-rings'),'ring',object.timeline.duration))
  object.layers.push(makeLayer(reg.manifest('ui.liquid-glass-card'),'coat',object.timeline.duration))
  const tri=await submit('three-shared-gpu',object,'prores4444')
  await mount(tri.scene)
  const mixed=await capture(.2)
  const exact=diffAlpha(mixed,decodeFrame(tri.job.file,5))
  assert.ok(exact.max<=2)
  result.special.push({...shorten(tri),visibleWebGLLayers:3,model:'octahedron',decodedAlpha:exact})
  object.layers[0].visible=object.layers[1].visible=object.layers[2].visible=false
  object.layers.push(makeLayer(reg.manifest('text.glyph-reveal'),'cpu',object.timeline.duration))
  const cpu=await submit('hidden-webgl',object,'png',{cpu:true})
  assert.equal(cpu.report.settings.cpu,true)
  result.special.push({...shorten(cpu),hiddenWebGLLayers:3,cpu:true})
  assert.deepEqual(errors,[])
  result.passed=true;result.finished=new Date().toISOString()
  fs.writeFileSync(at('reports','media.json'),pretty(result))
  console.log('all media checks passed')
}finally{await browser.close()}
