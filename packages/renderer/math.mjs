// All values are pure functions of a frame time. No accumulating simulation state.
export const tau = Math.PI * 2
export const clamp = (v,a=0,b=1) => Math.max(a,Math.min(b,v))
export const mix = (a,b,t)=>a+(b-a)*t
export const mod = (v,m=1)=>((v%m)+m)%m
export const smooth = (a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function ease(kind,x) {
  x=clamp(x)
  switch(kind) {
    case 'linear': return x
    case 'out': return 1-(1-x)**3
    case 'in': return x**3
    case 'spring': return x===1 ? 1 : 1-Math.exp(-6*x)*Math.cos(10.5*x)
    case 'sine': return (1-Math.cos(Math.PI*x))/2
    case 'expo': return x===1 ? 1 : 1-Math.pow(2,-10*x)
    default: return x*x*(3-2*x)
  }
}
export function seeded(seed) {
  let state=seed|0
  return ()=>{
    state=(state+0x6d2b79f5)|0
    let t=Math.imul(state^(state>>>15),1|state)
    t=(t+Math.imul(t^(t>>>7),61|t))^t
    return ((t^(t>>>14))>>>0)/4294967296
  }
}
export function color(hex,amount=1) {
  const n=parseInt(hex.slice(1),16)
  return 'rgba('+(n>>>16)+','+((n>>>8)&255)+','+(n&255)+','+clamp(amount)+')'
}
export function blend(a,b,t) {
  const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16)
  return '#'+[16,8,0].map(k=>Math.round(mix((x>>k)&255,(y>>k)&255,clamp(t))).toString(16).padStart(2,'0')).join('')
}
export function gradient(ctx,x,y,x2,y2,stops) {
  const g=ctx.createLinearGradient(x,y,x2,y2)
  stops.forEach(([t,c])=>g.addColorStop(t,c))
  return g
}
export function glow(ctx,x,y,r,tint,intensity=1) {
  if(r<=0)return
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color(tint,intensity))
  g.addColorStop(.28,color(tint,intensity*.4))
  g.addColorStop(1,color(tint,0))
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
}
export function canvas(width,height) {
  const c=document.createElement('canvas')
  c.width=Math.max(1,Math.round(width));c.height=Math.max(1,Math.round(height))
  c.getContext('2d',{alpha:true,willReadFrequently:true,colorSpace:'srgb'})
  return c
}
export const fonts={
  space:'"VM Grotesk", "Microsoft YaHei", "Noto Sans SC", sans-serif',
  sans:'"Microsoft YaHei", "PingFang SC", "Noto Sans SC", Arial, sans-serif',
  serif:'Georgia, "Noto Serif SC", "Songti SC", "SimSun", serif',
  mono:'Consolas, "SFMono-Regular", "Microsoft YaHei", monospace',
  heavy:'"Arial Black", "Microsoft YaHei", Arial, sans-serif'
}
export const face=(font,size,weight=700)=>weight+' '+size+'px '+(fonts[font]||fonts.space)
export function chars(text) {
  return typeof Intl.Segmenter==='function'
    ? [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(s=>s.segment) : Array.from(text)
}
export function fit(ctx,text,font,size,weight=700,maxWidth=1100) {
  ctx.font=face(font,size,weight)
  const ratio=Math.min(1,maxWidth/Math.max(1,ctx.measureText(text).width))
  ctx.font=face(font,size*ratio,weight)
  const m=ctx.measureText(text)
  return {size:size*ratio,width:m.width,baseline:(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2}
}
export function sampleCurve(curve,u) {
  if(Array.isArray(curve)) {
    let r=curve.findIndex(k=>k.t>=u)
    if(r===-1)r=curve.length-1
    const a=curve[Math.max(0,r-1)],b=curve[r]
    const t=clamp((u-a.t)/(b.t-a.t||1))
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),press:mix(a.press,b.press,t),scroll:mix(a.scroll,b.scroll,t)}
  }
  if(curve==='still')return {x:0,y:0,press:0,scroll:.5}
  const phase=u*tau
  return {x:.78*Math.sin(phase),y:-.52*Math.sin(phase*2+.35),
    press:curve==='click'?Math.exp(-((u-.43)**2)/.0018):0,
    scroll:smooth(.03,.97,u)}
}

