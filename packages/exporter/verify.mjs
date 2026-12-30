import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { check } from '../core/paths.mjs'
import {alphaStats,decodeFrame,probe} from './encoder.mjs'

export function composite(raw,bg) {
  const out=Buffer.allocUnsafe(raw.length)
  for(let i=0;i<raw.length;i+=4) {
    const a=raw[i+3]/255
    for(let k=0;k<3;k++)out[i+k]=Math.round(raw[i+k]*a+bg[k]*(1-a))
    out[i+3]=255
  }
  return out
}
export function diffAlpha(original,actual) {
  check(original.length===actual.length,'解码尺寸不一致')
  let total=0,max=0,jump=0
  for(let i=3;i<original.length;i+=4){
    const d=Math.abs(original[i]-actual[i]);total+=d;max=Math.max(d,max)
    if(d>2)jump++
  }
  return {max,mean:total/(original.length/4),overTwo:jump}
}
export function edgeError(original,actual,bg) {
  let sum=0,pixels=0,max=0
  for(let i=0;i<original.length;i+=4) {
    if(original[i+3]===0||original[i+3]===255)continue
    const a=original[i+3]/255,b=actual[i+3]/255
    for(let j=0;j<3;j++){
      const d=Math.abs((original[i+j]-bg[j])*a-(actual[i+j]-bg[j])*b)
      sum+=d;max=Math.max(max,d)
    }
    pixels++
  }
  return {pixels,mean:pixels?sum/(pixels*3):0,max}
}
// Read the QuickTime nclc/nclx record directly. Some ffprobe versions
// omit fields that are present in the actual MOV colour atom.
function colorTag(file) {
  const fd=fs.openSync(file,'r')
  try {
    const data=Buffer.alloc(1024*1024)
    fs.readSync(fd,data,0,data.length,0)
    const i=data.indexOf('colrncl')
    if(i<0||i+14>data.length)return null
    return {atom:data.toString('ascii',i+4,i+8),primaries:data.readUInt16BE(i+8),transfer:data.readUInt16BE(i+10),matrix:data.readUInt16BE(i+12)}
  }finally{fs.closeSync(fd)}
}
export function verify(file,s,originals,cancel) {
  const {format,width,height,fps,totalFrames}=s
  const sequence=format==='png',alpha=format!=='mp4'
  const actual=probe(sequence?path.join(file,'frame_000000.png'):file,true)
  const {codec,pixFmt,profile}=actual
  check(actual.width===width&&actual.height===height,'尺寸回读不一致','VERIFY_FAILED')
  if(sequence) {
    check(fs.readdirSync(file).length===totalFrames&&codec==='png'&&pixFmt==='rgba','RGBA 序列校验失败')
    actual.frames=totalFrames
    actual.interpretation={fps,duration:totalFrames/fps}
  } else {
    check(actual.frames===totalFrames&&actual.frameRate===fps+'/1'&&Math.abs(actual.duration-totalFrames/fps)<.001,'帧率、帧数或时长回读不一致')
    check(alpha?(codec==='prores'&&actual.tag==='ap4h'&&profile==='4444'&&pixFmt.startsWith('yuva444p')):
      (codec==='h264'&&pixFmt==='yuv420p'),'编码配置或像素格式回读不一致')
    actual.colr=colorTag(file)
    check(actual.colr?.primaries===1&&actual.colr?.transfer===13&&actual.colr?.matrix===1,'容器色彩标记不一致')
  }
  const samples=[]
  for(const [n,png] of originals){
    cancel()
    const src=PNG.sync.read(png).data
    const rgba=sequence?PNG.sync.read(fs.readFileSync(path.join(file,'frame_'+String(n).padStart(6,'0')+'.png'))).data:decodeFrame(file,n)
    const stats=alphaStats(rgba)
    check(rgba.length===width*height*4,'帧解码不完整')
    const sample={index:n,time:n/fps,alpha:stats}
    if(alpha) {
      sample.alphaDelta=diffAlpha(src,rgba)
      check(sample.alphaDelta.max<=(sequence?0:2),'Alpha 通道与原始帧不一致')
      sample.compositeEdge=Object.fromEntries([['black',[0,0,0]],['white',[255,255,255]],['color',[28,132,209]]]
        .map(([name,bg])=>[name,edgeError(src,rgba,bg)]))
    }else check(!stats.clear&&!stats.partial,'MP4 应为不透明')
    samples.push(sample)
  }
  const warnings=[]
  if(alpha&&!samples.some(f=>f.alpha.clear&&f.alpha.partial&&f.alpha.solid))warnings.push('抽检帧未同时出现全透明、半透明与不透明像素。请核对图层覆盖率、时间和不透明度。')
  return {actual,samples,warnings}
}

