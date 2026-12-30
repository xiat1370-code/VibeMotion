// Pure clip-space animation. A trim changes only the window into the source;
// ordinary stretching keeps key positions in normalized source time.
import {clamp,mix,mod,ease,blend} from './math.mjs'

export const easings={linear:'线性',smooth:'缓入缓出',in:'缓入',out:'缓出',sine:'正弦',hold:'保持',spring:'弹性'}
export const transitions={none:'无',fade:'淡化',up:'向上',down:'向下',left:'向左',right:'向右',zoom:'缩放',pop:'弹出'}
export const blends={'source-over':'正常',lighter:'叠加发光',screen:'滤色',multiply:'正片叠底',overlay:'叠加',
  'soft-light':'柔光',lighten:'变亮',darken:'变暗',difference:'差值','color-dodge':'颜色减淡'}
export const fields={
  x:['水平位置',0,-150,150,.1,'%'],y:['垂直位置',0,-150,150,.1,'%'],
  scale:['缩放',1,.05,5,.01,'%'],scaleX:['宽度比例',1,.05,5,.01,'%'],scaleY:['高度比例',1,.05,5,.01,'%'],
  rotation:['旋转',0,-3600,3600,.1,'°'],opacity:['不透明度',1,0,1,.01,'%'],
  anchorX:['锚点 X',0,-1280,1280,1,'px'],anchorY:['锚点 Y',0,-720,720,1,'px']
}
export const timeDefaults={delay:0,cycles:1,direction:'normal',curve:'linear',enter:'none',exit:'none',
  attack:.35,release:.35,strength:100,trigger:'auto'}
