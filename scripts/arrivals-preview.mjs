// Reproducible silent contact reel, using exactly the pinned Studio renderers.
// Run from the source tree. No imports, user library, media assets or network access.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {at,ensure,json,pretty} from '../packages/core/paths.mjs'
import {locate} from '../packages/core/environment.mjs'
import {arrivals} from '../packages/registry/arrivals.mjs'
import {inspect,stockIndex} from '../packages/registry/index.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {bundle} from '../packages/exporter/source.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'

const selection=[
  ['片头与包装','scene.chrome-knot text.ribbon-type fx.spectrum-prism text.color-extrude fx.confetti-fall scene.vinyl-sleeve'],
  ['文字与字幕','text.split-flap text.neon-trace text.marker-swipe text.wave-slice text.signal-decode text.name-strap'],
  ['交互与反馈','ui.hover-dock ui.day-switch ui.paper-send ui.voice-capsule fx.liquid-pearl ui.notice-stack'],
  ['光效与空间','fx.ridge-grid fx.aurora-veil fx.warp-field fx.firework-bloom fx.lens-flare scene.sunset-pass'],
  ['场景与数据','scene.lunar-atlas scene.flight-path scene.petal-clock ui.type-loupe ui.progress-dial scene.product-window']
]
const pages=selection.map(([title,list])=>({title,ids:list.split(' ')}))
const pins=json(stockIndex).filter(p=>arrivals.has(p.key))
const packs=pins.map(p=>{
  const row=inspect(p.dir)
  assert.equal(row.key,p.key)
  assert.equal(row.hash,p.sha256)
  return row
})
const ids=pages.flatMap(p=>p.ids)
assert.equal(ids.length,arrivals.size)
assert.deepEqual(new Set(ids),new Set(packs.map(p=>p.manifest.id)))
const fps=30,frames=132,folder=ensure(at('reports','catalog-42'))
const stills=process.argv.includes('--stills')
const file=path.join(folder,'VibeMotion-30.mp4')
if(!stills&&fs.existsSync(file))throw Error('Keep the existing reel. Choose a new output name before rendering again.')
const surface=await openSurface(await bundle(packs))
const {page}=surface
let encoder,exit,problem
const log=[]
try{
  await page.evaluate(()=>{
    const canvas=document.querySelector('canvas')
    canvas.width=1920
    canvas.height=1080
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    const sans='"VM Grotesk", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif'
    const label=(value,x,y,size,tint,weight=500,align='left')=>{
      ctx.font=weight+' '+size+'px '+sans
      ctx.fillStyle=tint
      ctx.textAlign=align
      ctx.textBaseline='middle'
      ctx.fillText(value,x,y)
    }
    const purple='#BBA2FF',ink='#FAF9FF',muted='#ABA9BB'
    const pad=n=>String(n).padStart(2,'0')
    const logo=[new Path2D('M1 6Q0 3 4 3h5q2 0 3 3l6 14-7 8Z'),new Path2D('M11 25 21 4h8L18 27q-3 5-7-2M22 23 31 3h6L26 23Z')]
    let samples=[]
    globalThis.resetSheet=async items=>{
      for(const item of samples)item.player.dispose()
      samples=[]
      for(const item of items){
        const target=document.createElement('canvas')
        target.width=576;target.height=324
        samples.push({...item,player:await VibeMotion.mount(target,item.project,{offline:true})})
      }
      await document.fonts.ready
    }
    globalThis.drawSheet=({title,n,progress})=>{
      ctx.fillStyle='#101015';ctx.fillRect(0,0,1920,1080)
      ctx.save()
      ctx.translate(64,49);ctx.scale(1.48,1.48)
      ctx.fillStyle='#D2C1FF';ctx.fill(logo[0]);ctx.fillStyle='#AE8BFF';ctx.fill(logo[1])
      ctx.restore()
      label('VibeMotion',132,75,40,ink,700)
      ctx.fillStyle='#403E49';ctx.fillRect(386,53,2,43)
      label('组件上新',418,75,30,muted,500)
      label(title,1690,75,37,ink,700,'right')
      label(pad(n+1),1768,75,37,purple,700,'right')
      label('/ 05',1856,75,32,muted,500,'right')
      for(let i=0;i<samples.length;i++){
        const item=samples[i],x=64+i%3*608,y=148+Math.floor(i/3)*442
        const frame=item.player.renderFrame(item.duration*(progress*.998+.001))
        ctx.save()
        ctx.beginPath();ctx.roundRect(x,y,576,324,20);ctx.clip()
        ctx.fillStyle=item.bg;ctx.fillRect(x,y,576,324)
        ctx.drawImage(frame,x,y,576,324)
        ctx.lineWidth=2;ctx.strokeStyle='#FFFFFF20';ctx.stroke()
        ctx.restore()
        label(pad(n*6+i+1),x+2,y+367,24,purple,600)
        label(item.name,x+54,y+367,29,ink,600)
        label(item.count+' 项参数',x+574,y+367,21,muted,500,'right')
      }
      for(let j=0;j<5;j++){
        const x=64+361*j,w=348
        ctx.fillStyle='#303038';ctx.fillRect(x,1026,w,4)
        ctx.fillStyle=purple;ctx.fillRect(x,1026,w*(n>j?1:n===j?progress:0),4)
      }
      return canvas.toDataURL('image/png').split(',')[1]
    }
  })
  if(!stills){
    encoder=spawn(locate('ffmpeg'),['-hide_banner','-loglevel','error','-n','-f','image2pipe','-framerate',String(fps),'-c:v','png','-i','pipe:0','-an','-vf','scale=out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-threads','4','-preset','fast','-crf','18','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']})
    exit=once(encoder,'close')
    encoder.stdin.on('error',e=>{problem=e})
  }
  for(const [n,{title,ids}] of pages.entries()){
    const items=ids.map(id=>{
      const m=packs.find(r=>r.manifest.id===id).manifest
      return {id,project:projectOf(m),duration:m.defaultDuration,name:m.name,count:Object.keys(m.parameterSchema).length,bg:m.preview.background,renderer:m.renderer}
    })
    assert(items.filter(s=>s.renderer!=='canvas2d').length<=1)
    await page.evaluate(items=>globalThis.resetSheet(items),items)
    const render=position=>page.evaluate(data=>globalThis.drawSheet(data),{n,title,progress:position}).then(data=>Buffer.from(data,'base64'))
    fs.writeFileSync(path.join(folder,'sheet-'+(n+1)+'.png'),await render([.465,.577,.422,.476,.368][n]))
    if(encoder){
      for(let i=0;i<frames;i++){
        const bytes=await render(i/(frames-1))
        if(problem)throw problem
        assert(encoder.stdin.writable&&encoder.exitCode===null,'FFmpeg ended before the last frame')
        await new Promise((ok,no)=>encoder.stdin.write(bytes,e=>e?no(e):ok()))
      }
    }
    console.log(n+1,title,ids.join(','))
    log.push({title,ids,start:n*frames/fps})
  }
  await page.evaluate(()=>globalThis.resetSheet([]))
  if(encoder){
    encoder.stdin.end()
    assert.equal((await exit)[0],0)
    const probe=spawnSync(locate('ffprobe'),['-v','error','-count_frames','-show_entries','stream=codec_name,width,height,nb_read_frames,pix_fmt,duration,avg_frame_rate','-of','json',file],{encoding:'utf8',windowsHide:true})
    assert.equal(probe.status,0)
    const {streams}=JSON.parse(probe.stdout)
    assert.equal(streams.length,1)
    const v=streams[0]
    assert.equal(v.codec_name,'h264');assert.equal(v.width,1920);assert.equal(v.height,1080)
    assert.equal(+v.nb_read_frames,pages.length*frames)
    assert.equal(+v.duration,pages.length*frames/fps)
    const receipt={chapters:log,video:v,bytes:fs.statSync(file).size}
    fs.writeFileSync(path.join(folder,'reel.json'),pretty(receipt))
    console.log(v,receipt.bytes)
  }
}finally{
  encoder?.stdin.end()
  await surface.close()
  if(exit)await exit
}
