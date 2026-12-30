import fs from 'node:fs'
import path from 'node:path'
import {at,safe,check,pretty,digest,ensure,outputDir,uid,newFile} from '../core/paths.mjs'
import {registry} from '../registry/index.mjs'
import {validateProject,settingsSchema} from '../registry/schema.mjs'
import {outputSelection,resizeDuration,keyOf,estimate,pruneAssets} from '../renderer/project.mjs'
import {bundle} from './source.mjs'
import {openSurface} from './browser.mjs'
import {encoder,makeArgs} from './encoder.mjs'
import {verify} from './verify.mjs'
import {ffmpegInfo} from '../core/environment.mjs'

export function freezeJob(project,requested={},out) {
  const index=registry(true)
  const input=validateProject(project,index.manifest)
  const plan=settingsSchema.partial().parse(requested)
  const original=outputSelection(input,plan.layerUid,plan.range,index.manifest)
  check(!plan.range||!plan.duration||Math.abs(plan.duration-original.timeline.duration)<1e-5,'区间输出保留原时长，不能同时指定不同的时长')
  const settings=settingsSchema.parse({...original.canvasSize,duration:original.timeline.duration,fps:original.timeline.fps,format:'prores4444',
    backgroundColor:original.backgroundColor,...requested})
  const {width,height,duration,format,fps}=settings
  const alpha=format!=='mp4'
  check(width*height<=4096*2304,'导出超过 4096×2304 像素预算')
  check(alpha||(width%2===0&&height%2===0),'H.264 宽高必须为偶数')
  const cost=estimate(settings)
  check(cost.totalFrames<=36000,'单任务最多 36000 帧')
  let scene=resizeDuration(original,duration,settings.durationMode)
  scene.layers=scene.layers.filter(l=>l.start<duration)
  scene.canvasSize={width,height}
  scene.timeline={fps,duration}
  scene.backgroundMode=alpha?'transparent':original.backgroundMode==='image'?'image':'color'
  scene.backgroundColor=settings.backgroundColor
  scene=pruneAssets(scene,index.manifest)
  check(scene.layers.some(l=>l.visible&&(l.opacity>0||l.tracks?.opacity?.some(k=>k.value>0))),'缺少可见图层')
  scene=validateProject(scene,index.manifest)
  const refs=[...new Set(scene.layers.map(keyOf))]
  const visible=new Set(scene.layers.filter(l=>l.visible&&(l.opacity>0||l.tracks?.opacity?.some(k=>k.value>0))).map(keyOf))
  const warnings=[]
  const components=refs.map(ref=>{
    const row=index.resolve(ref),m=row.manifest
    if(visible.has(ref)){
      check(m.supportsOfflineRender,ref+' 禁止离线输出')
      check(!alpha||m.supportsAlpha,ref+' 不支持 Alpha 输出')
      check(!settings.cpu||m.renderer==='canvas2d',ref+' 需要 WebGL 2，请关闭 CPU 兼容模式')
    }
    if(visible.has(ref)&&m.requiresBackdrop)warnings.push(alpha?'仅保留玻璃边缘、纹理、高光及已有下层的折射。无法折射未来底片。':
      '折射仅来自当前已合成的底图与下层内容。')
    return {key:ref,hash:row.hash,license:m.license,fonts:m.fonts}
  })
  const id=uid()
  const prefix=refs.length===1?refs[0]:'composition-v1'
  const name=prefix+'_'+width+'x'+height+'_'+fps+'fps'
  const output=outputDir(out||name+'-'+id.slice(0,8))
  return {id,name,settings:{...settings,...cost,input:'png'},output,scene,components,warnings,
    sha256:digest(pretty(scene)),created:new Date().toISOString()}
}