export function property(layer,key) {
  if(key.startsWith('params.'))return layer.params[key.slice(7)]
  if(key==='x'||key==='y')return layer.position[key]
  return layer[key]??fields[key]?.[1]
}
export function assignValue(layer,key,value) {
  if(key.startsWith('params.'))return {...layer,params:{...layer.params,[key.slice(7)]:value}}
  if(key==='x'||key==='y')return {...layer,position:{...layer.position,[key]:value}}
  return {...layer,[key]:value}
}
export function curved(kind,x) {
  x=clamp(x)
  if(x===0||x===1)return x
  if(kind==='hold')return 0
  if(!Array.isArray(kind))return ease(kind||'linear',x)
  const [x1,y1,x2,y2]=kind
  const bez=(a,b,t)=>3*t*(1-t)*((1-t)*a+t*b)+t**3
  let lo=0,hi=1
  for(let i=0;i<20;i++) {
    const m=(lo+hi)*.5
    if(bez(x1,x2,m)>x)hi=m;else lo=m
  }
  return bez(y1,y2,(lo+hi)*.5)
}
function segment(keys,r) {
  let a=0,b=keys.length-1
  while(a<b) {
    const i=(a+b)>>>1
    if(keys[i].at<r)a=i+1;else b=i
  }
  return a
}
export function interpolate(keys,r,def) {
  if(r<=keys[0].at)return keys[0].value
  if(r>=keys.at(-1).at)return keys.at(-1).value
  const j=segment(keys,r),a=keys[j-1],b=keys[j]
  if(Math.abs(b.at-r)<1e-9)return b.value
  const t=curved(a.ease,(r-a.at)/(b.at-a.at))
  if(typeof a.value==='string')return blend(a.value,b.value,t)
  let v=mix(a.value,b.value,t)
  if(def){
    v=clamp(v,def.min,def.max)
    // Count-like parameters must stay integral (typed arrays, loop bounds).
    if(def.step>=1&&Number.isInteger(def.step))v=def.min+Math.round((v-def.min)/def.step)*def.step
  }
  return v
}
export const windowOf=l=>[l.sourceIn??0,l.sourceOut??1]
export const sourceDuration=layer=>layer.sourceDuration??(layer.end-layer.start)/((layer.sourceOut??1)-(layer.sourceIn??0))
export const periodOf=layer=>sourceDuration(layer)*((layer.sourceOut??1)-(layer.sourceIn??0))
// In v2 the visibility window doubled as the action duration. Freeze the
// current source clock on the first v3 resize. Trims preserve it thereafter.
export function fitClip(layer,start,end,mode=layer.playback||'loop'){
  return {...layer,start,end,sourceDuration:sourceDuration(layer),playback:mode}
}
function cycle(layer,t) {
  const period=periodOf(layer)
  const offset=layer.sourceOffset||0
  const progress=(clamp(t,layer.start,layer.end)-layer.start+offset)/period
  if(layer.playback!=='loop'&&layer.playback!=='pingpong')return {lap:0,reverse:false,u:clamp(progress)}
  const whole=Math.round(progress),exact=Math.abs(progress-whole)<1e-9
  const last=exact&&whole>0&&t>=layer.end-1e-9
  const lap=last?whole-1:exact?whole:Math.floor(progress)
  const reverse=layer.playback==='pingpong'&&lap%2===1
  const u=last?1:exact?0:progress-lap
  return {lap,reverse,u:reverse?1-u:u}
}
export function sourceTime(layer,t){
  const [a,b]=windowOf(layer)
  return mix(a,b,cycle(layer,t).u)
}
export function timeOfKey(layer,at,near=layer.start) {
  const [a,b]=windowOf(layer)
  const {lap,reverse}=cycle(layer,near)
  const u=(at-a)/(b-a)
  return layer.start-(layer.sourceOffset||0)+(lap+(reverse?1-u:u))*periodOf(layer)
}
export function cycleMarks(layer,duration){
  if(!['loop','pingpong'].includes(layer.playback))return []
  const p=periodOf(layer),start=layer.start-mod(layer.sourceOffset||0,p)
  const end=Math.min(layer.end,duration)
  if((end-start)/p>80)return []
  const marks=[]
  for(let i=1;start+i*p<end-1e-6;i++)marks.push(start+i*p)
  return marks
}
export function valueAt(layer,key,t,schema) {
  const keys=layer.tracks?.[key]
  if(!keys?.length)return property(layer,key)
  const v=interpolate(keys,sourceTime(layer,t),schema?.[key.slice(7)])
  const spec=fields[key]
  return spec?clamp(v,spec[2],spec[3]):v
}
export function writeKey(layer,key,at,value,easing) {
  const keys=layer.tracks?.[key]||[]
  at=clamp(at)
  const near=keys.find(k=>Math.abs(k.at-at)<1e-7)
  const list=keys.filter(k=>k!==near)
  list.push({at:near?.at??at,value,ease:easing??near?.ease??'linear'})
  list.sort((a,b)=>a.at-b.at)
  return {...layer,tracks:{...layer.tracks,[key]:list}}
}
export function deleteKey(layer,key,at) {
  const tracks={...layer.tracks}
  const kept=tracks[key]?.filter(k=>k.at!==at)
  if(kept?.length)tracks[key]=kept
  else delete tracks[key]
  return {...layer,tracks}
}
export function editAt(layer,key,value,time){
  if(layer.tracks?.[key]?.length)return writeKey(layer,key,sourceTime(layer,time),value)
  return assignValue(layer,key,value)
}
export function sampled(layer,t,schema){
  let out=layer
  for(const k of Object.keys(layer.tracks||{}))out=assignValue(out,k,valueAt(layer,k,t,schema))
  return out
}

const sums=new WeakMap()
// Integrate playback rate instead of multiplying the global playhead by the
// current speed. Cached full segment areas keep backwards scrubbing stateless.
function integral(keys,x){
  if(x<=keys[0].at)return keys[0].value*x
  let cache=sums.get(keys)
  function area(i,until){
    const a=keys[i-1],b=keys[i],span=until-a.at
    if(a.ease==='hold')return a.value*span
    const u=span/(b.at-a.at)
    if(!a.ease||a.ease==='linear')return span*mix(a.value,b.value,u*.5)
    let sum=0
    for(let j=0;j<32;j++)sum+=Math.max(.001,mix(a.value,b.value,curved(a.ease,u*(j+.5)/32)))
    return span*sum/32
  }
  if(!cache){
    cache=[keys[0].at*keys[0].value]
    for(let j=1;j<keys.length;j++)cache.push(cache[j-1]+area(j,keys[j].at))
    sums.set(keys,cache)
  }
  if(x>=keys.at(-1).at)return cache.at(-1)+(x-keys.at(-1).at)*keys.at(-1).value
  const i=segment(keys,x)
  return cache[i-1]+area(i,x)
}

