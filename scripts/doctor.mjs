import fs from 'node:fs'
import os from 'node:os'
import { at,dataRoot,ensure,pretty,uid,check } from '../packages/core/paths.mjs'
import {run,locate,ffmpegInfo,browserSession} from '../packages/core/environment.mjs'
import {encoder,probe,decodeFrame,alphaStats} from '../packages/exporter/encoder.mjs'
const env={time:new Date().toISOString(),os:os.version(),node:process.version,cpus:os.cpus().length,
  memoryGiB:Math.round(os.totalmem()/2**30),browserPath:locate('browser'),...ffmpegInfo()}
const stats=fs.statfsSync(dataRoot)
env.diskGiB=Math.floor(stats.bavail*stats.bsize/2**30)
if(process.platform!=='darwin')try {env.nvidia=run('nvidia-smi',['--query-gpu=name,memory.total,memory.used,driver_version','--format=csv']).toString().trim()} catch {}
const browser=await browserSession()
try {
  env.browser=browser.version()
  const page=await browser.newPage()
  env.graphics=await page.evaluate(async()=>{
    const gl=document.createElement('canvas').getContext('webgl2',{alpha:true})
    const ext=gl?.getExtension('WEBGL_debug_renderer_info')
    await document.fonts.ready
    return {webgl2:!!gl,renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      maxTexture:gl?.getParameter(gl.MAX_TEXTURE_SIZE),fontLoading:document.fonts.status,canvas:!!document.createElement('canvas').getContext('2d')}
  })
} finally {await browser.close()}
const out=at('.cache','test-'+uid()+'.mov')
const settings={format:'prores4444',width:192,height:96,fps:30,totalFrames:3}
const proc=encoder(settings,out)
try {
  const frame=Buffer.alloc(192*96*4)
  for(let i=0;i<frame.length;i+=4) {
    frame[i]=246; frame[i+1]=108; frame[i+2]=52; frame[i+3]=[0,128,255][Math.floor((i/4%192)/64)]
  }
  for(let n=0;n<3;n++) await proc.push(frame)
  await proc.finish()
  env.sample=probe(out,true)
  const raw=decodeFrame(out,1)
  env.alpha=alphaStats(raw)
  env.raw=[0,1,2].map(n=>[...raw.subarray(256*n+32,256*n+36)])
  check(env.sample.frames===3&&env.sample.tag==='ap4h'&&env.alpha.clear&&env.alpha.partial&&env.alpha.solid,'编码回读未保留 3 类 Alpha')
} finally {await proc.kill();fs.rmSync(out,{force:true})}
ensure(at('reports'))
fs.writeFileSync(at('reports/environment.json'),pretty(env))
console.log(pretty(env))

