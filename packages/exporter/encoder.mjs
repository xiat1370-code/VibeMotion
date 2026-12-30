import { locate, run } from '../core/environment.mjs'
import { check } from '../core/paths.mjs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'

export function makeArgs({format, width, height, fps, totalFrames, input='raw'}, output) {
  // The canvas delivers unassociated sRGB bytes. Preserve code values and
  // explicitly tag the matrix, video range, primaries and transfer.
  const alpha=format==='prores4444'
  return ['-hide_banner','-nostdin','-loglevel','error','-n',
    ...(input==='png'?['-f','image2pipe','-framerate',String(fps),'-c:v','png']:['-f','rawvideo','-pix_fmt','rgba','-s:v',width+'x'+height,'-r',String(fps)]),'-i','pipe:0',
    '-an','-frames:v',String(totalFrames),'-vf',
    'scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format='+
      (alpha?'yuva444p10le':'yuv420p')+',setparams=color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709:range=limited',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','iec61966-2-1','-color_range','tv',
    ...(alpha?['-c:v','prores_ks','-profile:v','4','-alpha_bits','16','-pix_fmt','yuva444p10le','-tag:v','ap4h','-bsf:v','prores_metadata=color_primaries=bt709:color_trc=13:colorspace=bt709']
     : ['-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p']),
    '-threads','4','-movflags','+faststart+write_colr',output]
}
export function encoder(settings,output) {
  const child=spawn(locate('ffmpeg'),makeArgs(settings,output),{windowsHide:true,stdio:['pipe','ignore','pipe']})
  let error='', pipeError
  child.stderr.on('data',data=>{error=(error+data.toString()).slice(-2048)})
  child.stdin.on('error',e=>{pipeError=e})
  child.on('error',e=>{pipeError=e})
  const closed=new Promise(resolve=>child.once('close',resolve))
  return {
    async push(bytes) {
      check(!pipeError && child.exitCode===null, error || pipeError?.message || '编码中断')
      if (!child.stdin.write(bytes)) {
        const abort=new AbortController()
        const done=()=>abort.abort()
        child.once('close', done)
        try { await once(child.stdin,'drain',{signal:abort.signal}) }
        catch(e) { throw Error(error || pipeError?.message || e.message) }
        finally { child.off('close',done) }
      }
    },
    async finish() {
      child.stdin.end()
      const code=await closed
      check(code===0 && !pipeError,error || pipeError?.message || '编码退出 ' + code,'ENCODE_FAILED')
    },
    async kill() { if(child.exitCode===null) child.kill(); await closed }
  }
}
export function probe(file,count=false) {
  const data=JSON.parse(run(locate('ffprobe'),['-v','error','-select_streams','v:0',
    ...(count?['-count_frames']:[]),'-show_streams','-show_format','-of','json',file],{timeout:240_000}))
  check(data.streams.length,'无法读取视频流')
  const s=data.streams[0]
  return { container:data.format.format_name,codec:s.codec_name, profile:s.profile, tag:s.codec_tag_string, pixFmt:s.pix_fmt,
    width:s.width,height:s.height,frameRate:s.avg_frame_rate,rate:s.r_frame_rate,
    frames:Number(s.nb_read_frames||s.nb_frames||0),duration:Number(s.duration||data.format.duration||0),
    primaries:s.color_primaries,transfer:s.color_transfer,matrix:s.color_space,range:s.color_range }
}
export function decodeFrame(file,index) {
  return run(locate('ffmpeg'),['-nostdin','-loglevel','error','-threads','2','-i',file,
    '-vf','select=eq(n\\,'+index+'),scale=in_color_matrix=bt709:in_range=tv:out_range=full',
    '-frames:v','1','-f','rawvideo','-pix_fmt','rgba','pipe:1'],{timeout:240000})
}
export function alphaStats(rgba) {
  let clear=0,partial=0,solid=0,min=255,max=0
  for(let i=3;i<rgba.length;i+=4) {
    const a=rgba[i]
    min=Math.min(min,a); max=Math.max(max,a)
    if(!a)clear++
    else if(a===255)solid++
    else partial++
  }
  return {min,max,clear,partial,solid}
}