export function evaluate(layer,time,schema) {
  const sampledLayer=sampled(layer,time,schema)
  const src=sourceTime(layer,time)
  const [from,to]=windowOf(layer)
  const full=sourceDuration(layer)
  const motion=layer.motion?{...timeDefaults,...layer.motion}:timeDefaults
  const wait=motion.delay/full
  if(wait>=1||src<wait)return null
  const span=full*(1-wait)
  const normalized=clamp((src-wait)/(1-wait))
  const rates=layer.tracks?.['params.speed']
  const progress=rates?.length?(integral(rates,src)-integral(rates,wait))/(1-wait):normalized*(sampledLayer.params.speed??1)
  const travelled=progress*motion.cycles
  const legacy=!layer.motion&&!rates&&!from&&to===1
  const onEnd=(!legacy||(sampledLayer.params.speed??1)===1)&&normalized>=1&&Math.abs(travelled-Math.round(travelled))<1e-8&&travelled>0
  const lap=onEnd?Math.round(travelled)-1:Math.floor(travelled)
  let phase=onEnd?1:mod(travelled)
  if(motion.direction==='reverse'||(motion.direction==='alternate'&&lap%2===1))phase=1-phase
  phase=clamp(curved(motion.curve,phase))
  const out={...sampledLayer,position:{...sampledLayer.position}}
  function appear(kind,amount,sign){
    if(amount>=1||kind==='none')return
    const amp=(1-amount)*motion.strength/100
    out.opacity*=clamp(amount)
    if(kind==='up'||kind==='down')out.position.y+=sign*(kind==='up'?1:-1)*amp*24
    if(kind==='left'||kind==='right')out.position.x+=sign*(kind==='left'?1:-1)*amp*20
    if(kind==='zoom'||kind==='pop')out.scale*=Math.max(.01,1-(kind==='zoom'?.36:.68)*amp)
  }
  if(motion.attack>0)appear(motion.enter,ease(motion.enter==='pop'?'spring':'out',normalized*span/motion.attack),1)
  if(motion.release>0)appear(motion.exit,ease('out',(1-normalized)*span/motion.release),-1)
  const unitDuration=span/motion.cycles
  return {layer:out,phase,span:unitDuration,t:legacy?(layer.sourceDuration?src*full:time-layer.start)*(sampledLayer.params.speed??1):phase*unitDuration}
}

export function applyTransform(ctx,l,width,height) {
  const unit=Math.min(width/1280,height/720)
  const x=l.anchorX||0,y=l.anchorY||0
  ctx.translate(width*(.5+l.position.x/100),height*(.5+l.position.y/100))
  ctx.scale(unit,unit)
  if(x||y)ctx.translate(x,y)
  if(l.rotation)ctx.rotate(l.rotation*Math.PI/180)
  ctx.scale(l.scale*(l.scaleX??1),l.scale*(l.scaleY??1))
  if(x||y)ctx.translate(-x,-y)
}
export function localPoint(l,r,x,y) {
  const unit=Math.min(r.width/1280,r.height/720)
  const angle=(l.rotation||0)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle)
  const ax=l.anchorX||0,ay=l.anchorY||0
  const u=(x-r.left-r.width*(.5+l.position.x/100))/unit-ax
  const v=(y-r.top-r.height*(.5+l.position.y/100))/unit-ay
  return {x:(u*cos+v*sin)/(l.scale*(l.scaleX??1))+ax,y:(v*cos-u*sin)/(l.scale*(l.scaleY??1))+ay}
}
