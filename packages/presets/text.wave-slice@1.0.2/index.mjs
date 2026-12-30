// The cached buffer is live type, rasterised again on text, paint or resolution changes.
export default function waveSlice({fit,canvas,gradient,tau,clamp}){
  let ink,key
  const width=1010,height=328
  return {draw({ctx,p,u}){
    const z=ctx.getTransform(),ratio=clamp(Math.hypot(z.a,z.b),1,3.2)
    const id=JSON.stringify([ratio,p.text,p.font,p.size,p.weight,p.top,p.bottom])
    if(key!==id){
      ink=canvas(width*ratio,height*ratio)
      const c=ink.getContext('2d')
      c.scale(ink.width/width,ink.height/height)
      c.textAlign='center'
      const b=fit(c,p.text,p.font,p.size,p.weight,width-40)
      const m=c.measureText(p.text)
      const inkHeight=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
      c.fillStyle=gradient(c,0,(height-inkHeight)/2,0,(height+inkHeight)/2,[[0,p.top],[1,p.bottom]])
      c.fillText(p.text,width/2,height/2+b.baseline)
      key=id
    }
    const phase=tau*u*(p.drift?1:-1)
    const step=Math.round(p.slice)
    const band=(y,h,dx)=>{
      ctx.drawImage(ink,0,y*ink.height/height,ink.width,h*ink.height/height,-width/2+dx,y-height/2, width,h+.28)
    }
    const alpha=ctx.globalAlpha
    ctx.translate(0,-p.ghost*.78)
    for(let y=0;y<height;y+=step){
      const t=y/height,h=Math.min(height-y,step)
      const k=t*tau*p.frequency+phase
      band(y,h,p.shift*(Math.sin(k)+.32*Math.sin(2*k-phase)))
    }
    if(!p.ghost)return
    ctx.translate(0,height*.82)
    ctx.scale(1,-.7)
    for(let y=0;y<height;y+=step){
      const t=y/height,h=Math.min(height-y,step)
      const k=t*tau*p.frequency
      const crest=Math.sin(2.4*k+phase*2)+.41*Math.sin(7*k-phase*3)
      ctx.globalAlpha=alpha*(p.ghost/100)*t*t*(.82+.18*Math.cos(phase*4+y*.39))
      band(y,h*(.72+.21*Math.sin(phase*2+y)),p.shift*crest*(1.7-.7*t))
    }
  },dispose(){if(ink)ink.width=ink.height=1;key=ink=undefined}}
}