export async function execute(job,progress,cancel,acquire) {
  const start=performance.now()
  const {settings:s,id,name,scene,output,components}=job
  const {totalFrames,framesPerLoop,format,width,height,fps}=s
  const seq=format==='png'
  check(/^[a-f0-9-]{36}$/.test(id),'任务编号无效')
  check(digest(pretty(scene))===job.sha256,'快照校验失败')
  outputDir(output)
  const index=registry(true)
  const rows=components.map(({key,hash})=>{
    const r=index.resolve(key)
    check(r.hash===hash,'已锁定的组件内容发生变化 '+key)
    return r
  })
  const stats=fs.statfsSync(at('local'))
  check(stats.bavail*stats.bsize>s.disk+256*1024*1024,'磁盘空间不足，预计需要 '+Math.ceil(s.disk/1024/1024)+' MiB')
  const tools=ffmpegInfo()
  check(tools.capabilities[seq?'png':format==='mp4'?'libx264':'prores_ks'],'本机缺少目标编码器')
  if(format==='prores4444')check(['yuva444p10le','alpha_bits','prores_metadata'].every(k=>tools.capabilities[k]),
    '本机 FFmpeg 缺少 ProRes 4444 透明编码或色彩标记支持，请检查视频工具')
  const home=safe(at('.cache','jobs'),at('.cache','jobs',id))
  fs.mkdirSync(home)
  const fileName=seq?'frames':name+(format==='mp4'?'.mp4':'.mov')
  const file=path.join(home,fileName)
  const timings={}
  let enc,surface
  try {
    cancel()
    const code=await bundle(rows)
    progress('preparing',0)
    surface=await openSurface(code,{cpu:s.cpu,browser:await acquire?.(s.cpu)})
    await surface.load(scene,width,height)
    cancel()
    timings.prepare=(performance.now()-start)/1000
    if(seq)fs.mkdirSync(file)
    else enc=encoder(s,file)
    const samplePoints=new Set([0,Math.floor(totalFrames*.25),Math.floor(totalFrames*.5),Math.floor(totalFrames*.75),totalFrames-1])
    const samples=new Map()
    for(let n=0;n<totalFrames;n++) {
      cancel()
      const frame=await surface.capture((n%framesPerLoop)/fps)
      check(frame.readUInt32BE(16)===width&&frame.readUInt32BE(20)===height,'离线帧尺寸错误')
      if(samplePoints.has(n))samples.set(n,frame)
      if(seq)fs.writeFileSync(path.join(file,'frame_'+String(n).padStart(6,'0')+'.png'),frame,{flag:'wx'})
      else await enc.push(frame)
      progress('rendering',n+1)
      if(n%24===0)check(fs.statfsSync(home).bavail*stats.bsize>128*1024*1024,'磁盘剩余不足 128 MiB')
    }
    progress('encoding',totalFrames)
    await surface.close();surface=null
    if(enc) {await enc.finish();enc=null}
    cancel()
    timings.framesAndEncoder=(performance.now()-start)/1000-timings.prepare
    progress('verifying',totalFrames)
    const report=verify(file,s,samples,cancel)
    cancel()
    const verificationSeconds=(performance.now()-start)/1000
    timings.verify=verificationSeconds-timings.framesAndEncoder-timings.prepare
    timings.total=verificationSeconds
    const record={id,sha256:job.sha256,components,settings:s,file:fileName,created:job.created,timings,
      runtime:{ffmpeg:tools.version,ffprobe:tools.probeVersion},colors:seq?'sRGB, straight RGBA8':'sRGB transfer, BT.709 matrix & primaries, video range',
      alpha:format==='mp4'?'none':'straight / unmatted · 8-bit input',...report,warnings:[...job.warnings,...report.warnings],
      encoder:seq?'Chromium Canvas PNG':makeArgs(s,fileName)}
    newFile(path.join(home,'project.json'),pretty(scene))
    newFile(path.join(home,'report.json'),pretty(record))
    const dest=outputDir(output)
    ensure(path.dirname(dest))
    // Publish the complete directory only after verification. Same volume rename.
    cancel()
    fs.renameSync(home,dest)
    return {output:dest,file:path.join(dest,fileName),timings,warnings:record.warnings,actual:report.actual}
  } finally {
    if(surface)await surface.close()
    if(enc)await enc.kill()
    if(fs.existsSync(home)&&path.dirname(home)===at('.cache','jobs')&&path.basename(home)===id){
      safe(at('.cache','jobs'),home)
      fs.rmSync(home,{recursive:true,force:true,maxRetries:3})
    }
  }
}

