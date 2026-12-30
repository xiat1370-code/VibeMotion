import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'

export async function diagnose({here,base,browser,note}){
  const date=new Date().toISOString()
  const lines=[]
  const say=text=>{console.log(text);lines.push(text)}
  let failures=0,warnings=0
  const run=async(title,fn,hint)=>{
    console.log('检查中  '+title)
    try{
      const extra=await fn()
      say('通过    '+title+(extra?'  ·  '+extra:''))
    }catch(e){
      failures++
      say('未通过  '+title+'  ·  '+hint)
      console.error('  仅在本窗口显示的错误详情  '+String(e.message||e).slice(0,500))
    }
  }
  say(note)
  say('本地检查  '+date)
  say('Windows NT '+os.release()+'  '+process.arch+'  ·  Node '+process.version)
  const disk=fs.statfsSync(here)
  if(disk.bavail*disk.bsize<2*2**30){warnings++;say('提示    工作盘可用空间不足 2 GB，请在导出前检查空间。')}
  await run('发行文件完整性',async()=>{
    const inventory=JSON.parse(fs.readFileSync(path.join(here,'integrity.json'),'utf8'))
    assert(inventory.files.length>150)
    for(const {file,sha256} of inventory.files){
      const full=path.resolve(base,file)
      assert(!path.isAbsolute(file)&&!file.split('/').includes('..')&&full.startsWith(base+path.sep))
      assert(fs.realpathSync(full).startsWith(base+path.sep))
      if(createHash('sha256').update(fs.readFileSync(full)).digest('hex')!==sha256)throw Error('文件校验失败 '+file)
    }
    return inventory.files.length+' 个文件'
  },'请用完整 ZIP 在新文件夹里重新解压，避免覆盖测试数据。')
  await run('内置组件与源码生成',async()=>{
    const {registry}=await import('./packages/registry/index.mjs')
    const {studioBundle}=await import('./packages/exporter/source.mjs')
    await import('./packages/importer/index.mjs')
    const index=registry()
    const pins=JSON.parse(fs.readFileSync(path.join(here,'packages/registry/builtin.json'),'utf8'))
    const ids=new Set(pins.map(p=>p.key.split('@')[0]))
    assert(ids.size>0)
    assert.equal(new Set(pins.map(p=>p.key)).size,pins.length)
    for(const p of pins){
      assert.equal(index.resolve(p.key).hash,p.sha256)
      assert(fs.statSync(path.join(here,'packages/thumbnails',p.sha256+'.png')).size>0)
    }
    assert((await studioBundle(index)).length>1500)
    return ids.size+' 个组件，'+pins.length+' 个版本'
  },'检查 app 目录是否完整、文件夹是否可写。')
  await run('浏览器与画布',async()=>{
    if(!browser)throw Error('没有找到 Edge 或 Chrome')
    const {browserSession}=await import('./packages/core/environment.mjs')
    const b=await browserSession()
    try{
      const p=await b.newPage()
      const caps=await p.evaluate(async()=>{
        await document.fonts.ready
        const gl=document.createElement('canvas').getContext('webgl2')
        return {c:!!document.createElement('canvas').getContext('2d'),g:!!gl}
      })
      assert(caps.c)
      if(!caps.g){warnings++;say('提示    WebGL 2 不可用，液态玻璃等 3D 效果可能无法显示。请尝试支持硬件加速的浏览器。')}
      return (/msedge/i.test(path.basename(browser))?'Edge ':'Chrome ')+b.version()+' · Canvas 2D'+(caps.g?' · WebGL 2':'')
    }finally{await b.close()}
  },'确认本机安装了当前版 Edge 或 Chrome，且允许本机启动浏览器。')
  await run('视频工具',async()=>{
    const {ffmpegInfo}=await import('./packages/core/environment.mjs')
    const info=ffmpegInfo()
    assert(Object.values(info.capabilities).every(Boolean))
    return 'FFmpeg / ffprobe · PNG、ProRes 4444、H.264'
  },'请核对压缩包与 app 下的 .tools 目录是否完整。')
  for(const format of ['prores4444','mp4'])await run(format==='mp4'?'MP4 写入和回读':'MOV 写入和透明度回读',async()=>{
    const {encoder,probe,decodeFrame,alphaStats}=await import('./packages/exporter/encoder.mjs')
    const out=path.join(here,'.cache','temp','check-'+randomUUID()+(format==='mp4'?'.mp4':'.mov'))
    const width=192,height=96
    const enc=encoder({format,width,height,fps:30,totalFrames:3},out)
    try{
      const frame=Buffer.alloc(width*height*4)
      for(let i=0;i<frame.length;i+=4){
        frame[i]=161;frame[i+1]=128;frame[i+2]=234
        frame[i+3]=[0,128,255][Math.floor((i/4%width)/64)]
      }
      for(let i=0;i<3;i++)await enc.push(frame)
      await enc.finish()
      const info=probe(out,true),decoded=decodeFrame(out,1),alpha=alphaStats(decoded)
      assert.equal(info.frames,3)
      if(format==='mp4'){
        assert(info.codec==='h264'&&alpha.min===255)
        return 'H.264 · 不透明'
      }
      assert(info.tag==='ap4h'&&alpha.clear&&alpha.partial&&alpha.solid)
      for(let i=3;i<frame.length;i+=4)assert(Math.abs(frame[i]-decoded[i])<=2)
      return 'ProRes 4444 · 透明、半透明、不透明均正常'
    }finally{
      await enc.kill()
      if(fs.existsSync(out))fs.unlinkSync(out)
    }
  },'请检查磁盘空间和目录写入权限，保留终端中的错误提示。')
  say('检查完成  '+failures+' 项未通过，'+warnings+' 条提示。')
  say('本报告没有个人路径、项目、账号、浏览历史、网络地址或系统标识符。不会自动发送。')
  const dest='自检结果-'+date.replace(/[^0-9]/g,'').slice(0,17)+'.txt'
  fs.writeFileSync(path.join(base,dest),'\ufeff'+lines.join('\r\n')+'\r\n',{flag:'wx'})
  console.log('\n结果保存为 '+dest+'。可手动把此文件交给邀请人。')
  if(failures)process.exitCode=1
}
